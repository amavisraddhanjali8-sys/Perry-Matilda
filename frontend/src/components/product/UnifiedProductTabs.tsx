import { useMemo, useState } from "react";
import {
  FiChevronDown,
  FiChevronUp,
  FiDownload,
  FiPlay,
  FiShield,
  FiStar,
  FiVideo,
  FiX,
} from "react-icons/fi";
import { Link } from "react-router-dom";
import type { UnifiedProduct } from "../../../../shared/unifiedProductTypes";
import { useFurniture } from "../../Context/useFurniture";

interface UnifiedProductTabsProps {
  product: UnifiedProduct;
  isOperator?: boolean;
  onManageMediaOrDetails?: () => void;
}

export default function UnifiedProductTabs({
  product,
  isOperator = false,
  onManageMediaOrDetails,
}: UnifiedProductTabsProps) {
  const { formatPrice, resolveProductPricing } = useFurniture();

  const [featuresOpen, setFeaturesOpen] = useState(true);
  const [itemDetailsOpen, setItemDetailsOpen] = useState(true);
  const [measurementsOpen, setMeasurementsOpen] = useState(false);
  const [additionalOpen, setAdditionalOpen] = useState(false);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(null);
  const [activeVideo, setActiveVideo] = useState<{ title: string; url: string } | null>(null);

  const itemDetailsRows = useMemo(() => {
    const customEntries = Object.entries(product.itemDetails || {});
    if (customEntries.length > 0) return customEntries;
    return [
      ["Brand", product.brand],
      ["Category", product.category],
      ["SKU", product.sku],
      ["Collection", product.collection || "Core Line"],
      ["Room", product.room || "Any Room"],
      ["Materials", product.materials.join(", ") || "Standard"],
    ];
  }, [product]);

  const measurementRows = useMemo(() => {
    const customEntries = Object.entries(product.measurements || {});
    if (customEntries.length > 0) return customEntries;
    return [
      [
        "Overall Size",
        `${product.dimensions.width} × ${product.dimensions.depth} × ${product.dimensions.height} ${product.dimensions.unit}`,
      ],
      ["Item Weight", product.weightKg ? `${product.weightKg} kg` : "Standard"],
      ["Box Count", String(product.packageSpecs?.boxCount || 1)],
      ["Doorway Access", product.packageSpecs?.doorwayAccessMin || "Standard Doorway"],
    ];
  }, [product]);

  const additionalRows = useMemo(() => {
    const customEntries = Object.entries(product.additionalDetails || {});
    if (customEntries.length > 0) return customEntries;
    return [
      ["Assembly", product.assemblyRequired ? "Simple setup required" : "Arrives ready to use"],
      ["Care Guide", product.careInstructions.join(" · ") || "Wipe with dry soft cloth"],
      ["Warranty", `${product.warrantyYears}-Year Guarantee`],
      ["Returns", `${product.returnPolicyDays}-Day Easy Returns`],
    ];
  }, [product]);

  const videosList = useMemo(() => {
    if (product.videos && product.videos.length > 0) return product.videos;
    const list: NonNullable<UnifiedProduct["videos"]> = [];
    if (product.videoUrl) {
      list.push({
        id: "vid-main",
        title: `${product.title} — Product Overview`,
        url: product.videoUrl,
        thumbnailUrl: product.coverImage,
        duration: "0:45",
        linkedProductId: product.id,
        linkedProductTitle: product.title,
        linkedProductPrice: product.price,
        linkedProductRating: product.rating,
      });
    }
    return list;
  }, [product]);

  return (
    <div id="product-info-section" className="w-full space-y-8">
      {/* 1. TWO-COLUMN PRODUCT INFORMATION ACCORDIONS (Screenshot 8 layout) */}
      <section className="pt-4 border-t border-slate-200 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 m-0">
            Product information
          </h2>
          {isOperator && onManageMediaOrDetails && (
            <button
              type="button"
              onClick={onManageMediaOrDetails}
              className="text-xs font-bold text-[#0e4b5d] hover:underline bg-transparent border-0 cursor-pointer"
            >
              Edit Specs &amp; Videos
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          {/* Left Column: Features & Specs + Warranty & Support */}
          <div className="space-y-4">
            <div className="border-t border-b border-slate-200">
              <button
                type="button"
                onClick={() => setFeaturesOpen((prev) => !prev)}
                className="w-full flex items-center justify-between py-3 px-2 bg-slate-50/80 hover:bg-slate-100/80 text-left font-bold text-sm text-slate-900 cursor-pointer border-0"
              >
                <span>Features &amp; Specs</span>
                {featuresOpen ? <FiChevronUp /> : <FiChevronDown />}
              </button>

              {featuresOpen && (
                <div className="p-3 sm:p-4 space-y-3 text-xs text-slate-700 bg-white">
                  {product.featureTable && (
                    <div className="overflow-x-auto border border-slate-200 rounded-lg">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 text-slate-700 border-b border-slate-200">
                          <tr>
                            {product.featureTable.headers.map((h, i) => (
                              <th key={i} className="px-3 py-2 font-bold">
                                {h}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {product.featureTable.rows.map((row, rIdx) => (
                            <tr key={rIdx}>
                              {row.map((cell, cIdx) => (
                                <td key={cIdx} className="px-3 py-2">
                                  {cell}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  <div>
                    <span className="font-bold text-slate-900 block mb-1">Key Materials</span>
                    <ul className="list-disc list-inside space-y-1 text-slate-600 m-0 pl-1">
                      {product.materials.map((m, idx) => (
                        <li key={idx}>{m}</li>
                      ))}
                    </ul>
                  </div>

                  {product.downloads && product.downloads.length > 0 && (
                    <div className="pt-2 space-y-1.5">
                      <span className="font-bold text-slate-900 block">Guides &amp; Downloads</span>
                      <div className="flex flex-wrap gap-2">
                        {product.downloads.map((doc) => (
                          <a
                            key={doc.id}
                            href={doc.url}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-[#0e4b5d] no-underline"
                          >
                            <FiDownload />
                            <span>{doc.title}</span>
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Warranty & Support Plain Text Block */}
            <div className="px-1 space-y-2 text-xs text-slate-700 leading-relaxed">
              <h3 className="text-xs font-extrabold text-slate-900 m-0 flex items-center gap-1.5">
                <FiShield className="text-[#0e4b5d]" />
                <span>Warranty &amp; Support</span>
              </h3>
              <p className="m-0">
                <strong>{product.returnPolicyDays}-Day Easy Returns:</strong> {product.returnPolicyDetails}
              </p>
              <p className="m-0">
                <strong>{product.warrantyYears}-Year Product Warranty:</strong> {product.warrantySummary}
              </p>
            </div>
          </div>

          {/* Right Column: Item details, Measurements, Additional details */}
          <div className="divide-y divide-slate-200 border-t border-b border-slate-200">
            {/* Item Details Accordion */}
            <div>
              <button
                type="button"
                onClick={() => setItemDetailsOpen((prev) => !prev)}
                className="w-full flex items-center justify-between py-3 px-2 bg-slate-50/80 hover:bg-slate-100/80 text-left font-bold text-sm text-slate-900 cursor-pointer border-0"
              >
                <span>Item details</span>
                {itemDetailsOpen ? <FiChevronUp /> : <FiChevronDown />}
              </button>
              {itemDetailsOpen && (
                <div className="p-3 bg-white">
                  <table className="w-full text-xs">
                    <tbody className="divide-y divide-slate-100">
                      {itemDetailsRows.map(([k, v]) => (
                        <tr key={k}>
                          <th className="py-1.5 pr-3 text-left font-bold text-slate-600 w-2/5">
                            {k}
                          </th>
                          <td className="py-1.5 text-slate-900">{v}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Measurements Accordion */}
            <div>
              <button
                type="button"
                onClick={() => setMeasurementsOpen((prev) => !prev)}
                className="w-full flex items-center justify-between py-3 px-2 bg-slate-50/80 hover:bg-slate-100/80 text-left font-bold text-sm text-slate-900 cursor-pointer border-0"
              >
                <span>Measurements</span>
                {measurementsOpen ? <FiChevronUp /> : <FiChevronDown />}
              </button>
              {measurementsOpen && (
                <div className="p-3 bg-white">
                  <table className="w-full text-xs">
                    <tbody className="divide-y divide-slate-100">
                      {measurementRows.map(([k, v]) => (
                        <tr key={k}>
                          <th className="py-1.5 pr-3 text-left font-bold text-slate-600 w-2/5">
                            {k}
                          </th>
                          <td className="py-1.5 text-slate-900">{v}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Additional Details Accordion */}
            <div>
              <button
                type="button"
                onClick={() => setAdditionalOpen((prev) => !prev)}
                className="w-full flex items-center justify-between py-3 px-2 bg-slate-50/80 hover:bg-slate-100/80 text-left font-bold text-sm text-slate-900 cursor-pointer border-0"
              >
                <span>Additional details</span>
                {additionalOpen ? <FiChevronUp /> : <FiChevronDown />}
              </button>
              {additionalOpen && (
                <div className="p-3 bg-white space-y-3">
                  <table className="w-full text-xs">
                    <tbody className="divide-y divide-slate-100">
                      {additionalRows.map(([k, v]) => (
                        <tr key={k}>
                          <th className="py-1.5 pr-3 text-left font-bold text-slate-600 w-2/5">
                            {k}
                          </th>
                          <td className="py-1.5 text-slate-900">{v}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {product.faqs && product.faqs.length > 0 && (
                    <div className="space-y-1.5 pt-2 border-t border-slate-100">
                      <span className="text-xs font-bold text-slate-800 block">Quick FAQs</span>
                      {product.faqs.map((faq, idx) => {
                        const open = openFaqIndex === idx;
                        return (
                          <div key={faq.id || idx} className="border border-slate-200 rounded-lg">
                            <button
                              type="button"
                              onClick={() => setOpenFaqIndex(open ? null : idx)}
                              className="w-full flex items-center justify-between p-2.5 text-left text-xs font-semibold text-slate-900 cursor-pointer bg-slate-50/50 border-0"
                            >
                              <span>{faq.question}</span>
                              {open ? <FiChevronUp /> : <FiChevronDown />}
                            </button>
                            {open && (
                              <div className="p-2.5 text-xs text-slate-600 bg-white">
                                {faq.answer}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 2. PRODUCT DESCRIPTION & WHAT'S IN THE BOX (Screenshots 7 & 9 style) */}
      <section className="pt-4 border-t border-slate-200 space-y-5">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900 mb-2">Product Description</h2>
          <div className="text-xs sm:text-sm text-slate-700 leading-relaxed space-y-2 max-w-4xl">
            <p className="m-0 font-semibold text-slate-900">{product.title}</p>
            <p className="m-0">{product.description}</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-1 pt-2 text-xs text-slate-600">
              <div>
                <strong>Material:</strong> {product.materials.join(", ")}
              </div>
              <div>
                <strong>Size:</strong> {product.dimensions.width} × {product.dimensions.depth} ×{" "}
                {product.dimensions.height} {product.dimensions.unit}
              </div>
            </div>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-200">
          <h3 className="text-base font-extrabold text-slate-900 mb-2">What&apos;s in the box</h3>
          <ul className="list-disc list-inside text-xs sm:text-sm text-slate-700 space-y-1 m-0 pl-1">
            {product.whatIncluded.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </div>
      </section>

      {/* 3. VIDEOS SECTION (Screenshots 7 & 10: 3-column video cards) */}
      <section id="videos-section" className="pt-4 border-t border-slate-200 space-y-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 m-0">Videos</h2>
            <p className="text-xs text-slate-600 m-0 mt-0.5">
              See this product in action and close-up details.
            </p>
          </div>

          {isOperator && onManageMediaOrDetails && (
            <button
              type="button"
              onClick={onManageMediaOrDetails}
              className="px-4 py-1.5 rounded-full border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-800 cursor-pointer"
            >
              Manage product videos
            </button>
          )}
        </div>

        {videosList.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {videosList.map((vid) => {
              const linkedPrice =
                vid.linkedProductPrice !== undefined
                  ? resolveProductPricing({
                      basePriceUsd: vid.linkedProductPrice,
                      defaultDays: product.deliveryDays,
                    }).priceUsd
                  : resolveProductPricing({
                      basePriceUsd: product.price,
                      defaultDays: product.deliveryDays,
                      locationRules: product.locationPrices,
                    }).priceUsd;

              return (
                <div
                  key={vid.id}
                  className="rounded-xl border border-slate-200 overflow-hidden bg-white flex flex-col"
                >
                  <button
                    type="button"
                    onClick={() => setActiveVideo({ title: vid.title, url: vid.url })}
                    className="relative aspect-video w-full bg-slate-900 overflow-hidden cursor-pointer border-0 p-0 group"
                  >
                    <img
                      src={vid.thumbnailUrl || product.coverImage}
                      alt={vid.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 opacity-90"
                      referrerPolicy="no-referrer"
                    />
                    <div className="absolute inset-0 bg-black/25 flex items-center justify-center">
                      <span className="w-12 h-12 rounded-full bg-slate-900/80 text-white flex items-center justify-center text-lg shadow-lg group-hover:bg-[#0e4b5d] transition-colors">
                        <FiPlay className="ml-0.5" />
                      </span>
                    </div>
                    {vid.duration && (
                      <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-black/75 text-white text-[10px] font-bold">
                        {vid.duration}
                      </span>
                    )}
                  </button>

                  <div className="p-3 flex items-center gap-2.5 bg-slate-50/70 border-t border-slate-200">
                    <img
                      src={vid.thumbnailUrl || product.coverImage}
                      alt=""
                      className="w-11 h-11 rounded object-cover border border-slate-200 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <Link
                        to={`/products/${vid.linkedProductId || product.id}`}
                        className="text-xs font-bold text-[#0e4b5d] hover:underline no-underline line-clamp-1 block"
                      >
                        {vid.linkedProductTitle || vid.title}
                      </Link>
                      <div className="flex items-center gap-1.5 text-[11px] mt-0.5">
                        <span className="font-bold text-slate-700 inline-flex items-center gap-0.5">
                          {(vid.linkedProductRating || product.rating).toFixed(1)}
                          <FiStar className="fill-amber-400 text-amber-400 text-[10px]" />
                        </span>
                        <span className="font-extrabold text-slate-900">
                          {formatPrice(linkedPrice)}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="p-4 rounded-xl border border-dashed border-slate-300 text-xs text-slate-500 flex items-center gap-2">
            <FiVideo className="text-slate-400 text-base" />
            <span>No video clips added for this product yet.</span>
          </div>
        )}
      </section>

      {/* Inline Video Player Modal */}
      {activeVideo && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setActiveVideo(null)}
        >
          <div
            className="relative w-full max-w-3xl bg-black rounded-2xl overflow-hidden shadow-2xl border border-slate-800"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 bg-slate-900 text-white text-xs font-bold">
              <span>{activeVideo.title}</span>
              <button
                type="button"
                onClick={() => setActiveVideo(null)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer border-0"
              >
                <FiX />
              </button>
            </div>
            <video src={activeVideo.url} controls autoPlay playsInline className="w-full max-h-[75vh]" />
          </div>
        </div>
      )}
    </div>
  );
}
