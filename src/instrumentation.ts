// Next.js instrumentation hook — runs once on server startup (not during build or tests)
// https://nextjs.org/docs/app/building-your-application/optimizing/instrumentation
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    try {
      await import("@/lib/env");
    } catch (e) {
      // Loud on purpose: a misconfigured deploy must be obvious in logs, not
      // silently degrade into per-request failures. (A previous boot-exit
      // variant was reverted — keep serving, but never bury the error.)
      console.error("[instrumentation] Failed to load env — check DATABASE_URL, NEXTAUTH_SECRET, NEXTAUTH_URL, ALLOWED_ORIGINS, RESTORE_CONFIRMATION_TOKEN:", e);
    }

    // C6: ALLOWED_ORIGINS check
    if (process.env.NODE_ENV === "production" && !process.env.ALLOWED_ORIGINS) {
      console.error(
        "[STARTUP] ALLOWED_ORIGINS is not set in production. CSRF/CORS will reject cross-origin writes — set it to the exact production origin (e.g. https://pos.onuron.org)."
      );
    }
  }
}
