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

export const ARCHITECTURAL_CATEGORIES: CategoryNode[] = [
  {
    id: "cat-doors",
    name: "Doors",
    slug: "doors",
    department: "architectural",
    image: "/assets/products/door.jpg",
    subcategories: [
      { id: "sub-sliding-doors", name: "Sliding Doors", slug: "sliding-doors", parentCategoryId: "cat-doors" },
      { id: "sub-bifold-doors", name: "Bi-Fold Doors", slug: "bifold-doors", parentCategoryId: "cat-doors" },
      { id: "sub-pivot-doors", name: "Pivot Doors", slug: "pivot-doors", parentCategoryId: "cat-doors" },
    ],
  },
  {
    id: "cat-windows",
    name: "Windows",
    slug: "windows",
    department: "architectural",
    image: "/assets/products/window.jpg",
    subcategories: [
      { id: "sub-casement-windows", name: "Casement Windows", slug: "casement-windows", parentCategoryId: "cat-windows" },
      { id: "sub-awning-windows", name: "Awning Windows", slug: "awning-windows", parentCategoryId: "cat-windows" },
      { id: "sub-fixed-windows", name: "Fixed Windows", slug: "fixed-windows", parentCategoryId: "cat-windows" },
    ],
  },
  {
    id: "cat-partitions",
    name: "Partitions",
    slug: "partitions",
    department: "architectural",
    image: "/assets/products/partition.jpg",
    subcategories: [
      { id: "sub-office-interior", name: "Office Interior", slug: "office-interior", parentCategoryId: "cat-partitions" },
      { id: "sub-frameless-glass", name: "Frameless Glass", slug: "frameless-glass", parentCategoryId: "cat-partitions" },
    ],
  },
  {
    id: "cat-shopfront",
    name: "Shop Front",
    slug: "shop-front",
    department: "architectural",
    image: "/assets/products/shopfront.jpg",
    subcategories: [
      { id: "sub-commercial-glazing", name: "Commercial Glazing", slug: "commercial-glazing", parentCategoryId: "cat-shopfront" },
      { id: "sub-box-frames", name: "Box Frames", slug: "box-frames", parentCategoryId: "cat-shopfront" },
    ],
  },
  {
    id: "cat-louvers",
    name: "Louvers & Sunshades",
    slug: "louvers",
    department: "architectural",
    image: "/assets/products/louvers.jpg",
    subcategories: [
      { id: "sub-louvers", name: "Aerofoil Louvers", slug: "aerofoil-louvers", parentCategoryId: "cat-louvers" },
      { id: "sub-facade-blades", name: "Facade Blades", slug: "facade-blades", parentCategoryId: "cat-louvers" },
    ],
  },
  {
    id: "cat-bathrooms",
    name: "Bathroom Enclosures",
    slug: "bathrooms",
    department: "architectural",
    image: "/assets/products/bathroom.jpg",
    subcategories: [
      { id: "sub-shower-cubicles", name: "Shower Cubicles", slug: "shower-cubicles", parentCategoryId: "cat-bathrooms" },
      { id: "sub-glass-screens", name: "Glass Screens", slug: "glass-screens", parentCategoryId: "cat-bathrooms" },
    ],
  },
  {
    id: "cat-roof-skylights",
    name: "Roof & Skylights",
    slug: "roof-skylights",
    department: "architectural",
    image: "/assets/products/roof-skylight.jpg",
    subcategories: [
      { id: "sub-skylights", name: "Skylight Roofs", slug: "skylights", parentCategoryId: "cat-roof-skylights" },
      { id: "sub-canopies", name: "Canopies & Pergolas", slug: "canopies", parentCategoryId: "cat-roof-skylights" },
    ],
  },
  {
    id: "cat-wardrobe-pantry",
    name: "Wardrobe & Pantry",
    slug: "wardrobe-pantry",
    department: "architectural",
    image: "/assets/products/wardrobe-pantry.jpg",
    subcategories: [
      { id: "sub-pantry-cupboard", name: "Pantry Cupboard", slug: "pantry-cupboard", parentCategoryId: "cat-wardrobe-pantry" },
      { id: "sub-wardrobe", name: "Fluted Wardrobe", slug: "wardrobe", parentCategoryId: "cat-wardrobe-pantry" },
    ],
  },
];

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
  {
    id: "cat-tables",
    name: "Tables",
    slug: "table",
    department: "furniture",
    image: "/assets/furnish/furnish_pedestal_table_1796498689119.jpg",
    subcategories: [
      { id: "sub-dining-tables", name: "Dining Tables", slug: "dining-tables", parentCategoryId: "cat-tables" },
      { id: "sub-pedestal-tables", name: "Pedestal Tables", slug: "pedestal-tables", parentCategoryId: "cat-tables" },
    ],
  },
  {
    id: "cat-lighting",
    name: "Lighting",
    slug: "lamp",
    department: "furniture",
    image: "/assets/furnish/furnish_pendant_lamp_1796498689956.jpg",
    subcategories: [
      { id: "sub-pendant-lamps", name: "Pendant Lamps", slug: "pendant-lamps", parentCategoryId: "cat-lighting" },
      { id: "sub-floor-lamps", name: "Floor Lamps", slug: "floor-lamps", parentCategoryId: "cat-lighting" },
    ],
  },
];

export const ALL_TAXONOMY_CATEGORIES: CategoryNode[] = [
  ...ARCHITECTURAL_CATEGORIES,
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
    : ["/assets/products/door.jpg"];
  const catName = d.Categories?.[0] || "Doors";
  const subCatName = d.Categories?.[1] || d.Categories?.[0] || "Architectural";
  
  // Find matching taxonomy category
  const matchedCat = ARCHITECTURAL_CATEGORIES.find(
    (c) =>
      c.name.toLowerCase() === catName.toLowerCase() ||
      c.slug.toLowerCase() === catName.toLowerCase() ||
      catName.toLowerCase().includes(c.name.toLowerCase()) ||
      c.name.toLowerCase().includes(catName.toLowerCase())
  ) || ARCHITECTURAL_CATEGORIES[0];

  const colors = (d.Design_Colors || ["#1F2937", "#9CA3AF"]).map((hex, i) => ({
    name: ["Charcoal", "Alloy Silver", "Bronze", "Navy Blue", "Pure White"][i] || `Color ${i + 1}`,
    hex,
    previewImage: images[i % images.length],
  }));

  const price = Number(d.price) || 280000;

  return {
    id: `arch-${d.DesignID}`,
    numericId: typeof d.DesignID === "number" ? d.DesignID : Number(d.DesignID) || 0,
    name: d.Design_Name,
    category: matchedCat.name,
    categorySlug: matchedCat.slug,
    subCategory: subCatName,
    department: "architectural",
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
    table: { name: "Tables", slug: "table", sub: "Dining Tables" },
    lamp: { name: "Lighting", slug: "lamp", sub: "Pendant Lamps" },
    outdoor: { name: "Chairs", slug: "chair", sub: "Outdoor Chairs" },
    floor: { name: "Lighting", slug: "lamp", sub: "Floor Lamps" },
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
  designs: DesignItem[],
  furniture: FurnitureProduct[]
): UnifiedItem[] {
  const unifiedDesigns = designs.map(mapDesignToUnifiedItem);
  const unifiedFurniture = furniture.map(mapFurnitureToUnifiedItem);
  return [...unifiedDesigns, ...unifiedFurniture];
}
