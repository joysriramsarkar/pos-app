/**
 * Per-store-type catalog: categories, product attributes (size, colour, brand,
 * expiry, …) and units.
 *
 * Why this file exists: a grocery shop and a clothing shop should not see the
 * same product form. `Business.businessType` selects a profile, the profile's
 * categories are seeded into `Category` for that tenant, and each category
 * carries the attribute definitions the product form should ask for.
 *
 * `Category.name` (the English value) is the stable key stored in
 * `Product.category`, so never rename an existing category id/name here — add a
 * new one instead.
 */

export const STORE_TYPE_IDS = [
  "grocery",
  "pharmacy",
  "clothing",
  "footwear",
  "electronics",
  "restaurant",
  "bakery",
  "cosmetics",
  "hardware",
  "stationery",
  "general",
] as const;

export type StoreTypeId = (typeof STORE_TYPE_IDS)[number];

export type AttributeType = "text" | "number" | "select" | "date";

export interface AttributeDefinition {
  /** Stable storage key inside Product.attributes (e.g. "size"). */
  key: string;
  label: string;
  labelBn: string;
  type: AttributeType;
  /** Choices for `type: "select"`. Values are stored as-is. */
  options?: string[];
  required?: boolean;
  placeholder?: string;
}

export interface CategoryDefinition {
  name: string;
  nameBn: string;
  description?: string;
  attributes: AttributeDefinition[];
}

export interface StoreTypeProfile {
  id: StoreTypeId;
  label: string;
  labelEn: string;
  icon: string;
  description: string;
  units: string[];
  categories: CategoryDefinition[];
}

const BRAND: AttributeDefinition = {
  key: "brand",
  label: "Brand",
  labelBn: "ব্র্যান্ড",
  type: "text",
};

const EXPIRY: AttributeDefinition = {
  key: "expiry",
  label: "Expiry date",
  labelBn: "মেয়াদ শেষ",
  type: "date",
};

const COLOR: AttributeDefinition = {
  key: "color",
  label: "Colour",
  labelBn: "রঙ",
  type: "select",
  options: [
    "Black",
    "White",
    "Red",
    "Blue",
    "Green",
    "Yellow",
    "Pink",
    "Purple",
    "Brown",
    "Grey",
    "Orange",
    "Navy",
    "Maroon",
    "Multi",
  ],
};

const FABRIC: AttributeDefinition = {
  key: "fabric",
  label: "Fabric",
  labelBn: "কাপড়",
  type: "text",
  placeholder: "Cotton, Silk, Denim…",
} as AttributeDefinition;

const CLOTHING_SIZE: AttributeDefinition = {
  key: "size",
  label: "Size",
  labelBn: "সাইজ",
  type: "select",
  options: ["XS", "S", "M", "L", "XL", "XXL", "3XL", "Free Size"],
};

const KIDS_SIZE: AttributeDefinition = {
  key: "size",
  label: "Size",
  labelBn: "সাইজ",
  type: "select",
  options: ["0-3M", "3-6M", "6-12M", "1-2Y", "2-3Y", "4-5Y", "6-7Y", "8-9Y", "10-11Y", "12-13Y"],
};

const SHOE_SIZE: AttributeDefinition = {
  key: "size",
  label: "Size (UK)",
  labelBn: "সাইজ (UK)",
  type: "select",
  options: ["UK 4", "UK 5", "UK 6", "UK 7", "UK 8", "UK 9", "UK 10", "UK 11", "UK 12"],
};

const WARRANTY: AttributeDefinition = {
  key: "warranty",
  label: "Warranty",
  labelBn: "ওয়ারেন্টি",
  type: "select",
  options: ["No warranty", "6 months", "1 year", "2 years"],
};

const MATERIAL: AttributeDefinition = {
  key: "material",
  label: "Material",
  labelBn: "উপাদান",
  type: "text",
};

const VOLUME: AttributeDefinition = {
  key: "volume",
  label: "Volume / Weight",
  labelBn: "পরিমাণ",
  type: "text",
  placeholder: "500 ml / 1 kg",
} as AttributeDefinition;

export const STORE_TYPES: StoreTypeProfile[] = [
  {
    id: "grocery",
    label: "মুদি ও খাদ্যদ্রব্য",
    labelEn: "Grocery & Food",
    icon: "🛒",
    description: "চাল, ডাল, তেল, স্ন্যাক্স, পানীয়",
    units: ["piece", "kg", "gram", "liter", "ml", "packet", "dozen", "box", "bottle"],
    categories: [
      {
        name: "Groceries",
        nameBn: "মুদি ও চাল-ডাল",
        description: "Rice, lentils, oil, spices and grains",
        attributes: [BRAND, VOLUME, EXPIRY],
      },
      {
        name: "Packaged Snacks",
        nameBn: "প্যাকেটজাত খাবার",
        description: "Biscuits, chips, noodles",
        attributes: [BRAND, { key: "flavour", label: "Flavour", labelBn: "ফ্লেভার", type: "text" }, EXPIRY],
      },
      {
        name: "Beverages",
        nameBn: "পানীয়",
        description: "Cold drinks, tea, coffee, juice",
        attributes: [
          BRAND,
          { key: "volume", label: "Volume", labelBn: "পরিমাণ", type: "select", options: ["200 ml", "250 ml", "500 ml", "750 ml", "1 L", "1.5 L", "2 L"] },
          EXPIRY,
        ],
      },
      {
        name: "Dairy & Frozen",
        nameBn: "দুগ্ধজাত ও হিমায়িত",
        description: "Milk, butter, curd, ghee, frozen items",
        attributes: [
          BRAND,
          EXPIRY,
          { key: "storage", label: "Storage", labelBn: "সংরক্ষণ", type: "select", options: ["Normal", "Fridge", "Freezer"] },
        ],
      },
      {
        name: "Personal Care",
        nameBn: "ব্যক্তিগত যত্ন",
        description: "Soap, shampoo, toothpaste",
        attributes: [BRAND, EXPIRY],
      },
      {
        name: "Household & Cleaning",
        nameBn: "গৃহস্থালি ও পরিষ্কার",
        description: "Detergent, cleaning supplies",
        attributes: [BRAND, VOLUME, EXPIRY],
      },
      {
        name: "Confectionery",
        nameBn: "মিষ্টান্ন ও চকোলেট",
        description: "Sweets, chocolates, candies",
        attributes: [BRAND, { key: "flavour", label: "Flavour", labelBn: "ফ্লেভার", type: "text" }, EXPIRY],
      },
      {
        name: "General",
        nameBn: "সাধারণ",
        description: "Other grocery items",
        attributes: [BRAND],
      },
    ],
  },
  {
    id: "pharmacy",
    label: "ফার্মেসি / ওষুধ",
    labelEn: "Pharmacy",
    icon: "💊",
    description: "ঔষধ, ফার্স্ট এইড, স্বাস্থ্যপণ্য",
    units: ["piece", "strip", "box", "bottle", "packet", "ml"],
    categories: [
      {
        name: "Tablets & Capsules",
        nameBn: "ট্যাবলেট ও ক্যাপসুল",
        description: "All oral solid medications",
        attributes: [
          BRAND,
          { key: "strength", label: "Strength", labelBn: "শক্তি", type: "text", placeholder: "500 mg" },
          { key: "pack_size", label: "Pack size", labelBn: "প্যাক সাইজ", type: "text", placeholder: "10 x 10" },
          EXPIRY,
          { key: "prescription", label: "Prescription", labelBn: "প্রেসক্রিপশন", type: "select", options: ["Required", "Not required"] },
        ],
      },
      {
        name: "Syrups & Liquids",
        nameBn: "সিরাপ ও ড্রপস",
        description: "Cough syrups, suspensions, drops",
        attributes: [BRAND, VOLUME, EXPIRY, { key: "prescription", label: "Prescription", labelBn: "প্রেসক্রিপশন", type: "select", options: ["Required", "Not required"] }],
      },
      {
        name: "First Aid & Surgical",
        nameBn: "ফার্স্ট এইড ও ব্যান্ডেজ",
        description: "Bandages, cotton, antiseptics",
        attributes: [BRAND, { key: "size", label: "Size", labelBn: "সাইজ", type: "text" }, EXPIRY],
      },
      {
        name: "Baby Care",
        nameBn: "শিশুখাদ্য ও যত্ন",
        description: "Baby formula, diapers, lotions",
        attributes: [BRAND, EXPIRY],
      },
      {
        name: "Health Supplements",
        nameBn: "সাপ্লিমেন্ট ও ভিটামিন",
        description: "Vitamins, protein, minerals",
        attributes: [BRAND, EXPIRY],
      },
      {
        name: "Personal Hygiene",
        nameBn: "ব্যক্তিগত স্বাস্থ্য",
        description: "Handwash, sanitizer, masks",
        attributes: [BRAND, EXPIRY],
      },
    ],
  },
  {
    id: "clothing",
    label: "পোশাক ও ফ্যাশন",
    labelEn: "Clothing & Fashion",
    icon: "👕",
    description: "শার্ট, প্যান্ট, শাড়ি, বস্ত্রালয়",
    units: ["piece", "set", "dozen", "pack", "box"],
    categories: [
      {
        name: "Men's Wear",
        nameBn: "পুরুষদের পোশাক",
        description: "Shirts, t-shirts, trousers, jeans",
        attributes: [CLOTHING_SIZE, COLOR, FABRIC, { key: "fit", label: "Fit", labelBn: "ফিট", type: "select", options: ["Regular", "Slim", "Relaxed"] }],
      },
      {
        name: "Women's Wear",
        nameBn: "মহিলাদের পোশাক",
        description: "Sarees, kurtis, salwar, tops",
        attributes: [CLOTHING_SIZE, COLOR, FABRIC, { key: "fit", label: "Fit", labelBn: "ফিট", type: "select", options: ["Regular", "Slim", "Relaxed"] }],
      },
      {
        name: "Kids & Baby",
        nameBn: "বাচ্চাদের পোশাক",
        description: "Kids clothing and baby wear",
        attributes: [KIDS_SIZE, COLOR, FABRIC],
      },
      {
        name: "Traditional & Festive",
        nameBn: "ঐতিহ্যবাহী পোশাক",
        description: "Panjabi, bridal, ethnic wear",
        attributes: [CLOTHING_SIZE, COLOR, FABRIC, { key: "work", label: "Work", labelBn: "কাজ", type: "select", options: ["Plain", "Printed", "Embroidered", "Zari"] }],
      },
      {
        name: "Undergarments",
        nameBn: "অন্তর্বাস",
        description: "Innerwear and hosiery",
        attributes: [CLOTHING_SIZE, COLOR, FABRIC],
      },
      {
        name: "Accessories",
        nameBn: "পোশাকের এক্সেসরিজ",
        description: "Belts, wallets, socks, dupatta",
        attributes: [COLOR, MATERIAL, { key: "size", label: "Size", labelBn: "সাইজ", type: "text" }],
      },
    ],
  },
  {
    id: "footwear",
    label: "জুতা ও ফুটওয়্যার",
    labelEn: "Footwear",
    icon: "👟",
    description: "জুতা, স্যান্ডেল, স্লিপার, স্পোর্টস শু",
    units: ["pair", "piece", "box", "dozen"],
    categories: [
      {
        name: "Men's Footwear",
        nameBn: "পুরুষদের জুতা",
        description: "Formal and casual shoes",
        attributes: [SHOE_SIZE, COLOR, MATERIAL],
      },
      {
        name: "Women's Footwear",
        nameBn: "মহিলাদের জুতা",
        description: "Heels, flats, sandals",
        attributes: [SHOE_SIZE, COLOR, MATERIAL],
      },
      {
        name: "Kids' Footwear",
        nameBn: "বাচ্চাদের জুতা",
        description: "Kids shoes and sandals",
        attributes: [
          { key: "size", label: "Size (UK)", labelBn: "সাইজ (UK)", type: "select", options: ["UK 1", "UK 2", "UK 3", "UK 4", "UK 5", "UK 6"] },
          COLOR,
          MATERIAL,
        ],
      },
      {
        name: "Sandals & Slippers",
        nameBn: "স্যান্ডেল ও স্লিপার",
        description: "Everyday sandals and slippers",
        attributes: [SHOE_SIZE, COLOR, MATERIAL],
      },
      {
        name: "Sports Shoes",
        nameBn: "স্পোর্টস শু",
        description: "Running, training and sports footwear",
        attributes: [SHOE_SIZE, COLOR, MATERIAL, { key: "sport", label: "Sport", labelBn: "খেলা", type: "select", options: ["Running", "Walking", "Football", "Cricket", "Training"] }],
      },
      {
        name: "Footwear Accessories",
        nameBn: "জুতার এক্সেসরিজ",
        description: "Laces, polish, insoles",
        attributes: [BRAND, COLOR, MATERIAL],
      },
    ],
  },
  {
    id: "electronics",
    label: "ইলেকট্রনিক্স ও গ্যাজেট",
    labelEn: "Electronics & Gadgets",
    icon: "📱",
    description: "মোবাইল, চার্জার, এক্সেসরিজ",
    units: ["piece", "box", "set", "packet"],
    categories: [
      {
        name: "Mobile & Tablets",
        nameBn: "মোবাইল ও ট্যাবলেট",
        description: "Smartphones and tablets",
        attributes: [
          BRAND,
          { key: "model", label: "Model", labelBn: "মডেল", type: "text" },
          { key: "storage", label: "Storage", labelBn: "স্টোরেজ", type: "select", options: ["32 GB", "64 GB", "128 GB", "256 GB", "512 GB", "1 TB"] },
          COLOR,
          WARRANTY,
        ],
      },
      {
        name: "Mobile Accessories",
        nameBn: "মোবাইল এক্সেসরিজ",
        description: "Cases, screen guards, chargers",
        attributes: [BRAND, { key: "model", label: "Model", labelBn: "মডেল", type: "text" }, COLOR, WARRANTY],
      },
      {
        name: "Audio & Headphones",
        nameBn: "অডিও ও হেডফোন",
        description: "Earphones, speakers, TWS",
        attributes: [BRAND, { key: "model", label: "Model", labelBn: "মডেল", type: "text" }, COLOR, WARRANTY],
      },
      {
        name: "Cables & Adapters",
        nameBn: "কেবল ও চার্জার",
        description: "USB cables, adapters, power banks",
        attributes: [BRAND, { key: "model", label: "Model", labelBn: "মডেল", type: "text" }, { key: "length", label: "Length", labelBn: "দৈর্ঘ্য", type: "text" }, WARRANTY],
      },
      {
        name: "Computer Accessories",
        nameBn: "কম্পিউটার এক্সেসরিজ",
        description: "Mouse, keyboard, pendrive",
        attributes: [BRAND, { key: "model", label: "Model", labelBn: "মডেল", type: "text" }, WARRANTY],
      },
      {
        name: "Home Appliances",
        nameBn: "গৃহস্থালি গ্যাজেট",
        description: "Small electric items and gadgets",
        attributes: [BRAND, { key: "model", label: "Model", labelBn: "মডেল", type: "text" }, WARRANTY, { key: "power", label: "Power", labelBn: "পাওয়ার", type: "text" }],
      },
    ],
  },
  {
    id: "restaurant",
    label: "রেস্তোরাঁ ও মিষ্টির দোকান",
    labelEn: "Restaurant & Sweets",
    icon: "🍽️",
    description: "ফাস্টফুড, মিষ্টি, ক্যাফে, বেকারি",
    units: ["plate", "piece", "packet", "bottle", "liter", "ml", "kg", "box"],
    categories: [
      {
        name: "Fast Food & Snacks",
        nameBn: "ফাস্ট ফুড ও স্ন্যাক্স",
        description: "Burgers, rolls, patties, fries",
        attributes: [
          { key: "portion", label: "Portion", labelBn: "পরিমাণ", type: "select", options: ["Regular", "Large", "Combo"] },
          { key: "diet", label: "Diet", labelBn: "ধরন", type: "select", options: ["Veg", "Non-veg", "Egg"] },
          { key: "spice", label: "Spice level", labelBn: "ঝাল", type: "select", options: ["Mild", "Medium", "Spicy"] },
        ],
      },
      {
        name: "Main Course",
        nameBn: "প্রধান খাবার",
        description: "Rice, biryani, curry, roti",
        attributes: [
          { key: "portion", label: "Portion", labelBn: "পরিমাণ", type: "select", options: ["Half", "Full", "Family pack"] },
          { key: "diet", label: "Diet", labelBn: "ধরন", type: "select", options: ["Veg", "Non-veg", "Egg"] },
          { key: "spice", label: "Spice level", labelBn: "ঝাল", type: "select", options: ["Mild", "Medium", "Spicy"] },
        ],
      },
      {
        name: "Beverages & Drinks",
        nameBn: "পানীয় ও জুস",
        description: "Cold drinks, tea, coffee, lassi",
        attributes: [
          { key: "size", label: "Size", labelBn: "সাইজ", type: "select", options: ["Small", "Medium", "Large"] },
          { key: "sugar", label: "Sugar", labelBn: "চিনি", type: "select", options: ["Normal", "Less", "No sugar"] },
        ],
      },
      {
        name: "Sweets & Desserts",
        nameBn: "মিষ্টি ও ডেজার্ট",
        description: "Sweets, ice cream, pastries",
        attributes: [
          { key: "weight", label: "Weight / portion", labelBn: "ওজন / পরিমাণ", type: "text" },
          { key: "flavour", label: "Flavour", labelBn: "ফ্লেভার", type: "text" },
        ],
      },
      {
        name: "Bakery",
        nameBn: "বেকারি আইটেম",
        description: "Cakes, breads, biscuits",
        attributes: [
          { key: "weight", label: "Weight", labelBn: "ওজন", type: "text" },
          { key: "flavour", label: "Flavour", labelBn: "ফ্লেভার", type: "text" },
          { key: "egg", label: "Egg", labelBn: "ডিম", type: "select", options: ["With egg", "Eggless"] },
        ],
      },
    ],
  },
  {
    id: "bakery",
    label: "বেকারি ও কেক শপ",
    labelEn: "Bakery & Cake Shop",
    icon: "🎂",
    description: "কেক, পাউরুটি, বিস্কুট, পেস্ট্রি",
    units: ["piece", "kg", "gram", "box", "packet", "dozen"],
    categories: [
      {
        name: "Cakes",
        nameBn: "কেক",
        description: "Birthday and celebration cakes",
        attributes: [
          { key: "weight", label: "Weight", labelBn: "ওজন", type: "select", options: ["500 g", "1 kg", "1.5 kg", "2 kg"] },
          { key: "flavour", label: "Flavour", labelBn: "ফ্লেভার", type: "text" },
          { key: "egg", label: "Egg", labelBn: "ডিম", type: "select", options: ["With egg", "Eggless"] },
        ],
      },
      {
        name: "Bread & Buns",
        nameBn: "পাউরুটি ও বান",
        description: "Bread, buns, pav",
        attributes: [BRAND, { key: "weight", label: "Weight", labelBn: "ওজন", type: "text" }, EXPIRY],
      },
      {
        name: "Biscuits & Cookies",
        nameBn: "বিস্কুট ও কুকিজ",
        description: "Biscuits and cookies",
        attributes: [BRAND, { key: "weight", label: "Weight", labelBn: "ওজন", type: "text" }, EXPIRY],
      },
      {
        name: "Pastries & Desserts",
        nameBn: "পেস্ট্রি ও ডেজার্ট",
        description: "Pastries, cupcakes, desserts",
        attributes: [
          { key: "portion", label: "Portion", labelBn: "পরিমাণ", type: "select", options: ["Single", "Box of 4", "Box of 6"] },
          { key: "flavour", label: "Flavour", labelBn: "ফ্লেভার", type: "text" },
        ],
      },
      {
        name: "Beverages",
        nameBn: "পানীয়",
        description: "Tea, coffee, cold drinks",
        attributes: [
          { key: "size", label: "Size", labelBn: "সাইজ", type: "select", options: ["Small", "Medium", "Large"] },
          { key: "sugar", label: "Sugar", labelBn: "চিনি", type: "select", options: ["Normal", "Less", "No sugar"] },
        ],
      },
    ],
  },
  {
    id: "cosmetics",
    label: "প্রসাধন ও পার্লার",
    labelEn: "Cosmetics & Beauty",
    icon: "💄",
    description: "মেকআপ, স্কিনকেয়ার, পারফিউম",
    units: ["piece", "ml", "gram", "box", "packet"],
    categories: [
      {
        name: "Makeup",
        nameBn: "মেকআপ",
        description: "Lipstick, foundation, kajal",
        attributes: [BRAND, { key: "shade", label: "Shade", labelBn: "শেড", type: "text" }, EXPIRY],
      },
      {
        name: "Skincare",
        nameBn: "স্কিনকেয়ার",
        description: "Cream, serum, face wash",
        attributes: [
          BRAND,
          { key: "skin_type", label: "Skin type", labelBn: "ত্বকের ধরন", type: "select", options: ["Oily", "Dry", "Normal", "Sensitive", "Combination"] },
          EXPIRY,
        ],
      },
      {
        name: "Hair Care",
        nameBn: "হেয়ার কেয়ার",
        description: "Shampoo, oil, conditioner",
        attributes: [
          BRAND,
          { key: "hair_type", label: "Hair type", labelBn: "চুলের ধরন", type: "select", options: ["All", "Oily", "Dry", "Curly", "Coloured"] },
          VOLUME,
          EXPIRY,
        ],
      },
      {
        name: "Fragrances",
        nameBn: "পারফিউম",
        description: "Perfume, deodorant, body spray",
        attributes: [BRAND, VOLUME, EXPIRY],
      },
      {
        name: "Personal Hygiene",
        nameBn: "ব্যক্তিগত যত্ন",
        description: "Soap, sanitizer, hygiene products",
        attributes: [BRAND, EXPIRY],
      },
      {
        name: "Beauty Accessories",
        nameBn: "বিউটি এক্সেসরিজ",
        description: "Brushes, sponges, hair clips",
        attributes: [BRAND, COLOR, MATERIAL],
      },
    ],
  },
  {
    id: "hardware",
    label: "হার্ডওয়্যার ও নির্মাণসামগ্রী",
    labelEn: "Hardware & Building",
    icon: "🔧",
    description: "রং, পাইপ, টুলস, বৈদ্যুতিক সামগ্রী",
    units: ["piece", "kg", "gram", "meter", "liter", "box", "packet", "set"],
    categories: [
      {
        name: "Building Materials",
        nameBn: "নির্মাণসামগ্রী",
        description: "Cement, rods, bricks, sand",
        attributes: [BRAND, { key: "size", label: "Size / dimension", labelBn: "সাইজ / মাপ", type: "text" }, { key: "grade", label: "Grade", labelBn: "গ্রেড", type: "text" }],
      },
      {
        name: "Tools & Equipment",
        nameBn: "টুলস ও সরঞ্জাম",
        description: "Hand tools and power tools",
        attributes: [BRAND, { key: "model", label: "Model", labelBn: "মডেল", type: "text" }, { key: "power", label: "Power", labelBn: "পাওয়ার", type: "text" }, WARRANTY],
      },
      {
        name: "Electrical",
        nameBn: "বৈদ্যুতিক সামগ্রী",
        description: "Switches, wires, bulbs",
        attributes: [BRAND, { key: "voltage", label: "Voltage / rating", labelBn: "ভোল্টেজ", type: "text" }, WARRANTY],
      },
      {
        name: "Paint & Finish",
        nameBn: "রং ও ফিনিশ",
        description: "Paints, primer, varnish",
        attributes: [BRAND, { key: "shade", label: "Shade", labelBn: "শেড", type: "text" }, VOLUME],
      },
      {
        name: "Plumbing",
        nameBn: "প্লাম্বিং",
        description: "Pipes, taps, fittings",
        attributes: [BRAND, { key: "size", label: "Size", labelBn: "সাইজ", type: "text" }, MATERIAL],
      },
      {
        name: "Fasteners",
        nameBn: "স্ক্রু ও ফাস্টেনার",
        description: "Screws, nuts, bolts",
        attributes: [{ key: "size", label: "Size", labelBn: "সাইজ", type: "text" }, MATERIAL, { key: "grade", label: "Grade", labelBn: "গ্রেড", type: "text" }],
      },
    ],
  },
  {
    id: "stationery",
    label: "স্টেশনারি ও বইয়ের দোকান",
    labelEn: "Stationery & Books",
    icon: "📚",
    description: "খাতা, কলম, স্কুল ব্যাগ, খেলনা",
    units: ["piece", "packet", "box", "dozen", "set"],
    categories: [
      {
        name: "Notebooks & Registers",
        nameBn: "খাতা ও রেজিস্টার",
        description: "Notebooks, registers, diaries",
        attributes: [BRAND, { key: "pages", label: "Pages", labelBn: "পৃষ্ঠা", type: "number" }, { key: "size", label: "Size", labelBn: "সাইজ", type: "select", options: ["A4", "A5", "B5", "Long", "Small"] }],
      },
      {
        name: "Pens & Pencils",
        nameBn: "কলম ও পেন্সিল",
        description: "Pens, pencils, markers",
        attributes: [BRAND, COLOR, { key: "tip", label: "Tip size", labelBn: "টিপ সাইজ", type: "text" }],
      },
      {
        name: "Office Supplies",
        nameBn: "অফিস সামগ্রী",
        description: "Files, staplers, paper",
        attributes: [BRAND, { key: "size", label: "Size", labelBn: "সাইজ", type: "text" }, COLOR],
      },
      {
        name: "Art & Craft",
        nameBn: "আর্ট ও ক্রাফট",
        description: "Colours, brushes, craft paper",
        attributes: [BRAND, COLOR, { key: "size", label: "Size", labelBn: "সাইজ", type: "text" }],
      },
      {
        name: "School Bags",
        nameBn: "স্কুল ব্যাগ",
        description: "School bags and lunch boxes",
        attributes: [BRAND, COLOR, { key: "size", label: "Size", labelBn: "সাইজ", type: "select", options: ["Small", "Medium", "Large"] }],
      },
      {
        name: "Gifts & Toys",
        nameBn: "উপহার ও খেলনা",
        description: "Gifts, toys, decorative items",
        attributes: [BRAND, COLOR, { key: "age", label: "Age group", labelBn: "বয়স", type: "select", options: ["0-2Y", "3-5Y", "6-8Y", "9-12Y", "Teen", "Adult"] }],
      },
    ],
  },
  {
    id: "general",
    label: "জেনারেল স্টোর / অন্যান্য",
    labelEn: "General Store",
    icon: "🏪",
    description: "স্টেশনারি, প্রসাধন, দৈনন্দিন পণ্য",
    units: ["piece", "kg", "gram", "liter", "ml", "packet", "bottle", "dozen", "box", "set", "pair", "plate", "strip", "meter"],
    categories: [
      {
        name: "General Retail",
        nameBn: "দৈনন্দিন সাধারণ পণ্য",
        description: "Everyday retail products",
        attributes: [BRAND, COLOR, { key: "size", label: "Size", labelBn: "সাইজ", type: "text" }],
      },
      {
        name: "Stationery",
        nameBn: "খাতা-কলম ও স্টেশনারি",
        description: "Notebooks, pens, office items",
        attributes: [BRAND, COLOR],
      },
      {
        name: "Cosmetics",
        nameBn: "প্রসাধন সামগ্রী",
        description: "Creams, lotions, makeup",
        attributes: [BRAND, EXPIRY],
      },
      {
        name: "Gifts & Toys",
        nameBn: "উপহার ও খেলনা",
        description: "Gifts, toys, decorative items",
        attributes: [BRAND, COLOR, { key: "size", label: "Size", labelBn: "সাইজ", type: "text" }],
      },
      {
        name: "Others",
        nameBn: "অন্যান্য আইটেম",
        description: "Miscellaneous products",
        attributes: [],
      },
    ],
  },
];

const PROFILE_BY_ID = new Map<string, StoreTypeProfile>(
  STORE_TYPES.map((profile) => [profile.id, profile]),
);

export function isStoreTypeId(value: unknown): value is StoreTypeId {
  return typeof value === "string" && PROFILE_BY_ID.has(value);
}

/** Never throws: unknown / missing type falls back to the general profile. */
export function getStoreTypeProfile(id?: string | null): StoreTypeProfile {
  return (id && PROFILE_BY_ID.get(id)) || PROFILE_BY_ID.get("general")!;
}

/**
 * Legacy tenants only have `business_settings.business_type` (or nothing at
 * all). Their seeded category names are a reliable hint for the shop type.
 */
export function inferStoreTypeFromCategories(names: string[]): StoreTypeId {
  if (names.length === 0) return "general";
  const wanted = new Set(names);
  let best: { id: StoreTypeId; score: number } = { id: "general", score: 0 };
  for (const profile of STORE_TYPES) {
    let score = 0;
    for (const category of profile.categories) {
      if (wanted.has(category.name)) score += 1;
    }
    if (score > best.score) best = { id: profile.id, score };
  }
  return best.score > 0 ? best.id : "general";
}

/** Parses whatever was stored in `Category.attributes` into a safe shape. */
export function normalizeAttributeDefinitions(value: unknown): AttributeDefinition[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const result: AttributeDefinition[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const raw = item as Record<string, unknown>;
    const key = typeof raw.key === "string" ? raw.key.trim() : "";
    const label = typeof raw.label === "string" ? raw.label.trim() : "";
    const type = raw.type;
    if (!key || !label) continue;
    if (!/^[a-zA-Z0-9_]+$/.test(key)) continue;
    if (seen.has(key)) continue;
    if (type !== "text" && type !== "number" && type !== "select" && type !== "date") continue;
    const options = Array.isArray(raw.options)
      ? raw.options.filter((option): option is string => typeof option === "string" && option.trim().length > 0).map((o) => o.trim())
      : undefined;
    seen.add(key);
    result.push({
      key,
      label,
      labelBn: typeof raw.labelBn === "string" && raw.labelBn.trim() ? raw.labelBn.trim() : label,
      type,
      options: type === "select" ? options?.slice(0, 50) : undefined,
      required: raw.required === true,
      placeholder: typeof raw.placeholder === "string" && raw.placeholder.trim() ? raw.placeholder.trim() : undefined,
    });
  }
  return result.slice(0, 30);
}
