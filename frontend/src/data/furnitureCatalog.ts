import type {
  ProductBundleOffer,
  ProductPageDesignConfig,
  ColorVariantMedia,
} from "../../../shared/productDesignAndBundleHelpers";

export type ColorVariant = ColorVariantMedia;

export interface FurnitureProduct {
  id: string;
  name: string;
  designer: string;
  category: "all" | "chair" | "table" | "lamp" | "floor" | "sofa" | "outdoor";
  room: "dining" | "drawing" | "bedroom" | "kitchen" | "outdoor";
  price: number;
  originalPrice?: number;
  rating: number;
  reviewsCount: number;
  description: string;
  deliveryDays: number;
  image: string;
  isBestSeller?: boolean;
  isSuperSale?: boolean;
  colors: ColorVariant[];
  angles: { label: string; image: string; rotationDeg: number }[];
  tag?: string;
  videoUrl?: string;
  model3dUrl?: string;
  bundleOffer?: ProductBundleOffer;
  designConfig?: ProductPageDesignConfig;
}

import type { ProductCustomizationPayload } from "../../../shared/commercePlatformHelpers";

export interface CartItem {
  product: FurnitureProduct;
  quantity: number;
  selectedColor: string;
  customization?: ProductCustomizationPayload;
}


export const FURNITURE_CATALOG: FurnitureProduct[] = [
  {
    id: "irul-chair",
    name: "Irul Chair",
    designer: "by Seto",
    category: "chair",
    room: "drawing",
    price: 102.0,
    originalPrice: 145.0,
    rating: 4.7,
    reviewsCount: 128,
    description:
      "Crafted with a perfect construction by Seto Febriant and has a balancing ergonomic for human body curve, top quality leather on the back rest with brushed steel swivel base.",
    deliveryDays: 2,
    image: "/assets/furnish/furnish_irul_chair_1796498690100.jpg",
    isBestSeller: true,
    tag: "Design Award 2026",
    bundleOffer: {
      id: "bundle-irul-suite",
      title: "Irul Executive Lounge Suite",
      includedItems: ["Irul Leather Swivel Chair", "Matching Terracotta Ottoman", "Artisan Care Kit"],
      originalBundlePrice: 195.0,
      bundlePrice: 139.0,
      conditionDescription: "Includes matching handcrafted Ottoman at 30% bundle savings when ordered together.",
      badgeText: "Suite Bundle · Save 30%",
      enabled: true,
    },
    videoUrl: "/assets/homeslider/showcase-architectural.mp4",
    colors: [
      {
        name: "Terracotta Cognac",
        hex: "#c85a32",
        previewImage: "/assets/furnish/furnish_irul_chair_1796498690100.jpg",
      },
      {
        name: "Matte Charcoal",
        hex: "#22252a",
        previewImage: "/assets/furnish/furnish_interior_vignette_1796498690440.jpg",
      },
      {
        name: "Deep Petrol Blue",
        hex: "#164e63",
        previewImage: "/assets/furnish/furnish_cyan_lounge_chair_1796498689396.jpg",
      },
    ],
    angles: [
      { label: "Front View", image: "/assets/furnish/furnish_irul_chair_1796498690100.jpg", rotationDeg: 0 },
      { label: "45° Angle", image: "/assets/furnish/furnish_irul_chair_1796498690100.jpg", rotationDeg: 45 },
      { label: "Side Profile", image: "/assets/furnish/furnish_irul_chair_1796498690100.jpg", rotationDeg: 90 },
    ],
  },
  {
    id: "malik-chair",
    name: "Malik Chair",
    designer: "by Karjo",
    category: "chair",
    room: "drawing",
    price: 221.0,
    originalPrice: 280.0,
    rating: 4.9,
    reviewsCount: 94,
    description:
      "Extra comfy lounge chair with sculptural curved palm rest, high-density rebound foam, and textured wool bouclé upholstery.",
    deliveryDays: 3,
    image: "/assets/furnish/furnish_cyan_lounge_chair_1796498689396.jpg",
    isBestSeller: true,
    tag: "Top Rated",
    videoUrl: "/assets/homeslider/showcase-architectural.mp4",
    bundleOffer: {
      id: "bundle-malik-pair",
      title: "Malik Reading Nook Duo",
      includedItems: ["Malik Bouclé Armchair", "Pure Merino Wool Throw", "Cylindrical Cushion"],
      originalBundlePrice: 350.0,
      bundlePrice: 269.0,
      conditionDescription: "Includes architectural Merino throw and tailored lumbar pillow.",
      badgeText: "Nook Bundle · Save 23%",
      enabled: true,
    },
    colors: [
      {
        name: "Cerulean Cyan",
        hex: "#0e7490",
        previewImage: "/assets/furnish/furnish_cyan_lounge_chair_1796498689396.jpg",
      },
      {
        name: "Sand Bouclé",
        hex: "#d6c7b2",
        previewImage: "/assets/furnish/furnish_pedestal_table_1796498689119.jpg",
      },
      {
        name: "Forest Emerald",
        hex: "#064e3b",
        previewImage: "/assets/furnish/furnish_irul_chair_1796498690100.jpg",
      },
    ],
    angles: [
      { label: "Front Angle", image: "/assets/furnish/furnish_cyan_lounge_chair_1796498689396.jpg", rotationDeg: 0 },
      { label: "45° Profile", image: "/assets/furnish/furnish_cyan_lounge_chair_1796498689396.jpg", rotationDeg: 45 },
      { label: "Back Rest", image: "/assets/furnish/furnish_cyan_lounge_chair_1796498689396.jpg", rotationDeg: 90 },
    ],
  },
  {
    id: "white-fabric-sofa",
    name: "White Fabric Sofa",
    designer: "by Furnish Studio",
    category: "sofa",
    room: "drawing",
    price: 112.0,
    originalPrice: 159.0,
    rating: 4.8,
    reviewsCount: 210,
    description:
      "Cloud-like deep seating crafted from premium organic linen blend with reinforced solid kiln-dried beechwood framing.",
    deliveryDays: 2,
    image: "/assets/furnish/hero_furnish_teal_sofa_1796498688500.jpg",
    isBestSeller: true,
    tag: "Most Popular",
    videoUrl: "/assets/homeslider/showcase-architectural.mp4",
    bundleOffer: {
      id: "bundle-sofa-haven",
      title: "Living Room Haven: Sofa + 2 Velvet Cushions + Walnut Tray",
      includedItems: ["White Fabric 3-Seater Sofa", "2x Emerald Velvet Cushions", "Solid Walnut Arm Tray"],
      originalBundlePrice: 220.0,
      bundlePrice: 158.0,
      conditionDescription: "Pair with custom velvet cushions and arm tray for complete living room styling.",
      badgeText: "Living Bundle · Save 28%",
      enabled: true,
    },
    colors: [
      {
        name: "Ivory Cream",
        hex: "#f8f6f0",
        previewImage: "/assets/furnish/hero_furnish_teal_sofa_1796498688500.jpg",
      },
      {
        name: "Heather Slate",
        hex: "#64748b",
        previewImage: "/assets/furnish/furnish_interior_vignette_1796498690440.jpg",
      },
      {
        name: "Oatmeal Linen",
        hex: "#e5ded4",
        previewImage: "/assets/furnish/furnish_cyan_lounge_chair_1796498689396.jpg",
      },
    ],
    angles: [
      { label: "Living View", image: "/assets/furnish/hero_furnish_teal_sofa_1796498688500.jpg", rotationDeg: 0 },
      { label: "Close Up", image: "/assets/furnish/furnish_interior_vignette_1796498690440.jpg", rotationDeg: 45 },
    ],
  },
  {
    id: "deep-blue-sofa-set",
    name: "Deep Blue Sofa Set",
    designer: "by Milano Lab",
    category: "sofa",
    room: "drawing",
    price: 142.0,
    originalPrice: 199.0,
    rating: 4.9,
    reviewsCount: 76,
    description:
      "Sculptural curved modular sofa set in midnight sapphire velvet. Features feather-blend cushions and concealed connectors.",
    deliveryDays: 2,
    image: "/assets/furnish/furnish_interior_vignette_1796498690440.jpg",
    isBestSeller: true,
    tag: "New Arrival",
    videoUrl: "/assets/homeslider/showcase-architectural.mp4",
    colors: [
      {
        name: "Deep Navy Blue",
        hex: "#0f2e46",
        previewImage: "/assets/furnish/furnish_interior_vignette_1796498690440.jpg",
      },
      {
        name: "Teal Petrol",
        hex: "#0b4d5e",
        previewImage: "/assets/furnish/hero_furnish_teal_sofa_1796498688500.jpg",
      },
      {
        name: "Onyx Black",
        hex: "#18181b",
        previewImage: "/assets/furnish/furnish_pedestal_table_1796498689119.jpg",
      },
    ],
    angles: [
      { label: "Vignette View", image: "/assets/furnish/furnish_interior_vignette_1796498690440.jpg", rotationDeg: 0 },
      { label: "Studio Setup", image: "/assets/furnish/hero_furnish_teal_sofa_1796498688500.jpg", rotationDeg: 45 },
    ],
  },
  {
    id: "comfort-chair",
    name: "Comfort Chair",
    designer: "by Seto",
    category: "chair",
    room: "drawing",
    price: 82.0,
    originalPrice: 110.0,
    rating: 4.6,
    reviewsCount: 52,
    description:
      "Compact ergonomic reading chair with angled solid ash wood legs and breathable textured weave fabric.",
    deliveryDays: 1,
    image: "/assets/furnish/furnish_cyan_lounge_chair_1796498689396.jpg",
    videoUrl: "/assets/homeslider/showcase-architectural.mp4",
    colors: [
      {
        name: "Amber Ochre",
        hex: "#d97706",
        previewImage: "/assets/furnish/furnish_irul_chair_1796498690100.jpg",
      },
      {
        name: "Cyan Marine",
        hex: "#0891b2",
        previewImage: "/assets/furnish/furnish_cyan_lounge_chair_1796498689396.jpg",
      },
      {
        name: "Charcoal Wool",
        hex: "#334155",
        previewImage: "/assets/furnish/furnish_interior_vignette_1796498690440.jpg",
      },
    ],
    angles: [
      { label: "Front Angle", image: "/assets/furnish/furnish_cyan_lounge_chair_1796498689396.jpg", rotationDeg: 0 },
      { label: "45° Angle", image: "/assets/furnish/furnish_irul_chair_1796498690100.jpg", rotationDeg: 45 },
      { label: "Side Profile", image: "/assets/furnish/furnish_interior_vignette_1796498690440.jpg", rotationDeg: 90 },
    ],
  },
  {
    id: "halo-pedestal-table",
    name: "Halo Pedestal Table",
    designer: "by Kenji",
    category: "table",
    room: "dining",
    price: 340.0,
    originalPrice: 420.0,
    rating: 5.0,
    reviewsCount: 88,
    description:
      "Glossy black piano lacquer circular dining and conference pedestal table with bevelled perimeter rim and weighted trumpet base.",
    deliveryDays: 3,
    image: "/assets/furnish/furnish_pedestal_table_1796498689119.jpg",
    isBestSeller: true,
    tag: "Iconic Design",
    bundleOffer: {
      id: "bundle-halo-dining-set",
      title: "Halo Dining Pavilion: Pedestal Table + 4 Chairs",
      includedItems: ["Halo Lacquer Pedestal Table", "4x Seto Dining Chairs", "Ceramic Tabletop Protector"],
      originalBundlePrice: 990.0,
      bundlePrice: 749.0,
      conditionDescription: "Complete dining suite deal: Save 24% when ordered together with 4 chairs.",
      badgeText: "Dining Set · Save 24%",
      enabled: true,
    },
    videoUrl: "/assets/homeslider/showcase-architectural.mp4",
    colors: [
      {
        name: "Glossy Piano Black",
        hex: "#111827",
        previewImage: "/assets/furnish/furnish_pedestal_table_1796498689119.jpg",
      },
      {
        name: "Polished Travertine",
        hex: "#e2d9cc",
        previewImage: "/assets/furnish/furnish_interior_vignette_1796498690440.jpg",
      },
      {
        name: "Walnut Veneer",
        hex: "#5c3d2e",
        previewImage: "/assets/furnish/furnish_irul_chair_1796498690100.jpg",
      },
    ],
    angles: [
      { label: "Studio View", image: "/assets/furnish/furnish_pedestal_table_1796498689119.jpg", rotationDeg: 0 },
    ],
  },
  {
    id: "nordic-pendant-light",
    name: "Luxury Pendant Lamp",
    designer: "by Studio Lumi",
    category: "lamp",
    room: "dining",
    price: 180.0,
    originalPrice: 230.0,
    rating: 4.9,
    reviewsCount: 142,
    description:
      "Architectural dome ceiling pendant with brushed satin brass interior reflecting soft warm downward ambient lighting.",
    deliveryDays: 1,
    image: "/assets/furnish/furnish_pendant_lamp_1796498689956.jpg",
    isBestSeller: true,
    tag: "Warm Glow 2700K",
    videoUrl: "/assets/homeslider/showcase-architectural.mp4",
    bundleOffer: {
      id: "bundle-nordic-lighting-duo",
      title: "Atmospheric Lighting Duo: Pendant + Wall Sconce",
      includedItems: ["Luxury Dome Pendant Lamp", "Matching Brass Mini Sconce", "Warm Dimmer 2700K Kit"],
      originalBundlePrice: 320.0,
      bundlePrice: 239.0,
      conditionDescription: "Dual ambient lighting package with smart warm dimmer kit included.",
      badgeText: "Lighting Duo · Save 25%",
      enabled: true,
    },
    colors: [
      {
        name: "Matte Black & Brass",
        hex: "#1f2937",
        previewImage: "/assets/furnish/furnish_pendant_lamp_1796498689956.jpg",
      },
      {
        name: "Brushed Champagne",
        hex: "#d4af37",
        previewImage: "/assets/furnish/furnish_pedestal_table_1796498689119.jpg",
      },
      {
        name: "Chalk White",
        hex: "#f3f4f6",
        previewImage: "/assets/furnish/hero_furnish_teal_sofa_1796498688500.jpg",
      },
    ],
    angles: [
      { label: "Fixture View", image: "/assets/furnish/furnish_pendant_lamp_1796498689956.jpg", rotationDeg: 0 },
    ],
  },
  {
    id: "gray-fabric-sofa",
    name: "Gray Fabric Sofa",
    designer: "by Karjo",
    category: "sofa",
    room: "drawing",
    price: 200.0,
    originalPrice: 260.0,
    rating: 4.7,
    reviewsCount: 64,
    description:
      "Contemporary low-profile lounge couch with deep feather padding, brushed stainless steel bracket legs and stain-resistant fabric.",
    deliveryDays: 3,
    image: "/assets/furnish/hero_furnish_teal_sofa_1796498688500.jpg",
    colors: [
      { name: "Concrete Slate", hex: "#64748b" },
      { name: "Charcoal Melange", hex: "#334155" },
    ],
    angles: [
      { label: "Showroom", image: "/assets/furnish/hero_furnish_teal_sofa_1796498688500.jpg", rotationDeg: 0 },
    ],
  },
  {
    id: "adirondack-chair",
    name: "Adirondack Chair",
    designer: "by Craft Wood",
    category: "chair",
    room: "outdoor",
    price: 90.0,
    originalPrice: 125.0,
    rating: 4.8,
    reviewsCount: 39,
    description:
      "Weatherproof architectural outdoor lounge chair made from sustainably harvested all-weather cedar and marine-grade stainless hardware.",
    deliveryDays: 2,
    image: "/assets/furnish/furnish_cyan_lounge_chair_1796498689396.jpg",
    colors: [
      { name: "Natural Cedar", hex: "#a16207" },
      { name: "Weathered Charcoal", hex: "#374151" },
    ],
    angles: [
      { label: "Patio Angle", image: "/assets/furnish/furnish_cyan_lounge_chair_1796498689396.jpg", rotationDeg: 0 },
    ],
  },
  {
    id: "seto-chair",
    name: "Seto Chair",
    designer: "by Widi",
    category: "chair",
    room: "bedroom",
    price: 165.0,
    originalPrice: 215.0,
    rating: 4.8,
    reviewsCount: 47,
    description:
      "Gentle rocking curve armchair with ergonomic lumbar support pillow and buttery soft aniline saddle leather finish.",
    deliveryDays: 2,
    image: "/assets/furnish/furnish_irul_chair_1796498690100.jpg",
    colors: [
      { name: "Saddle Cognac", hex: "#9a3412" },
      { name: "Midnight Black", hex: "#0f172a" },
    ],
    angles: [
      { label: "Angled View", image: "/assets/furnish/furnish_irul_chair_1796498690100.jpg", rotationDeg: 0 },
    ],
  },
  {
    id: "super-sale-sofa",
    name: "Aeroflex Minimalist Sofa",
    designer: "by Furnish Design Lab",
    category: "sofa",
    room: "drawing",
    price: 399.0,
    originalPrice: 549.0,
    rating: 4.9,
    reviewsCount: 312,
    description:
      "Limited edition super sale signature piece. Ergonomic wrap-around armrests, memory foam layer, and stain-shield fabric.",
    deliveryDays: 2,
    image: "/assets/furnish/hero_furnish_teal_sofa_1796498688500.jpg",
    isSuperSale: true,
    tag: "30% OFF Limited Time",
    colors: [
      { name: "Pebble Gray", hex: "#94a3b8" },
      { name: "Deep Petrol", hex: "#0e4b5d" },
    ],
    angles: [
      { label: "Overview", image: "/assets/furnish/hero_furnish_teal_sofa_1796498688500.jpg", rotationDeg: 0 },
    ],
  },
];
