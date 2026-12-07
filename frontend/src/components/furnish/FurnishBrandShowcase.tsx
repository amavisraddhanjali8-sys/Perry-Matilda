import { Link } from "react-router-dom";
import { FiAward, FiArrowRight } from "react-icons/fi";

const BRANDS = [
  { name: "AluProfile Tech", origin: "Germany", specialty: "Thermal Extrusions", link: "/products" },
  { name: "ClarityGlass Pro", origin: "Belgium", specialty: "Low-E Double Glazing", link: "/products" },
  { name: "CoatTech Finish", origin: "Switzerland", specialty: "Anodized Architectural Finishes", link: "/products" },
  { name: "NordicLock", origin: "Sweden", specialty: "Multi-Point Security Systems", link: "/products" },
  { name: "ThermoSeal", origin: "Austria", specialty: "Acoustic EPDM Gaskets", link: "/products" },
  { name: "Vanguard Systems", origin: "Italy", specialty: "Heavy-Duty Pivot Hardware", link: "/products" },
];

export default function FurnishBrandShowcase() {
  return (
    <section className="w-full max-w-[1720px] mx-auto px-4 sm:px-6 md:px-8 lg:px-10 xl:px-12 py-8">
      <div className="bg-[#f8fafc] rounded-3xl border border-slate-100 p-6 sm:p-10 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-[#0e4b5d] mb-1">
              <FiAward className="text-teal-600" />
              <span>Certified Engineering Partners</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight m-0">
              Interactive Brand &amp; Material Showcase
            </h2>
          </div>
          <Link
            to="/products"
            className="text-xs font-bold text-[#0e4b5d] hover:underline inline-flex items-center gap-1 no-underline"
          >
            <span>Explore Technical Specs</span>
            <FiArrowRight />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
          {BRANDS.map((brand, idx) => (
            <Link
              key={idx}
              to={brand.link}
              className="p-4 rounded-2xl bg-white border border-slate-200/80 hover:border-[#0e4b5d] hover:shadow-md transition-all text-center flex flex-col items-center justify-center space-y-2 no-underline group"
            >
              <div className="w-12 h-12 rounded-2xl bg-[#0e4b5d]/8 group-hover:bg-[#0e4b5d] text-[#0e4b5d] group-hover:text-white font-extrabold text-base flex items-center justify-center transition-colors">
                {brand.name.slice(0, 2).toUpperCase()}
              </div>
              <div>
                <h3 className="font-extrabold text-xs text-slate-900 group-hover:text-[#0e4b5d] m-0 line-clamp-1">
                  {brand.name}
                </h3>
                <span className="text-[10px] text-slate-400 block mt-0.5">
                  {brand.origin} · {brand.specialty}
                </span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
