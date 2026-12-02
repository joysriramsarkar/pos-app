export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireAuth } from "@/lib/api-middleware";
import { checkPermission, requireBusinessContext } from "@/lib/tenant";
import { logAudit } from "@/lib/audit";
import {
  ensureCategoriesForBusiness,
  getCategoryRecords,
} from "@/lib/store-categories";
import { normalizeAttributeDefinitions } from "@/lib/store-types";

const AttributeSchema = z.object({
  key: z.string().trim().min(1).max(40).regex(/^[a-zA-Z0-9_]+$/, "Invalid attribute key"),
  label: z.string().trim().min(1).max(60),
  labelBn: z.string().trim().max(60).optional(),
  type: z.enum(["text", "number", "select", "date"]),
  options: z.array(z.string().trim().min(1).max(60)).max(50).optional(),
  required: z.boolean().optional(),
});

const CategoryInputSchema = z.object({
  name: z.string().trim().min(1, "Category name is required").max(80),
  nameBn: z.string().trim().max(80).optional().nullable(),
  description: z.string().trim().max(300).optional().nullable(),
  attributes: z.array(AttributeSchema).max(30).optional(),
  sortOrder: z.number().int().min(0).max(10000).optional(),
});

function parseBody(body: unknown) {
  return CategoryInputSchema.safeParse(body);
}

function duplicateNameError(name: string) {
  return NextResponse.json(
    { success: false, error: `"${name}" নামে একটি ক্যাটাগরি ইতিমধ্যে আছে।` },
    { status: 409 },
  );
}

// GET /api/categories — category catalog for the active business.
// Lazily seeds/repairs the catalog so new and legacy tenants both get the
// categories + attribute schema of their store type.
export async function GET(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (!authResult.authorized) return authResult.response;

  const ctx = await requireBusinessContext();
  if (ctx instanceof NextResponse) return ctx;

  try {
    const businessId = ctx.business.id;
    const { storeType, seeded, enriched } = await ensureCategoriesForBusiness(businessId);
    const categories = await getCategoryRecords(businessId);

    return NextResponse.json({
      success: true,
      data: categories,
      storeType,
      repaired: seeded + enriched,
    });
  } catch (error) {
    console.error("[categories] GET failed:", error);
    return NextResponse.json(
      { success: false, error: "ক্যাটাগরি লোড করা যায়নি।" },
      { status: 500 },
    );
  }
}

// POST /api/categories — create a tenant category with its attribute schema.
export async function POST(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (!authResult.authorized) return authResult.response;

  const ctx = await requireBusinessContext();
  if (ctx instanceof NextResponse) return ctx;

  const denied = checkPermission(ctx, "products.edit");
  if (denied) return denied;

  const body = await request.json().catch(() => null);
  const parsed = parseBody(body);
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, error: "Validation failed", details: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  const businessId = ctx.business.id;
  const input = parsed.data;
  const name = input.name.trim();

  const existing = await db.category.findFirst({
    where: {
      businessId,
      name: { equals: name, mode: "insensitive" },
    },
    select: { id: true },
  });
  if (existing) return duplicateNameError(name);

  try {
    const category = await db.category.create({
      data: {
        businessId,
        name,
        nameBn: input.nameBn?.trim() || null,
        description: input.description?.trim() || null,
        attributes: normalizeAttributeDefinitions(input.attributes ?? []) as unknown as Prisma.InputJsonValue,
        sortOrder: input.sortOrder ?? 500,
      },
    });

    await logAudit({
      businessId,
      userId: ctx.user.id,
      action: "CREATE_CATEGORY",
      entityType: "Category",
      entityId: category.id,
      details: { name, attributes: category.attributes },
    }).catch(() => {});

    const records = await getCategoryRecords(businessId);
    return NextResponse.json(
      {
        success: true,
        data: records.find((item) => item.id === category.id) ?? records[records.length - 1],
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("[categories] POST failed:", error);
    return NextResponse.json(
      { success: false, error: "ক্যাটাগরি তৈরি করা যায়নি।" },
      { status: 500 },
    );
  }
}
