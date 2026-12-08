import React, { useState } from "react";
import {
  FiChevronDown,
  FiChevronUp,
  FiDownload,
  FiHelpCircle,
  FiLayers,
  FiPackage,
  FiShield,
  FiTool,
} from "react-icons/fi";
import { MdOutlineStraighten } from "react-icons/md";
import type { UnifiedProduct } from "../../../../shared/unifiedProductTypes";

interface UnifiedProductTabsProps {
  product: UnifiedProduct;
}

type TabKey = "features" | "specs" | "assembly" | "faqs" | "warranty";

export default function UnifiedProductTabs({ product }: UnifiedProductTabsProps) {
  const [activeTab, setActiveTab] = useState<TabKey>("features");
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [faqSearch, setFaqSearch] = useState("");

  const faqs = product.faqs || [];
  const filteredFaqs = faqSearch.trim()
    ? faqs.filter(
        (f) =>
          f.question.toLowerCase().includes(faqSearch.toLowerCase()) ||
          f.answer.toLowerCase().includes(faqSearch.toLowerCase())
      )
    : faqs;

  return (
    <div className="w-full bg-white rounded-3xl border border-slate-200/90 shadow-xs overflow-hidden">
      {/* Tab Navigation Header */}
      <div className="flex items-center gap-1 p-2 bg-slate-50 border-b border-slate-200/80 overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={() => setActiveTab("features")}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-extrabold rounded-2xl transition-all cursor-pointer whitespace-nowrap shrink-0 ${
            activeTab === "features"
              ? "bg-white text-[#0e4b5d] shadow-xs"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <FiLayers className="text-sm" />
          <span>Product Features</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("specs")}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-extrabold rounded-2xl transition-all cursor-pointer whitespace-nowrap shrink-0 ${
            activeTab === "specs"
              ? "bg-white text-[#0e4b5d] shadow-xs"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <MdOutlineStraighten className="text-base" />
          <span>Technical Specs &amp; Dimensions</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("assembly")}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-extrabold rounded-2xl transition-all cursor-pointer whitespace-nowrap shrink-0 ${
            activeTab === "assembly"
              ? "bg-white text-[#0e4b5d] shadow-xs"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <FiTool className="text-sm" />
          <span>Assembly, Care &amp; Downloads</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("faqs")}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-extrabold rounded-2xl transition-all cursor-pointer whitespace-nowrap shrink-0 ${
            activeTab === "faqs"
              ? "bg-white text-[#0e4b5d] shadow-xs"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <FiHelpCircle className="text-sm" />
          <span>Frequently Asked Questions ({faqs.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("warranty")}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-extrabold rounded-2xl transition-all cursor-pointer whitespace-nowrap shrink-0 ${
            activeTab === "warranty"
              ? "bg-white text-[#0e4b5d] shadow-xs"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <FiShield className="text-sm" />
          <span>Warranty &amp; Returns</span>
        </button>
      </div>

      {/* Tab Panels */}
      <div className="p-6 sm:p-8">
        {/* 1. FEATURES TAB */}
        {activeTab === "features" && (
          <div className="flex flex-col gap-6">
            <div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">
                Craftsmanship &amp; Architectural Highlights
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed max-w-3xl">
                {product.description}
              </p>
            </div>

            {/* Feature Table if present */}
            {product.featureTable && (
              <div className="overflow-x-auto rounded-2xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-700">
                    <tr>
                      {product.featureTable.headers.map((h, i) => (
                        <th key={i} className="px-4 py-3 font-extrabold">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-slate-600">
                    {product.featureTable.rows.map((row, rIdx) => (
                      <tr key={rIdx} className="hover:bg-slate-50/50">
                        {row.map((cell, cIdx) => (
                          <td key={cIdx} className="px-4 py-3">
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Highlights Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col gap-2">
                <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Materials &amp; Composition
                </span>
                <ul className="text-xs text-slate-600 space-y-1.5 list-disc list-inside">
                  {product.materials.map((m, idx) => (
                    <li key={idx}>{m}</li>
                  ))}
                </ul>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col gap-2">
                <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  What&apos;s Included In The Box
                </span>
                <ul className="text-xs text-slate-600 space-y-1.5 list-disc list-inside">
                  {product.whatIncluded.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}

        {/* 2. SPECS & DIMENSIONS TAB */}
        {activeTab === "specs" && (
          <div className="flex flex-col gap-6">
            <h3 className="text-lg font-bold text-slate-900">
              Technical Dimensions &amp; Doorway Clearance
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col">
                <span className="text-slate-400 font-bold uppercase text-[10px]">
                  Assembled Dimensions
                </span>
                <span className="text-base font-extrabold text-slate-900 mt-1">
                  {product.dimensions.width} × {product.dimensions.depth} × {product.dimensions.height} {product.dimensions.unit}
                </span>
                <span className="text-slate-500 mt-0.5">Width × Depth × Height</span>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col">
                <span className="text-slate-400 font-bold uppercase text-[10px]">
                  Net Weight
                </span>
                <span className="text-base font-extrabold text-slate-900 mt-1">
                  {product.weightKg ? `${product.weightKg} kg` : "Lightweight & Sturdy"}
                </span>
                <span className="text-slate-500 mt-0.5">Solid structural components</span>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col">
                <span className="text-slate-400 font-bold uppercase text-[10px]">
                  Bulky Delivery Clearance
                </span>
                <span className="text-base font-extrabold text-[#0e4b5d] mt-1">
                  {product.packageSpecs?.doorwayAccessMin || "Standard Entryway Clears"}
                </span>
                <span className="text-slate-500 mt-0.5">Recommended minimum opening</span>
              </div>
            </div>

            {/* Packaging Details for Bulky Goods */}
            {product.packageSpecs && (
              <div className="p-4 rounded-2xl bg-amber-50/50 border border-amber-200 flex flex-col gap-1 text-xs">
                <span className="font-bold text-amber-950 flex items-center gap-1.5">
                  <FiPackage className="text-amber-800" />
                  <span>Packaging &amp; Crate Specifications:</span>
                </span>
                <p className="text-amber-900/80">
                  Shipped in <strong>{product.packageSpecs.boxCount} crate(s)</strong>: {product.packageSpecs.dimensions} ({product.packageSpecs.weight}).
                  Our white-glove team unpacks and positions the product directly into your room of choice.
                </p>
              </div>
            )}

            {/* Performance Spec Table (for architectural systems) */}
            {product.performance && (
              <div className="mt-2">
                <h4 className="text-sm font-bold text-slate-900 mb-3">
                  Laboratory Performance Ratings
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-white border border-slate-200">
                    <span className="text-[10px] text-slate-400 uppercase font-bold">Airtightness</span>
                    <p className="font-bold text-slate-900 mt-0.5">{product.performance.airtightness}</p>
                  </div>
                  <div className="p-3 rounded-xl bg-white border border-slate-200">
                    <span className="text-[10px] text-slate-400 uppercase font-bold">Water-Tightness</span>
                    <p className="font-bold text-slate-900 mt-0.5">{product.performance.watertightness}</p>
                  </div>
                  <div className="p-3 rounded-xl bg-white border border-slate-200">
                    <span className="text-[10px] text-slate-400 uppercase font-bold">Thermal U-Factor</span>
                    <p className="font-bold text-slate-900 mt-0.5">{product.performance.thermalInsulation}</p>
                  </div>
                  <div className="p-3 rounded-xl bg-white border border-slate-200">
                    <span className="text-[10px] text-slate-400 uppercase font-bold">Sound Insulation</span>
                    <p className="font-bold text-slate-900 mt-0.5">{product.performance.soundInsulation}</p>
                  </div>
                  <div className="p-3 rounded-xl bg-white border border-slate-200">
                    <span className="text-[10px] text-slate-400 uppercase font-bold">Wind Resistance</span>
                    <p className="font-bold text-slate-900 mt-0.5">{product.performance.windResistance}</p>
                  </div>
                  <div className="p-3 rounded-xl bg-white border border-slate-200">
                    <span className="text-[10px] text-slate-400 uppercase font-bold">Extrusion Wall</span>
                    <p className="font-bold text-slate-900 mt-0.5">{product.performance.wallThickness}</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* 3. ASSEMBLY & DOWNLOADS TAB */}
        {activeTab === "assembly" && (
          <div className="flex flex-col gap-6">
            <div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">
                Assembly Guide &amp; Maintenance Protocol
              </h3>
              <p className="text-xs text-slate-600 mb-4">
                {product.assemblyRequired
                  ? "Standard assembly required. Follow the supplied pictorial booklet or utilize our complimentary technician setup."
                  : "Arrives pre-assembled and inspected by quality assurance. No customer assembly required."}
              </p>
            </div>

            {/* Care Instructions */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col gap-2">
              <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                Care &amp; Cleaning Instructions
              </span>
              <ul className="text-xs text-slate-600 space-y-1.5 list-disc list-inside">
                {product.careInstructions.map((instruction, idx) => (
                  <li key={idx}>{instruction}</li>
                ))}
              </ul>
            </div>

            {/* Downloadable Documents (PDF, CAD) */}
            {product.downloads && product.downloads.length > 0 && (
              <div className="flex flex-col gap-3">
                <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Technical Downloads &amp; BIM Specifications
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {product.downloads.map((doc) => (
                    <a
                      key={doc.id}
                      href={doc.url}
                      className="flex items-center justify-between p-3.5 rounded-2xl bg-white hover:bg-slate-50 border border-slate-200 transition-colors no-underline group"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-teal-50 text-[#0e4b5d] flex items-center justify-center font-black text-xs">
                          {doc.fileType}
                        </div>
                        <div className="flex flex-col min-w-0">
                          <span className="text-xs font-bold text-slate-900 group-hover:text-[#0e4b5d] truncate">
                            {doc.title}
                          </span>
                          <span className="text-[10px] text-slate-400">
                            Verified Official Document
                          </span>
                        </div>
                      </div>
                      <FiDownload className="text-slate-400 group-hover:text-[#0e4b5d] text-base" />
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* 4. FAQS TAB */}
        {activeTab === "faqs" && (
          <div className="flex flex-col gap-5">
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  Frequently Asked Questions
                </h3>
                <p className="text-xs text-slate-500">
                  Direct answers from Perry Matilda product specialists and technical engineering.
                </p>
              </div>

              {/* FAQ Search */}
              <input
                type="text"
                placeholder="Search questions..."
                value={faqSearch}
                onChange={(e) => setFaqSearch(e.target.value)}
                className="px-3.5 py-1.5 text-xs text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none w-52"
              />
            </div>

            <div className="flex flex-col gap-2.5">
              {filteredFaqs.map((faq, idx) => {
                const isOpen = openFaqIndex === idx;
                return (
                  <div
                    key={faq.id || idx}
                    className="rounded-2xl border border-slate-200 overflow-hidden bg-white"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                      className="w-full flex items-center justify-between p-4 text-left font-bold text-xs sm:text-sm text-slate-900 hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      <span>{faq.question}</span>
                      {isOpen ? (
                        <FiChevronUp className="text-slate-400 shrink-0 ml-2" />
                      ) : (
                        <FiChevronDown className="text-slate-400 shrink-0 ml-2" />
                      )}
                    </button>
                    {isOpen && (
                      <div className="px-4 pb-4 pt-1 text-xs text-slate-600 leading-relaxed border-t border-slate-100 bg-slate-50/50">
                        {faq.answer}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* 5. WARRANTY & RETURNS TAB */}
        {activeTab === "warranty" && (
          <div className="flex flex-col gap-6">
            <div className="flex items-start gap-4 p-5 rounded-2xl bg-teal-50/60 border border-teal-200">
              <div className="w-12 h-12 rounded-2xl bg-teal-600 text-white flex items-center justify-center text-xl shrink-0">
                <FiShield />
              </div>
              <div className="flex flex-col gap-1">
                <h4 className="text-sm font-extrabold text-teal-950">
                  {product.warrantyYears}-Year Comprehensive Craftsmanship Guarantee
                </h4>
                <p className="text-xs text-teal-900/80 leading-relaxed">
                  {product.warrantySummary}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col gap-1.5">
                <span className="font-bold text-slate-800 uppercase tracking-wider text-[11px]">
                  30-Day Hassle-Free Returns
                </span>
                <p className="text-slate-600 leading-relaxed">
                  {product.returnPolicyDetails}
                </p>
              </div>

              {product.supplierInfo && (
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col gap-1.5">
                  <span className="font-bold text-slate-800 uppercase tracking-wider text-[11px]">
                    Verified Manufacturer / Workshop
                  </span>
                  <p className="text-slate-600">
                    Fabricated by <strong>{product.supplierInfo.name}</strong> ({product.supplierInfo.location}), operating with {product.supplierInfo.yearsExperience} years of continuous architectural excellence.
                  </p>
                  <div className="flex items-center gap-1.5 pt-1 flex-wrap">
                    {product.supplierInfo.certifications.map((c, i) => (
                      <span key={i} className="px-2 py-0.5 bg-white border border-slate-200 rounded text-[10px] font-bold text-slate-700">
                        {c}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
