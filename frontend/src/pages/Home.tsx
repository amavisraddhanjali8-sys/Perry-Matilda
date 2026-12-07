import PageMetadata from "../components/PageMetadata";
import FurnishHero from "../components/furnish/FurnishHero";
import FurnishFeatures from "../components/furnish/FurnishFeatures";
import FurnishVignetteStory from "../components/furnish/FurnishVignetteStory";
import FurnishBentoCategories from "../components/furnish/FurnishBentoCategories";
import FurnishProductGrid from "../components/furnish/FurnishProductGrid";
import FurnishSuperSale from "../components/furnish/FurnishSuperSale";
import FurnishBestSellers from "../components/furnish/FurnishBestSellers";
import FurnishInspirations from "../components/furnish/FurnishInspirations";
import FurnishTestimonials from "../components/furnish/FurnishTestimonials";
import FurnishMobileShowroom from "../components/furnish/FurnishMobileShowroom";
import FurnishDailyDealsShelf from "../components/furnish/FurnishDailyDealsShelf";
import FurnishBrandShowcase from "../components/furnish/FurnishBrandShowcase";
import { useFurniture } from "../Context/useFurniture";
import { FiSmartphone, FiMonitor } from "react-icons/fi";

export default function Home() {
  const { isMobileDeviceSimulated, setIsMobileDeviceSimulated } = useFurniture();

  const origin = typeof window !== "undefined" ? window.location.origin : "";

  return (
    <>
      <PageMetadata
        title="Furnish. – Modern Furniture Store & Luxury Online Showroom"
        description="Discover your perfect space with Furnish. Architectural modern sofas, sculptural chairs, pedestal dining tables, and 360° interactive living room showroom."
        canonicalPath="/"
        ogImage="/assets/furnish/hero_furnish_teal_sofa_1796498688500.jpg"
        structuredData={{
          "@context": "https://schema.org",
          "@type": "FurnitureStore",
          name: "Furnish.",
          description:
            "Luxury contemporary furniture showroom and design studio featuring 360° virtual room placement, curved seating, and handcrafted dining pedestals.",
          image: `${origin}/assets/furnish/hero_furnish_teal_sofa_1796498688500.jpg`,
          url: origin || "https://furnish-store.com",
          priceRange: "$$",
        }}
      />

      {/* Simulated Mobile Device Preview on Desktop if toggled */}
      {isMobileDeviceSimulated ? (
        <div className="min-h-screen bg-slate-900/90 py-8 px-4 flex flex-col items-center justify-center animate-fadeIn">
          {/* Top Banner Toolbar */}
          <div className="w-full max-w-md bg-white/10 backdrop-blur-md rounded-2xl p-3 mb-4 flex items-center justify-between text-white border border-white/20">
            <div className="flex items-center gap-2">
              <FiSmartphone className="text-teal-400 text-lg" />
              <div className="text-xs">
                <span className="font-bold block">Mobile Viewport Simulation (Image 2)</span>
                <span className="text-white/70 text-[11px]">
                  Soft claymorphic cards &amp; thumb navigation
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsMobileDeviceSimulated(false)}
              className="py-1 px-3 rounded-lg bg-white/20 hover:bg-white/30 text-xs font-semibold text-white flex items-center gap-1 transition-colors cursor-pointer"
            >
              <FiMonitor className="text-xs" />
              <span>Exit</span>
            </button>
          </div>

          {/* iPhone 16 Pro Mockup Chassis */}
          <div className="w-[390px] h-[844px] bg-[#edf0f5] rounded-[52px] shadow-[0_25px_70px_rgba(0,0,0,0.6)] border-[10px] border-slate-800 relative overflow-hidden flex flex-col">
            {/* Dynamic Island / Notch */}
            <div className="absolute top-3 left-1/2 -translate-x-1/2 w-28 h-6 bg-black rounded-full z-50 flex items-center justify-end pr-2.5">
              <div className="w-2.5 h-2.5 rounded-full bg-slate-900 border border-white/20" />
            </div>

            {/* Scrollable Mobile App Body */}
            <div className="flex-1 overflow-y-auto overscroll-contain">
              <FurnishMobileShowroom />
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* Complete Luxury Showroom adapted for all device views (mobile, tablet, desktop) */}
          <div className="w-full bg-white text-slate-900">
            {/* 1. Hero Section ("Discover Your Perfect Space" with curved cutout & hotspots) */}
            <FurnishHero />

            {/* 2. Four Feature Cards (Easy For Shopping, Fast & Free Shipping, 24/7 Support, Money Back Guarantee) */}
            <FurnishFeatures />

            {/* Daily Flash Deals with Countdown Clock & Stock Sold Progress Bar (Image 1, 5, 6) */}
            <FurnishDailyDealsShelf />

            {/* 3. Interior Vignette Photo with Hotspot + "FURNITURE DESIGN IDEAS" Card */}
            <FurnishVignetteStory />

            {/* 4. Bento Categories Grid (Table 1230+, Chairs 2000+, Light 875+, 30% Offer) */}
            <FurnishBentoCategories />

            {/* 5. Room Filter Tabs & Product Catalog Grid (Dining, Drawing, Bed Room, Kitchen, Outdoor) */}
            <FurnishProductGrid />

            {/* 6. Super Sale Banner with Countdown Clock & 3D AR Mobile Frames */}
            <FurnishSuperSale />

            {/* 7. Our Best Selling Product Carousel Shelf with Star Ratings */}
            <FurnishBestSellers />

            {/* Certified Brand & Material Partners Showcase (Image 2, 5, 6, 7) */}
            <FurnishBrandShowcase />

            {/* 8. 70+ Unique Furniture Inspirations Living Gallery */}
            <FurnishInspirations />

            {/* 9. Our Clients Beautiful Words For Furnish Testimonials */}
            <FurnishTestimonials />
          </div>
        </>
      )}
    </>
  );
}
