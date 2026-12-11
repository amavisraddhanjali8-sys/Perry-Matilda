import type { DesignItem } from "../../../shared/productCatalogHelpers";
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
  rawDesign?: DesignItem;
  rawFurniture?: FurnitureProduct;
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
