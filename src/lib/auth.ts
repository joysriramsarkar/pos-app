import { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { createHash } from "crypto";
import { db } from "@/lib/db";
import { normalizePhoneToE164 } from "@/lib/phone";
import { ipLoginLimiter, usernameLoginLimiter, checkLocalRateLimit } from "@/lib/rate-limit";
import { logAudit } from "@/lib/audit";
import { verifyFirebaseIdToken, type VerifiedFirebaseToken } from "@/lib/firebase-verify";
import { resolveClientIp } from "@/lib/ip";

function sanitizeLogInput(input: unknown): string {
  if (typeof input !== "string") return String(input);
  return input.replace(/[\r\n\t]/g, "_");
}

/** MP-10: never log raw identifiers in production — log a short hash instead. */
export function identityFingerprint(identifier: string): string {
  return createHash("sha256").update(identifier).digest("hex").slice(0, 12);
}

function logIdentifier(label: string, identifier: unknown) {
  if (process.env.NODE_ENV === "production") {
    console.log(label, identityFingerprint(String(identifier ?? "")));
  } else {
    console.log(label, sanitizeLogInput(identifier));
  }
}

/**
 * Single membership-resolution rule for EVERY login path (password, OTP,
 * Google). A user with several memberships must land on the same business
 * regardless of how they signed in: only ACTIVE businesses are eligible and the
 * oldest membership wins deterministically. The old Google fast path used an
 * unordered `take: 1` without the active-business filter, so a multi-business
 * user could be dropped into an inactive (or a different) business.
 *
 * Explicit switching afterwards goes through the JWT `update` callback, which
 * re-validates the membership server-side on each request.
 */
const PRIMARY_MEMBERSHIP_QUERY = {
  where: { isActive: true, business: { isActive: true } },
  include: { business: { select: { id: true, name: true, isActive: true } } },
  orderBy: { createdAt: "asc" as const },
  take: 1,
};

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        username: { label: "Username or Phone", type: "text" },
        password: { label: "Password", type: "password" },
        // Firebase ID token from Phone-OTP or Google sign-in. The token is
        // cryptographically verified below — the client can no longer simply
        // assert that a verification happened.
        idToken: { label: "Firebase ID Token", type: "text" },
      },
      async authorize(credentials, req) {
        // --- Server-side verification of Firebase identity ---
        // Determine login method from the VERIFIED token claims, never from
        // client-supplied booleans.
        let verifiedToken: VerifiedFirebaseToken | null = null;
        if (credentials?.idToken) {
          try {
            verifiedToken = await verifyFirebaseIdToken(credentials.idToken);
          } catch (err) {
            console.warn(
              "[NextAuth] Firebase ID token verification failed:",
              sanitizeLogInput(err instanceof Error ? err.message : String(err)),
            );
            // Invalid proof — reject the attempt instead of falling through
            // to a weaker path (e.g. password login with attacker input).
            return null;
          }
        }

        const isOtp = Boolean(verifiedToken?.phoneNumber);
        const isGoogle = !isOtp && Boolean(verifiedToken?.email);
        const loginIdentifier = isOtp
          ? verifiedToken!.phoneNumber!
          : credentials?.username;

        console.log(
          "[NextAuth] authorize called with username:",
          process.env.NODE_ENV === "production"
            ? identityFingerprint(String(loginIdentifier ?? ""))
            : sanitizeLogInput(loginIdentifier),
          "isOtp:", isOtp,
          "isGoogle:", isGoogle,
        );

        // --- Google Sign-in fast path (token-verified email) ---
        if (isGoogle) {
          const googleEmail = verifiedToken!.email!.trim().toLowerCase();
          if (!verifiedToken!.emailVerified) {
            console.log("[NextAuth] Google login rejected: email not verified");
            return null;
          }

          // Case-insensitive so a stored "Name@Gmail.com" still matches a
          // Google token for "name@gmail.com". If two accounts share the same
          // email (legacy data) we refuse to guess — otherwise Google login
          // could silently enter the wrong (e.g. owner) account.
          const googleUsers = await db.user.findMany({
            where: { email: { equals: googleEmail, mode: "insensitive" } },
            include: { memberships: PRIMARY_MEMBERSHIP_QUERY },
            take: 2,
          });
          let user = googleUsers[0];
          if (googleUsers.length > 1) {
            // Prefer the account whose stored email matches exactly. Legacy
            // data can contain case variants (Joy@x vs joy@x); the Google
            // token is always lowercase, so an exact match is unambiguous.
            const exactMatch = googleUsers.find((candidate) => candidate.email === googleEmail);
            if (!exactMatch) {
              console.log("[NextAuth] Google login rejected: ambiguous duplicate email accounts");
              throw new Error(
                "এই Google ইমেইল একাধিক অ্যাকাউন্টে ব্যবহৃত হচ্ছে। Settings → ব্যবহারকারী থেকে ডুপ্লিকেট ইমেইল ঠিক করুন। (This Google email is used by more than one account)"
              );
            }
            user = exactMatch;
          }

          if (!user || !user.isActive) {
            console.log("[NextAuth] Google user not found or inactive");
            throw new Error("এই Google অ্যাকাউন্ট দিয়ে কোনো POS অ্যাকাউন্ট পাওয়া যায়নি। আগে পাসওয়ার্ড দিয়ে লগইন করে Settings → Google অ্যাকাউন্ট থেকে যুক্ত করুন। (No account linked to this Google email)");
          }

          const primaryMembership = user.memberships[0];
          logIdentifier("[NextAuth] Google login successful:", user.username);
          return {
            id: user.id,
            name: user.name,
            username: user.username,
            email: user.email || undefined,
            role: primaryMembership?.role as "OWNER" | "ADMIN" | "MANAGER" | "CASHIER" | "VIEWER" | undefined,
            businessId: primaryMembership?.business?.id,
            businessName: primaryMembership?.business?.name,
            requiresPasswordChange: user.requiresPasswordChange ?? false,
            sessionVersion: user.sessionVersion ?? 0,
          };
        }
        // --- End Google fast path ---

        if (!loginIdentifier) {
          console.log("[NextAuth] missing username / phone");
          return null;
        }

        if (!isOtp && !isGoogle && !credentials?.password) {
          console.log("[NextAuth] missing password for password login");
          return null;
        }

        const identifier = loginIdentifier;
        const passwordInput = credentials?.password;

        // Trusted-proxy header only (x-real-ip), never a client-supplied value:
        // the IP is the rate-limit bucket key for brute-force protection.
        let ip = "127.0.0.1";
        try {
          ip = resolveClientIp(req?.headers as never);
        } catch {
          ip = "127.0.0.1";
        }


        // Rate limit by IP
        if (ipLoginLimiter) {
          const { success } = await ipLoginLimiter.limit(ip);
          if (!success) {
            console.log("[NextAuth] rate limit exceeded for IP:", identityFingerprint(ip));
            throw new Error("Too many login attempts from this IP. Please try again in a minute.");
          }
        } else {
          const { success } = await checkLocalRateLimit(`login:ip:${ip}`, 10, 60000);
          if (!success) {
            console.log("[NextAuth] rate limit exceeded (local) for IP:", identityFingerprint(ip));
            throw new Error("Too many login attempts. Please try again in a minute.");
          }
        }

        // Rate limit by username/phone
        if (usernameLoginLimiter) {
          const { success } = await usernameLoginLimiter.limit(identifier);
          if (!success) {
            console.log("[NextAuth] rate limit exceeded for username:", identityFingerprint(identifier));
            throw new Error("Too many login attempts for this account. Please try again in a minute.");
          }
        } else {
          const { success } = await checkLocalRateLimit(`login:username:${identifier}`, 5, 60000);
          if (!success) {
            console.log("[NextAuth] rate limit exceeded (local) for username:", identityFingerprint(identifier));
            throw new Error("Too many login attempts for this account. Please try again in a minute.");
          }
        }

        // MP-05: exact identity lookup only — never contains/last-10-digits.
        // Phone numbers are resolved to canonical form; a non-canonical
        // input simply matches nothing (closed) instead of the wrong account.
        const cleanInput = identifier.trim();
        const canonicalPhone = normalizePhoneToE164(cleanInput);
        const orConditions: Array<Record<string, unknown>> = [
          { email: cleanInput.toLowerCase() },
          { username: cleanInput },
          { username: cleanInput.toLowerCase() },
          { phone: cleanInput },
        ];
        if (canonicalPhone && canonicalPhone !== cleanInput) {
          orConditions.push({ phone: canonicalPhone });
        }

        // Find user by username OR phone (multi-tenant: one global identity)
        const user = await db.user.findFirst({
          where: {
            OR: orConditions as any,
          },
          include: { memberships: PRIMARY_MEMBERSHIP_QUERY },
        });

        if (!user) {
          console.log("[NextAuth] user not found in DB");
          if (isOtp) {
            throw new Error("এই ফোন নম্বর দিয়ে কোনো অ্যাকাউন্ট পাওয়া যায়নি। অনুগ্রহ করে আগে নতুন অ্যাকাউন্ট খুলুন। (No account found with this phone number)");
          }
          return null;
        }

        if (!user.isActive) {
          console.log("[NextAuth] user is not active");
          return null;
        }

        if (user.lockedUntil && user.lockedUntil > new Date()) {
          console.log("[NextAuth] account is locked");
          throw new Error("Account locked due to too many failed login attempts. Please try again later.");
        }

        // If not OTP, verify password against passwordHash
        if (!isOtp) {
          let isPasswordValid = false;
          try {
            // Offload 12-round bcrypt to PostgreSQL pgcrypto to avoid the CPU cost
            const normHash = (user.passwordHash || '').replace(/^\$2b\$/, '$2a$');
            const pgCheck = await db.$queryRaw<{ matches: boolean }[]>`
              SELECT (crypt(${passwordInput!}, ${normHash}) = ${normHash}) AS "matches"
            `;
            isPasswordValid = Boolean(pgCheck?.[0]?.matches);
          } catch {
            // Fallback to JS bcrypt.compare
            isPasswordValid = await bcrypt.compare(
              passwordInput!,
              user.passwordHash
            );
          }

          if (!isPasswordValid) {
            console.log("[NextAuth] invalid password");
            // MP-09: atomic increment — concurrent brute-force cannot lose counts.
            const updated = await db.user.update({
              where: { id: user.id },
              data: {
                failedLoginAttempts: { increment: 1 },
              },
              select: { failedLoginAttempts: true },
            });
            if (updated.failedLoginAttempts >= 5) {
              await db.user.update({
                where: { id: user.id },
                data: { lockedUntil: new Date(Date.now() + 15 * 60 * 1000) },
              });
            }
            return null;
          }
        }

        console.log("[NextAuth] login successful for user:", identityFingerprint(user.username));
        if (user.failedLoginAttempts > 0 || user.lockedUntil) {
          await db.user.update({
            where: { id: user.id },
            data: { failedLoginAttempts: 0, lockedUntil: null }
          });
        }

        // Resolve primary business from membership
        const primaryMembership = user.memberships[0];
        const businessId = primaryMembership?.business?.id;
        const businessName = primaryMembership?.business?.name;
        const role = primaryMembership?.role;

        // Audit: log successful login (fire-and-forget, non-blocking)
        logAudit({
          businessId: businessId,
          userId: user.id,
          action: 'LOGIN',
          entityType: 'User',
          entityId: user.id,
          details: {
            username: user.username,
            loginMethod: isOtp ? 'otp' : 'password',
            ip,
          },
        }).catch(() => { /* non-blocking */ });

        return {
          id: user.id,
          name: user.name,
          username: user.username,
          email: user.email || undefined,
          role: role as "OWNER" | "ADMIN" | "MANAGER" | "CASHIER" | "VIEWER" | undefined,
          businessId: businessId,
          businessName: businessName,
          requiresPasswordChange: user.requiresPasswordChange ?? false,
          sessionVersion: user.sessionVersion ?? 0,
        };
      }
    })
  ],
  session: {
    strategy: "jwt",
    // MP-07: 7-day session (was 10 years). Shared POS devices must not stay
    // signed in for a decade if a cookie/device is lost or stolen.
    maxAge: 7 * 24 * 60 * 60,
  },
  callbacks: {
    async jwt({ token, user, trigger, session: updateSession }) {
      // Initial sign-in: populate token from user object
      if (user) {
        const u = user as {
          id?: string;
          name?: string | null;
          username?: string;
          role?: "OWNER" | "ADMIN" | "MANAGER" | "CASHIER" | "VIEWER";
          email?: string | null;
          businessId?: string;
          businessName?: string;
          requiresPasswordChange?: boolean;
          sessionVersion?: number;
        };
        token.id = u.id;
        token.name = u.name;
        token.username = u.username;
        token.role = u.role;
        token.email = u.email ?? undefined;
        token.businessId = u.businessId;
        token.businessName = u.businessName;
        token.requiresPasswordChange = u.requiresPasswordChange ?? false;
        token.sessionVersion = u.sessionVersion ?? 0;
      }

      // Business switch: client can only REQUEST a businessId change.
      // role and businessName MUST be resolved server-side from DB —
      // never trust client-supplied values to prevent privilege escalation.
      if (trigger === "update" && updateSession?.businessId) {
        try {
          const userId = (token.id || token.sub) as string;
          const membership = await db.membership.findFirst({
            where: {
              userId,
              businessId: updateSession.businessId,
              isActive: true,
              business: { isActive: true },
            },
            include: {
              business: { select: { id: true, name: true } },
            },
          });
          if (membership) {
            // Only update token if the user truly has an active membership in that business
            token.businessId = membership.business.id;
            token.businessName = membership.business.name;
            token.role = membership.role; // DB-resolved, never client-provided
          }
          // If membership not found or business inactive: silently ignore — token stays unchanged.
          // This prevents cross-business session injection attacks.
        } catch (err) {
          console.error("[NextAuth] Business switch DB lookup failed:", err);
          // Keep existing token values; do not crash the session
        }
      }

      // Email refresh after linking a Google account. Always read the value
      // from the DB — never trust the client-supplied email.
      if (trigger === "update" && typeof updateSession?.email === "string") {
        try {
          const userId = (token.id || token.sub) as string;
          const dbUser = await db.user.findUnique({
            where: { id: userId },
            select: { email: true },
          });
          if (dbUser?.email) token.email = dbUser.email;
        } catch (err) {
          console.error("[NextAuth] Email refresh DB lookup failed:", err);
        }
      }

      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = (token.id || token.sub) as string;
        session.user.name = (token.name as string) || session.user.name;
        session.user.username = token.username as string;
        session.user.role = token.role as "OWNER" | "ADMIN" | "MANAGER" | "CASHIER" | "VIEWER";
        session.user.email = (token.email as string) || session.user.email;
        session.user.businessId = token.businessId as string;
        session.user.businessName = token.businessName as string;
        session.user.requiresPasswordChange = Boolean(token.requiresPasswordChange);
        session.user.sessionVersion = (token.sessionVersion as number) ?? 0;
      }
      return session;
    }
  },
  pages: {
    signIn: "/login",
  },
  secret: process.env.NEXTAUTH_SECRET,
  debug: process.env.NODE_ENV === 'development',
};

// SECURITY: never fall back to a hardcoded secret. A missing NEXTAUTH_SECRET in
// production means all JWTs would be signed with a publicly known value.
if (
  !process.env.NEXTAUTH_SECRET &&
  process.env.NODE_ENV === 'production' &&
  process.env.NEXT_PHASE !== 'phase-production-build'
) {
  throw new Error(
    "NEXTAUTH_SECRET is not defined. Refusing to start with an insecure default secret. Please set NEXTAUTH_SECRET in your environment variables.",
  );
}
