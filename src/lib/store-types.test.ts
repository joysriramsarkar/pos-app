import { describe, expect, it } from "vitest";
import {
  STORE_TYPE_IDS,
  STORE_TYPES,
  getStoreTypeProfile,
  inferStoreTypeFromCategories,
  isStoreTypeId,
  normalizeAttributeDefinitions,
} from "./store-types";

describe("store-type profiles", () => {
  it("covers every declared store type", () => {
    expect(STORE_TYPES.map((profile) => profile.id).sort()).toEqual(
      [...STORE_TYPE_IDS].sort(),
    );
  });

  it("gives every shop type a usable category catalog", () => {
    for (const profile of STORE_TYPES) {
      expect(profile.label.length).toBeGreaterThan(0);
      expect(profile.units.length).toBeGreaterThan(0);
      expect(profile.categories.length).toBeGreaterThan(0);
    }
  });

  it("keeps category names unique within a profile", () => {
    for (const profile of STORE_TYPES) {
      const names = profile.categories.map((category) => category.name);
      expect(new Set(names).size).toBe(names.length);
    }
  });

  it("keeps attribute keys unique and select fields populated", () => {
    for (const profile of STORE_TYPES) {
      for (const category of profile.categories) {
        const keys = category.attributes.map((attribute) => attribute.key);
        expect(new Set(keys).size).toBe(keys.length);
        for (const attribute of category.attributes) {
          expect(attribute.key).toMatch(/^[a-zA-Z0-9_]+$/);
          expect(attribute.label.length).toBeGreaterThan(0);
          if (attribute.type === "select") {
            expect(attribute.options?.length ?? 0).toBeGreaterThan(0);
          }
        }
      }
    }
  });

  it("asks clothing for size/colour and grocery for brand/expiry", () => {
    const clothing = getStoreTypeProfile("clothing");
    const mens = clothing.categories.find((category) => category.name === "Men's Wear");
    expect(mens?.attributes.map((attribute) => attribute.key)).toEqual(
      expect.arrayContaining(["size", "color"]),
    );

    const grocery = getStoreTypeProfile("grocery");
    const groceries = grocery.categories.find((category) => category.name === "Groceries");
    expect(groceries?.attributes.map((attribute) => attribute.key)).toEqual(
      expect.arrayContaining(["brand", "expiry"]),
    );
    expect(groceries?.attributes.map((attribute) => attribute.key)).not.toContain("size");
  });

  it("falls back to the general profile for unknown ids", () => {
    expect(getStoreTypeProfile("not-a-shop").id).toBe("general");
    expect(getStoreTypeProfile(null).id).toBe("general");
    expect(isStoreTypeId("clothing")).toBe(true);
    expect(isStoreTypeId("nope")).toBe(false);
  });
});

describe("inferStoreTypeFromCategories", () => {
  it("recognises the seeded grocery catalog", () => {
    expect(
      inferStoreTypeFromCategories(["Groceries", "Beverages", "Dairy & Frozen"]),
    ).toBe("grocery");
  });

  it("recognises the seeded clothing catalog", () => {
    expect(
      inferStoreTypeFromCategories(["Men's Wear", "Women's Wear", "Kids & Baby"]),
    ).toBe("clothing");
  });

  it("defaults to general when nothing matches", () => {
    expect(inferStoreTypeFromCategories([])).toBe("general");
    expect(inferStoreTypeFromCategories(["My custom category"])).toBe("general");
  });
});

describe("normalizeAttributeDefinitions", () => {
  it("drops malformed rows, dedupes keys and keeps select options", () => {
    const result = normalizeAttributeDefinitions([
      { key: "size", label: "Size", labelBn: "সাইজ", type: "select", options: ["S", "M", " "] },
      { key: "size", label: "Duplicate", type: "text" },
      { key: "bad key", label: "Bad", type: "text" },
      { key: "empty", label: "", type: "text" },
      { key: "expiry", label: "Expiry", type: "date" },
    ]);

    expect(result).toHaveLength(2);
    expect(result[0]).toMatchObject({
      key: "size",
      labelBn: "সাইজ",
      type: "select",
      options: ["S", "M"],
    });
    expect(result[1].key).toBe("expiry");
    expect(normalizeAttributeDefinitions(null)).toEqual([]);
  });
});
