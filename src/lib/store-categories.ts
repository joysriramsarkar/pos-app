import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import {
  getStoreTypeProfile,
  inferStoreTypeFromCategories,
  isStoreTypeId,
  normalizeAttributeDefinitions,
  type AttributeDefinition,
  type StoreTypeId,
} from "@/lib/store-types";

const ATTRIBUTE_JSON = (value: AttributeDefinition[]) =>
  value as unknown as Prisma.InputJsonValue;

export interface CategoryRecord {
  id: string;
  name: string;
  nameBn: string | null;
  description: string | null;
  attributes: AttributeDefinition[];
  sortOrder: number;
  productCount: number;
}

/**
 * Resolve the tenant's store type. Order of trust:
 * 1. the explicit argument (registration / settings save),
 * 2. `Business.businessType`,
 * 3. `business_settings.business_type` (older tenants),
 * 4. inference from seeded category names,
 * 5. "general".
 */
export async function resolveStoreType(
  businessId: string,
  explicit?: string | null,
): Promise<StoreTypeId> {
  if (isStoreTypeId(explicit)) return explicit;

  const [business, setting, categories] = await Promise.all([
    db.business.findUnique({
      where: { id: businessId },
      select: { businessType: true },
    }),
    db.businessSetting.findUnique({
      where: { businessId_key: { businessId, key: "business_type" } },
      select: { value: true },
    }),
    db.category.findMany({
      where: { businessId },
      select: { name: true },
    }),
  ]);

  if (isStoreTypeId(business?.businessType)) return business.businessType;
  if (isStoreTypeId(setting?.value)) return setting.value;

  const inferred = inferStoreTypeFromCategories(categories.map((c) => c.name));

  // Remember the inference so the settings screen can show a real value.
  if (!business?.businessType) {
    await db.business
      .updateMany({
        where: { id: businessId, businessType: null },
        data: { businessType: inferred },
      })
      .catch(() => {});
  }

  return inferred;
}

function profileCategoryAttributes(storeType: StoreTypeId, name: string): AttributeDefinition[] {
  const profile = getStoreTypeProfile(storeType);
  return profile.categories.find((category) => category.name === name)?.attributes ?? [];
}

/**
 * Keep the tenant category catalog in sync with its store-type profile:
 * - seed the profile when the tenant has no categories (new registration),
 * - optionally add profile categories the tenant is missing,
 * - add any category referenced by an existing product but missing from the
 *   catalog (legacy / CSV import),
 * - fill in attributes for rows created before this feature existed.
 *
 * Safe to call repeatedly; it only writes rows that need it.
 */
export async function ensureCategoriesForBusiness(
  businessId: string,
  options: { storeType?: string | null; seedMissing?: boolean } = {},
): Promise<{ storeType: StoreTypeId; seeded: number; enriched: number }> {
  const storeType = await resolveStoreType(businessId, options.storeType);
  const profile = getStoreTypeProfile(storeType);

  const [existing, productCategories] = await Promise.all([
    db.category.findMany({
      where: { businessId },
      select: { id: true, name: true, attributes: true, sortOrder: true },
    }),
    db.product.findMany({
      where: { businessId },
      distinct: ["category"],
      select: { category: true },
    }),
  ]);

  const existingNames = new Set(existing.map((category) => category.name));
  const seedMissing = options.seedMissing === true || existing.length === 0;

  const toCreate: Prisma.CategoryCreateManyInput[] = [];

  if (seedMissing) {
    profile.categories.forEach((category, index) => {
      if (existingNames.has(category.name)) return;
      existingNames.add(category.name);
      toCreate.push({
        businessId,
        name: category.name,
        nameBn: category.nameBn,
        description: category.description ?? null,
        attributes: ATTRIBUTE_JSON(category.attributes),
        sortOrder: index,
      });
    });
  }

  // Product categories that predate the catalog (legacy data / CSV import).
  for (const { category } of productCategories) {
    const name = category?.trim();
    if (!name || existingNames.has(name)) continue;
    existingNames.add(name);
    const profileCategory = profile.categories.find((item) => item.name === name);
    toCreate.push({
      businessId,
      name,
      nameBn: profileCategory?.nameBn ?? null,
      description: profileCategory?.description ?? null,
      attributes: ATTRIBUTE_JSON(profileCategory?.attributes ?? []),
      sortOrder: 100 + toCreate.length,
    });
  }

  let seeded = 0;
  if (toCreate.length > 0) {
    const result = await db.category.createMany({
      data: toCreate,
      skipDuplicates: true,
    });
    seeded = result.count;
  }

  // Backfill attribute schemas for rows created before this feature, and fix
  // the accidental sort order of legacy rows. An empty array means "checked,
  // deliberately no fields", so only null is enriched.
  const needsRepair = existing.filter((category) => {
    if (category.attributes === null) return true;
    if (category.sortOrder !== 0) return false;
    const profileIndex = profile.categories.findIndex(
      (item) => item.name === category.name,
    );
    return profileIndex > 0;
  });

  if (needsRepair.length > 0) {
    await Promise.all(
      needsRepair.map((category) => {
        const profileIndex = profile.categories.findIndex(
          (item) => item.name === category.name,
        );
        return db.category
          .update({
            where: { id: category.id },
            data: {
              ...(category.attributes === null
                ? {
                    attributes: ATTRIBUTE_JSON(
                      profileCategoryAttributes(storeType, category.name),
                    ),
                  }
                : {}),
              // Legacy rows all have sortOrder 0; restore the profile order so
              // the dropdown is not alphabetical-by-accident.
              ...(category.sortOrder === 0 && profileIndex > 0
                ? { sortOrder: profileIndex }
                : {}),
            },
          })
          .catch(() => {});
      }),
    );
  }

  return { storeType, seeded, enriched: needsRepair.length };
}

export async function getCategoryRecords(businessId: string): Promise<CategoryRecord[]> {
  const [categories, counts] = await Promise.all([
    db.category.findMany({
      where: { businessId },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    }),
    db.product.groupBy({
      by: ["category"],
      where: { businessId },
      _count: { _all: true },
    }),
  ]);

  const countByName = new Map(
    counts.map((row) => [row.category, row._count._all] as const),
  );

  return categories.map((category) => ({
    id: category.id,
    name: category.name,
    nameBn: category.nameBn,
    description: category.description,
    attributes: normalizeAttributeDefinitions(category.attributes),
    sortOrder: category.sortOrder,
    productCount: countByName.get(category.name) ?? 0,
  }));
}

/** Attribute schema for one category name, used by the product form. */
export function attributesForCategory(
  storeType: StoreTypeId,
  categoryName: string,
): AttributeDefinition[] {
  return profileCategoryAttributes(storeType, categoryName);
}
