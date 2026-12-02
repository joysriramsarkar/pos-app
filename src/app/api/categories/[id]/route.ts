export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireAuth } from "@/lib/api-middleware";
import { checkPermission, requireBusinessContext } from "@/lib/tenant";
import { logAudit } from "@/lib/audit";
import { getCategoryRecords } from "@/lib/store-categories";
import { normalizeAttributeDefinitions } from "@/lib/store-types";

const AttributeSchema = z.object({
  key: z.string().trim().min(1).max(40).regex(/^[a-zA-Z0-9_]+$/, "Invalid attribute key"),
  label: z.string().trim().min(1).max(60),
  labelBn: z.string().trim().max(60).optional(),
  type: z.enum(["text", "number", "select", "date"]),
  options: z.array(z.string().trim().min(1).max(60)).max(50).optional(),
  required: z.boolean().optional(),
});

const CategoryUpdateSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  nameBn: z.string().trim().max(80).optional().nullable(),
  description: z.string().trim().max(300).optional().nullable(),
  attributes: z.array(AttributeSchema).max(30).optional(),
  sortOrder: z.number().int().min(0).max(10000).optional(),
});

// PATCH /api/categories/[id] — rename / edit attributes.
// Renaming also re-points existing products, because Product.category is a
// denormalized string (kept for POS speed).
export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const authResult = await requireAuth(request);
  if (!authResult.authorized) return authResult.response;

  const ctx = await requireBusinessContext();
  if (ctx instanceof NextResponse) return ctx;

  const denied = checkPermission(ctx, "products.edit");
  if (denied) return denied;

  const { id } = await context.params;
  const businessId = ctx.business.id;

  const body = await request.json().catch(() => null);
  const parsed = CategoryUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, error: "Validation failed", details: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  const existing = await db.category.findFirst({
    where: { id, businessId },
    select: { id: true, name: true, nameBn: true, description: true, attributes: true, sortOrder: true },
  });
  if (!existing) {
    return NextResponse.json({ success: false, error: "ক্যাটাগরি পাওয়া যায়নি।" }, { status: 404 });
  }

  const input = parsed.data;
  const name = input.name?.trim();

  if (name && name.toLowerCase() !== existing.name.toLowerCase()) {
    const duplicate = await db.category.findFirst({
      where: {
        businessId,
        name: { equals: name, mode: "insensitive" },
        NOT: { id },
      },
      select: { id: true },
    });
    if (duplicate) {
      return NextResponse.json(
        { success: false, error: `"${name}" নামে একটি ক্যাটাগরি ইতিমধ্যে আছে।` },
        { status: 409 },
      );
    }
  }

  try {
    await db.$transaction(async (tx) => {
      await tx.category.update({
        where: { id },
        data: {
          name: name ?? undefined,
          nameBn: input.nameBn === undefined ? undefined : input.nameBn?.trim() || null,
          description:
            input.description === undefined ? undefined : input.description?.trim() || null,
            attributes:
            input.attributes === undefined
              ? undefined
              : (normalizeAttributeDefinitions(input.attributes) as unknown as Prisma.InputJsonValue),
          sortOrder: input.sortOrder,
        },
      });

      // Keep products in sync when a category is renamed.
      if (name && name !== existing.name) {
        await tx.product.updateMany({
          where: { businessId, category: existing.name },
          data: { category: name },
        });
      }

      await logAudit(
        {
          businessId,
          userId: ctx.user.id,
          action: "UPDATE_CATEGORY",
          entityType: "Category",
          entityId: id,
          details: {
            from: { name: existing.name, attributes: existing.attributes },
            to: { name: name ?? existing.name, attributes: input.attributes },
          },
        },
        tx,
      );
    });

    const records = await getCategoryRecords(businessId);
    return NextResponse.json({
      success: true,
      data: records.find((item) => item.id === id),
    });
  } catch (error) {
    console.error("[categories] PATCH failed:", error);
    return NextResponse.json(
      { success: false, error: "ক্যাটাগরি সংরক্ষণ করা যায়নি।" },
      { status: 500 },
    );
  }
}

// DELETE /api/categories/[id] — only when no products use it.
export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const authResult = await requireAuth(request);
  if (!authResult.authorized) return authResult.response;

  const ctx = await requireBusinessContext();
  if (ctx instanceof NextResponse) return ctx;

  const denied = checkPermission(ctx, "products.edit");
  if (denied) return denied;

  const { id } = await context.params;
  const businessId = ctx.business.id;

  const category = await db.category.findFirst({
    where: { id, businessId },
    select: { id: true, name: true },
  });
  if (!category) {
    return NextResponse.json({ success: false, error: "ক্যাটাগরি পাওয়া যায়নি।" }, { status: 404 });
  }

  const productCount = await db.product.count({
    where: { businessId, category: category.name },
  });
  if (productCount > 0) {
    return NextResponse.json(
      {
        success: false,
        error: `এই ক্যাটাগরিতে ${productCount}টি পণ্য আছে। আগে পণ্যগুলোর ক্যাটাগরি বদলান।`,
        productCount,
      },
      { status: 409 },
    );
  }

  try {
    await db.$transaction(async (tx) => {
      await tx.category.delete({ where: { id } });
      await logAudit(
        {
          businessId,
          userId: ctx.user.id,
          action: "DELETE_CATEGORY",
          entityType: "Category",
          entityId: id,
          details: { name: category.name },
        },
        tx,
      );
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[categories] DELETE failed:", error);
    return NextResponse.json(
      { success: false, error: "ক্যাটাগরি মুছে ফেলা যায়নি।" },
      { status: 500 },
    );
  }
}
