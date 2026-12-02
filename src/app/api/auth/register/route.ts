/**
 * POST /api/auth/register
 *
 * Multi-tenant registration flow:
 * 1. Validate inputs
 * 2. Create User (with bcrypt passwordHash)
 * 3. Create Business
 * 4. Create Membership (role: OWNER)
 * — all in a single DB transaction —
 */

import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { z } from "zod";
import { normalizePhoneToE164 } from "@/lib/phone";
import { getStoreTypeProfile, isStoreTypeId } from "@/lib/store-types";

const RegisterSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters").max(100),
  username: z
    .string()
    .min(3, "Username must be at least 3 characters")
    .max(50)
    .regex(/^[a-zA-Z0-9_]+$/, "Username can only contain letters, numbers, and underscores"),
  phone: z.string().optional().nullable(),
  password: z.string().min(6, "Password must be at least 6 characters"),
  businessName: z.string().min(2, "Business name must be at least 2 characters").max(200),
  businessType: z.string().default("grocery"),
  businessPhone: z.string().optional().nullable(),
  businessAddress: z.string().optional().nullable(),
  currency: z.string().default("INR"),
  timezone: z.string().default("Asia/Kolkata"),
});

function generateSlug(name: string): string {
  const ascii = name
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .trim()
    .substring(0, 60);
  // MP-38: Bengali-only names ("লক্ষ্মণ ভাণ্ডার") produce an empty slug.
  // Fall back to a random shop slug instead of "" / "-1".
  if (!ascii || ascii === "-") {
    return `shop-${Math.random().toString(36).slice(2, 8)}`;
  }
  return ascii;
}

async function ensureUniqueSlug(baseSlug: string): Promise<string> {
  let slug = baseSlug;
  let counter = 0;

  while (true) {
    const existing = await db.business.findUnique({ where: { slug } });
    if (!existing) return slug;
    counter++;
    slug = `${baseSlug}-${counter}`;
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = RegisterSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const {
      name,
      username,
      phone,
      password,
      businessName,
      businessType,
      businessPhone,
      businessAddress,
      currency,
      timezone,
    } = parsed.data;

    const cleanUsername = username.trim().toLowerCase();
    // MP-05: store canonical phone so exact lookups match (never fuzzy).
    const cleanPhone = phone?.trim() ? (normalizePhoneToE164(phone.trim()) ?? phone.trim()) : null;
    const storeType = isStoreTypeId(businessType) ? businessType : "general";
    const storeProfile = getStoreTypeProfile(storeType);

    // Check for existing username
    const existingUsername = await db.user.findFirst({
      where: {
        OR: [
          { username: cleanUsername },
          { username: username.trim() },
        ],
      },
    });
    if (existingUsername) {
      return NextResponse.json(
        { error: "Username already taken", field: "username" },
        { status: 409 }
      );
    }

    // Check for existing phone (if provided)
    if (cleanPhone) {
      const existingPhone = await db.user.findUnique({ where: { phone: cleanPhone } });
      if (existingPhone) {
        return NextResponse.json(
          { error: "Phone number already registered", field: "phone" },
          { status: 409 }
        );
      }
    }

    // Hash the password
    const passwordHash = await bcrypt.hash(password, 12);

    // Generate unique business slug
    const baseSlug = generateSlug(businessName);
    const slug = await ensureUniqueSlug(baseSlug);

    // Create User + Business + Membership + Settings + Categories in a single transaction
    const result = await db.$transaction(async (tx) => {
      // 1. Create user
      const user = await tx.user.create({
        data: {
          name: name.trim(),
          username: cleanUsername,
          phone: cleanPhone,
          passwordHash,
          isActive: true,
          requiresPasswordChange: false,
        },
      });

      // 2. Create business
      const business = await tx.business.create({
        data: {
          name: businessName.trim(),
          slug,
          phone: businessPhone || null,
          address: businessAddress || null,
          currency,
          timezone,
          businessType: storeType,
          isActive: true,
        },
      });

      // 3. Create membership (OWNER)
      const membership = await tx.membership.create({
        data: {
          userId: user.id,
          businessId: business.id,
          role: "OWNER",
          isActive: true,
        },
      });

      // 4. Create business settings
      await tx.businessSetting.createMany({
        data: [
          { businessId: business.id, key: "store_name", value: businessName.trim() },
          { businessId: business.id, key: "store_name_bn", value: businessName.trim() },
          { businessId: business.id, key: "business_type", value: storeType },
          { businessId: business.id, key: "store_phone", value: businessPhone || cleanPhone || "" },
          { businessId: business.id, key: "store_address", value: businessAddress || "" },
          { businessId: business.id, key: "currency_symbol", value: currency === "BDT" ? "৳" : "₹" },
        ],
      });

      // 5. Seed the store-type profile's categories, each with the attribute
      // schema its products should ask for (size/colour for clothing, brand/
      // expiry for grocery, …).
      await tx.category.createMany({
        data: storeProfile.categories.map((cat, index) => ({
          businessId: business.id,
          name: cat.name,
          nameBn: cat.nameBn,
          description: cat.description ?? null,
          attributes: cat.attributes as unknown as Prisma.InputJsonValue,
          sortOrder: index,
        })),
      });

      return { user, business, membership };
    }, { maxWait: 15000, timeout: 30000 });

    return NextResponse.json(
      {
        success: true,
        message: "Account created successfully",
        user: {
          id: result.user.id,
          username: result.user.username,
          name: result.user.name,
        },
        business: {
          id: result.business.id,
          name: result.business.name,
          slug: result.business.slug,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[register] Error:", error);
    // MP-38/SEC-003: unique-race → 409, never leak Prisma internals.
    const code = (error as { code?: string })?.code;
    if (code === "P2002") {
      return NextResponse.json(
        { error: "Username, phone, or business already exists" },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { error: "Registration failed. Please try again." },
      { status: 500 }
    );
  }
}
