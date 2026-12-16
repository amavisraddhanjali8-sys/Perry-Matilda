import type {
  CategoryMatchableProduct,
  DesignItem,
} from "../../../shared/productCatalogHelpers";
import {
  listAllUnifiedProducts,
  loadDeletedUnifiedProductIds,
} from "../../../shared/unifiedProductTypes";
import type { FurnitureProduct } from "./furnitureCatalog";

export interface SubCategoryNode {
  id: string;
  name: string;
  slug: string;
  parentCategoryId: string;
}

export interface CategoryNode {
  id: string;
  name: string;
  slug: string;
  department: "architectural" | "furniture";
  image: string;
  subcategories: SubCategoryNode[];
}

export const ARCHITECTURAL_CATEGORIES: CategoryNode[] = [];

export const FURNITURE_CATEGORIES: CategoryNode[] = [
  {
    id: "cat-chairs",
    name: "Chairs",
    slug: "chair",
    department: "furniture",
    image: "/assets/furnish/furnish_irul_chair_1796498690100.jpg",
    subcategories: [
      { id: "sub-swivel-chairs", name: "Swivel Chairs", slug: "swivel-chairs", parentCategoryId: "cat-chairs" },
      { id: "sub-lounge-chairs", name: "Lounge Chairs", slug: "lounge-chairs", parentCategoryId: "cat-chairs" },
      { id: "sub-outdoor-chairs", name: "Outdoor Chairs", slug: "outdoor-chairs", parentCategoryId: "cat-chairs" },
    ],
  },
  {
    id: "cat-sofas",
    name: "Sofas",
    slug: "sofa",
    department: "furniture",
    image: "/assets/furnish/hero_furnish_teal_sofa_1796498688500.jpg",
    subcategories: [
      { id: "sub-fabric-sofas", name: "Fabric Sofas", slug: "fabric-sofas", parentCategoryId: "cat-sofas" },
      { id: "sub-curved-sofas", name: "Curved Sofas", slug: "curved-sofas", parentCategoryId: "cat-sofas" },
      { id: "sub-sectionals", name: "Sectional Sofas", slug: "sectionals", parentCategoryId: "cat-sofas" },
    ],
  },
];

export const ALL_TAXONOMY_CATEGORIES: CategoryNode[] = [
  ...FURNITURE_CATEGORIES,
];

export interface UnifiedItem {
  id: string;
  numericId?: number;
  name: string;
  category: string;
  categorySlug: string;
  subCategory: string;
  department: "architectural" | "furniture";
  price: number;
  originalPrice?: number;
  image: string;
  images: string[];
  colors: { name: string; hex: string; previewImage?: string }[];
  rating: number;
  reviewsCount?: number;
  isBestSeller?: boolean;
  isOnSale?: boolean;
  has3dModel?: boolean;
  hasVideo?: boolean;
  room?: string;
  brand?: string;
  rawDesign?: DesignItem;
  rawFurniture?: FurnitureProduct;
}

export function normalizeDesignerStudio(designer?: string): string {
  return String(designer || "")
    .trim()
    .replace(/^by\s+/i, "")
    .trim();
}

export function resolveUnifiedItemBrand(
  item: Pick<UnifiedItem, "brand" | "department">,
  overrideBrand?: string
): string {
  const candidate = (overrideBrand || item.brand || "").trim();
  if (candidate) return candidate;
  return item.department === "architectural"
    ? "Innovista Fabriconix"
    : "Perry Matilda Atelier";
}

export function mapDesignToUnifiedItem(d: DesignItem): UnifiedItem {
  const images = (Array.isArray(d.Design_Image) && d.Design_Image.length > 0)
    ? d.Design_Image
    : ["/assets/furnish/furnish_irul_chair_1796498690100.jpg"];
  const catName = d.Categories?.[0] || "Chairs";
  const subCatName = d.Categories?.[1] || d.Categories?.[0] || "Seating";

  const matchedCat = FURNITURE_CATEGORIES.find(
    (c) =>
      c.name.toLowerCase() === catName.toLowerCase() ||
      c.slug.toLowerCase() === catName.toLowerCase() ||
      catName.toLowerCase().includes(c.slug.toLowerCase())
  ) || FURNITURE_CATEGORIES[0];

  const colors = (d.Design_Colors || ["#1F2937", "#9CA3AF"]).map((hex, i) => ({
    name: ["Charcoal", "Alloy Silver", "Bronze", "Navy Blue", "Pure White"][i] || `Color ${i + 1}`,
    hex,
    previewImage: images[i % images.length],
  }));

  const price = Number(d.price) || 120;

  return {
    id: `arch-${d.DesignID}`,
    numericId: typeof d.DesignID === "number" ? d.DesignID : Number(d.DesignID) || 0,
    name: d.Design_Name,
    category: matchedCat.name,
    categorySlug: matchedCat.slug,
    subCategory: subCatName,
    department: "furniture",
    price,
    originalPrice: Math.round(price * 1.15),
    image: images[0],
    images,
    colors,
    rating: 4.8,
    reviewsCount: 38,
    isBestSeller: true,
    isOnSale: true,
    has3dModel: false,
    hasVideo: false,
    rawDesign: d,
  };
}

export function mapFurnitureToUnifiedItem(f: FurnitureProduct): UnifiedItem {
  const catMap: Record<string, { name: string; slug: string; sub: string }> = {
    chair: { name: "Chairs", slug: "chair", sub: "Lounge Chairs" },
    sofa: { name: "Sofas", slug: "sofa", sub: "Living Room Sofas" },
    outdoor: { name: "Chairs", slug: "chair", sub: "Outdoor Chairs" },
  };

  const info = catMap[f.category] || { name: "Chairs", slug: "chair", sub: "Seating" };
  const images = [f.image, ...(f.angles?.map((a) => a.image) || [])];

  return {
    id: `furn-${f.id}`,
    name: f.name,
    category: info.name,
    categorySlug: info.slug,
    subCategory: info.sub,
    department: "furniture",
    price: f.price,
    originalPrice: f.originalPrice,
    image: f.image,
    images,
    colors: f.colors?.map((c) => ({
      name: c.name,
      hex: c.hex,
      previewImage: c.previewImage,
    })) || [{ name: "Default", hex: "#0e4b5d", previewImage: f.image }],
    rating: f.rating || 4.7,
    reviewsCount: f.reviewsCount || 42,
    isBestSeller: Boolean(f.isBestSeller),
    isOnSale: Boolean(f.originalPrice && f.originalPrice > f.price),
    has3dModel: Boolean(f.model3dUrl),
    hasVideo: Boolean(f.videoUrl),
    room: f.room,
    rawFurniture: f,
  };
}

export function getAllUnifiedItems(
  _designs: DesignItem[],
  furniture: FurnitureProduct[]
): UnifiedItem[] {
  return furniture
    .filter((f) => {
      const cat = (f.category || "").toLowerCase();
      return cat === "chair" || cat === "sofa";
    })
    .map(mapFurnitureToUnifiedItem);
}

/**
 * Builds the canonical live list of storefront products (furniture catalog + overrides +
 * admin-created unified products + live design items), excluding deleted entries.
 */
export function buildLiveUnifiedItems(
  furniture: FurnitureProduct[],
  designs: DesignItem[] = []
): UnifiedItem[] {
  const deletedSet = new Set(loadDeletedUnifiedProductIds().map((d) => d.toLowerCase()));
  const unifiedRecords = listAllUnifiedProducts(furniture, designs);
  const unifiedById = new Map(unifiedRecords.map((u) => [u.id.toLowerCase(), u]));

  const baseItems: UnifiedItem[] = furniture
    .filter((f) => {
      const idLower = String(f.id || "").toLowerCase();
      return !deletedSet.has(idLower) && !deletedSet.has(`furn-${idLower}`);
    })
    .map((f) => {
      const mapped = mapFurnitureToUnifiedItem(f);
      const override = unifiedById.get(f.id.toLowerCase());
      if (!override) {
        return { ...mapped, brand: "Perry Matilda Atelier" };
      }
      const catSlug = (override.category || mapped.categorySlug)
        .toLowerCase()
        .replace(/&/g, " and ")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
      return {
        ...mapped,
        name: override.title || mapped.name,
        category: override.category || mapped.category,
        categorySlug: catSlug === "chairs" ? "chair" : catSlug === "sofas" ? "sofa" : catSlug || mapped.categorySlug,
        subCategory: override.collection || mapped.subCategory,
        price: typeof override.price === "number" ? override.price : mapped.price,
        originalPrice: override.comparePrice ?? mapped.originalPrice,
        image: override.coverImage || mapped.image,
        brand: override.brand?.trim() || "Perry Matilda Atelier",
      };
    });

  const existingIds = new Set(
    baseItems.map((item) =>
      String(item.rawFurniture?.id || item.id.replace(/^(furn-|arch-)/, "")).toLowerCase()
    )
  );

  const extraUnified: UnifiedItem[] = unifiedRecords
    .filter((u) => !existingIds.has(u.id.toLowerCase()) && !deletedSet.has(u.id.toLowerCase()))
    .map((u) => {
      const catSlug = (u.category || "furniture")
        .toLowerCase()
        .replace(/&/g, " and ")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
      return {
        id: u.id,
        name: u.title,
        category: u.category,
        categorySlug: catSlug === "chairs" ? "chair" : catSlug === "sofas" ? "sofa" : catSlug || "furniture",
        subCategory: u.collection || u.category,
        department: "furniture" as const,
        price: u.price,
        originalPrice: u.comparePrice,
        image: u.coverImage,
        images: [u.coverImage, ...(u.mediaGallery?.map((m) => m.url) || [])],
        colors: (u.variants || []).map((v) => ({
          name: v.colorName || v.name,
          hex: v.colorHex || "#0e4b5d",
          previewImage: v.image || u.coverImage,
        })),
        rating: u.rating || 4.8,
        reviewsCount: u.reviewsCount || 12,
        isBestSeller: Boolean(u.isBestSeller),
        isOnSale: Boolean(u.comparePrice && u.comparePrice > u.price),
        has3dModel: Boolean(u.model3dUrl),
        hasVideo: Boolean(u.videoUrl || (u.videos && u.videos.length > 0)),
        room: u.room?.toLowerCase(),
        brand: u.brand?.trim() || "Perry Matilda Atelier",
      };
    });

  const all = [...baseItems, ...extraUnified];
  for (const item of extraUnified) {
    existingIds.add(item.id.toLowerCase());
  }

  for (const d of designs) {
    const rawId = String(d.DesignID ?? "").trim();
    if (!rawId) continue;
    if (deletedSet.has(rawId.toLowerCase()) || deletedSet.has(`arch-${rawId.toLowerCase()}`)) continue;
    if (existingIds.has(rawId.toLowerCase()) || existingIds.has(`arch-${rawId.toLowerCase()}`)) continue;
    const mapped = mapDesignToUnifiedItem(d);
    if (d.Categories?.[0]) {
      const rawCat = d.Categories[0].trim();
      const catSlug = rawCat
        .toLowerCase()
        .replace(/&/g, " and ")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
      mapped.category = rawCat;
      mapped.categorySlug = catSlug === "chairs" ? "chair" : catSlug === "sofas" ? "sofa" : catSlug;
    }
    const designOverride = unifiedById.get(rawId.toLowerCase());
    mapped.brand = designOverride?.brand?.trim() || "Innovista Fabriconix";
    all.push(mapped);
  }

  return all;
}

export function getUnifiedCanonicalId(item: UnifiedItem): string {
  return String(
    item.rawFurniture?.id ||
      item.rawDesign?.DesignID ||
      item.id.replace(/^(furn-|arch-)/, "")
  ).trim();
}

export function toCategoryMatchable(item: UnifiedItem): CategoryMatchableProduct {
  return {
    id: getUnifiedCanonicalId(item),
    name: item.name,
    category: item.category,
    categorySlug: item.categorySlug,
    subCategory: item.subCategory,
    room: item.room || item.rawFurniture?.room,
    description: item.rawFurniture?.description || item.rawDesign?.Design_Description,
    tag: item.rawFurniture?.tag,
    categories: item.rawDesign?.Categories,
    rawCategory: item.rawFurniture?.category,
  };
}
