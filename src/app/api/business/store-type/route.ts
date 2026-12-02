export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireAuth } from "@/lib/api-middleware";
import { checkPermission, requireBusinessContext } from "@/lib/tenant";
import { logAudit } from "@/lib/audit";
import { ensureCategoriesForBusiness } from "@/lib/store-categories";
import { getStoreTypeProfile, isStoreTypeId } from "@/lib/store-types";

const StoreTypeSchema = z.object({
  storeType: z.string(),
  seedDefaults: z.boolean().optional().default(false),
});

// PATCH /api/business/store-type — switch the shop profile.
// Existing categories and products are never deleted; at most the new
// profile's missing categories are added when `seedDefaults` is true.
export async function PATCH(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (!authResult.authorized) return authResult.response;

  const ctx = await requireBusinessContext();
  if (ctx instanceof NextResponse) return ctx;

  const denied = checkPermission(ctx, "settings.update");
  if (denied) return denied;

  const body = await request.json().catch(() => null);
  const parsed = StoreTypeSchema.safeParse(body);
  if (!parsed.success || !isStoreTypeId(parsed.data.storeType)) {
    return NextResponse.json(
      { success: false, error: "অজানা দোকানের ধরন।" },
      { status: 400 },
    );
  }

  const businessId = ctx.business.id;
  const storeType = parsed.data.storeType;
  const profile = getStoreTypeProfile(storeType);

  try {
    await db.$transaction(async (tx) => {
      await tx.business.update({
        where: { id: businessId },
        data: { businessType: storeType },
      });
      await tx.businessSetting.upsert({
        where: { businessId_key: { businessId, key: "business_type" } },
        create: { businessId, key: "business_type", value: storeType },
        update: { value: storeType },
      });
      await logAudit(
        {
          businessId,
          userId: ctx.user.id,
          action: "UPDATE_STORE_TYPE",
          entityType: "Business",
          entityId: businessId,
          details: { storeType },
        },
        tx,
      );
    });

    const result = await ensureCategoriesForBusiness(businessId, {
      storeType,
      seedMissing: parsed.data.seedDefaults,
    });

    return NextResponse.json({
      success: true,
      storeType,
      storeTypeLabel: profile.label,
      seeded: result.seeded,
    });
  } catch (error) {
    console.error("[store-type] PATCH failed:", error);
    return NextResponse.json(
      { success: false, error: "দোকানের ধরন পরিবর্তন করা যায়নি।" },
      { status: 500 },
    );
  }
}
