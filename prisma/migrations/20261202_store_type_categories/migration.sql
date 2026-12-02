-- Per-store-type category & attribute system.
--
-- businesses.business_type stores the active store-type profile id
-- (grocery / clothing / pharmacy / …). It is nullable for legacy tenants; the
-- app resolves it from business_settings.business_type or from the already
-- seeded category names.
--
-- categories.attributes holds the attribute definitions for products in that
-- category (e.g. clothing: size + colour; grocery: brand + expiry).
-- categories.sort_order keeps the merchant-defined ordering stable.

ALTER TABLE "businesses" ADD COLUMN IF NOT EXISTS "business_type" TEXT;

ALTER TABLE "categories" ADD COLUMN IF NOT EXISTS "attributes" JSONB;
ALTER TABLE "categories" ADD COLUMN IF NOT EXISTS "sort_order" INTEGER NOT NULL DEFAULT 0;

-- Seed business_type for tenants registered after business_type settings
-- started being written. Legacy tenants stay NULL and are inferred at runtime.
UPDATE "businesses" AS b
SET "business_type" = bs."value"
FROM "business_settings" AS bs
WHERE bs."business_id" = b."id"
  AND bs."key" = 'business_type'
  AND b."business_type" IS NULL
  AND bs."value" IN (
    'grocery', 'pharmacy', 'clothing', 'footwear', 'electronics',
    'restaurant', 'bakery', 'cosmetics', 'hardware', 'stationery', 'general'
  );

CREATE INDEX IF NOT EXISTS "categories_business_id_sort_order_idx"
  ON "categories" ("business_id", "sort_order");
