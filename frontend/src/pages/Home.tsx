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
import FurnishDailyDealsShelf from "../components/furnish/FurnishDailyDealsShelf";
import FurnishBrandShowcase from "../components/furnish/FurnishBrandShowcase";

export default function Home() {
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

      {/* Complete Luxury Showroom adapted for all device views (mobile, tablet, desktop) */}
      <div className="w-full bg-white text-slate-900">
        {/* 1. Hero Section ("Discover Your Perfect Space" with curved cutout & hotspots) */}
        <FurnishHero />

        {/* 2. Four Feature Cards (Easy For Shopping, Fast & Free Shipping, 24/7 Support, Money Back Guarantee) */}
        <FurnishFeatures />

        {/* Daily Flash Deals with Countdown Clock & Stock Sold Progress Bar */}
        <FurnishDailyDealsShelf />

        {/* 3. Interior Vignette Photo with Hotspot + "FURNITURE DESIGN IDEAS" Card */}
        <FurnishVignetteStory />

        {/* 4. Bento Categories Grid (Table 1230+, Chairs 2000+, Light 875+, 30% Offer) */}
        <FurnishBentoCategories />

        {/* 5. Room Filter Tabs & Product Catalog Grid (Dining, Drawing, Bed Room, Kitchen, Outdoor) */}
        <FurnishProductGrid />

        {/* 6. Super Sale Banner with Countdown Clock & 3D AR Frames */}
        <FurnishSuperSale />

        {/* 7. Our Best Selling Product Carousel Shelf with Star Ratings */}
        <FurnishBestSellers />

        {/* Certified Brand & Material Partners Showcase */}
        <FurnishBrandShowcase />

        {/* 8. 70+ Unique Furniture Inspirations Living Gallery */}
        <FurnishInspirations />

        {/* 9. Our Clients Beautiful Words For Furnish Testimonials */}
        <FurnishTestimonials />
      </div>
    </>
  );
}
