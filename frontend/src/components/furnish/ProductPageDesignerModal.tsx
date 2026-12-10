import { useState } from "react";
import {
  FiX,
  FiSave,
  FiSend,
  FiShield,
  FiSliders,
  FiPackage,
  FiPlus,
  FiTrash2,
  FiAlertCircle,
} from "react-icons/fi";
import { useFurniture } from "../../Context/useFurniture";
import { useAuth } from "../../Context/AuthContext";
import type { FurnitureProduct } from "../../data/furnitureCatalog";
import {
  canAccountApproveDesign,
  type ProductBundleOffer,
  type ProductPageDesignConfig,
} from "../../../../shared/productDesignAndBundleHelpers";

interface ProductPageDesignerModalProps {
  product: FurnitureProduct;
  isOpen: boolean;
  onClose: () => void;
}

export default function ProductPageDesignerModal({
  product,
  isOpen,
  onClose,
}: ProductPageDesignerModalProps) {
  const { user } = useAuth();
  const {
    approvalSettings,
    saveProductDesignDraft,
    submitProductDesignForApproval,
    approveProductDesign,
    rejectProductDesign,
    formatPrice,
  } = useFurniture();

  const userRole = user?.role || "customer";
  const userEmail = user?.email || "designer@innovistafabriconix.lk";

  const isApprover = canAccountApproveDesign(userRole, userEmail, approvalSettings);

  const existingConfig = product.designConfig;

  // Form State
  const [heroHeadline, setHeroHeadline] = useState(
    existingConfig?.heroHeadline || `Sculptural ${product.name} with Architectural Proportions`
  );
  const [heroSubheadline, setHeroSubheadline] = useState(
    existingConfig?.heroSubheadline || product.description
  );
  const [themeVibe, setThemeVibe] = useState<
    "modern" | "atelier" | "minimalist" | "scandinavian"
  >(existingConfig?.themeVibe || "atelier");
  const [promotionalRibbon, setPromotionalRibbon] = useState(
    existingConfig?.promotionalRibbon || product.tag || "Curated Signature Piece"
  );
  const [customMaterialBadge, setCustomMaterialBadge] = useState(
    existingConfig?.customMaterialBadge || "Solid Kiln-Dried Hardwood & Brushed Metal"
  );

  // Bundle Offer Configuration
  const [bundleEnabled, setBundleEnabled] = useState(
    existingConfig?.bundleOffer?.enabled ?? (product.bundleOffer?.enabled || false)
  );
  const [bundleTitle, setBundleTitle] = useState(
    existingConfig?.bundleOffer?.title || product.bundleOffer?.title || `${product.name} Architectural Suite`
  );
  const [bundlePrice, setBundlePrice] = useState<number>(
    existingConfig?.bundleOffer?.bundlePrice || product.bundleOffer?.bundlePrice || Math.round(product.price * 1.4)
  );
  const [originalBundlePrice, setOriginalBundlePrice] = useState<number>(
    existingConfig?.bundleOffer?.originalBundlePrice || product.bundleOffer?.originalBundlePrice || Math.round(product.price * 1.9)
  );
  const [conditionDescription, setConditionDescription] = useState(
    existingConfig?.bundleOffer?.conditionDescription ||
      product.bundleOffer?.conditionDescription ||
      "Special bundle pricing applies when purchased together with matching companion pieces."
  );
  const [badgeText, setBadgeText] = useState(
    existingConfig?.bundleOffer?.badgeText || product.bundleOffer?.badgeText || "Suite Deal · Save 25%"
  );
  const [includedItems, setIncludedItems] = useState<string[]>(
    existingConfig?.bundleOffer?.includedItems || product.bundleOffer?.includedItems || [
      product.name,
      "Companion Ottoman / Accent Piece",
      "Protective Maintenance Care Kit",
    ]
  );
  const [newItemInput, setNewItemInput] = useState("");

  const [savingNotice, setSavingNotice] = useState("");
  const [rejectionReasonInput, setRejectionReasonInput] = useState("");
  const [showRejectBox, setShowRejectBox] = useState(false);

  if (!isOpen) return null;

  const handleAddItem = () => {
    if (!newItemInput.trim()) return;
    setIncludedItems((prev) => [...prev, newItemInput.trim()]);
    setNewItemInput("");
  };

  const handleRemoveItem = (idx: number) => {
    setIncludedItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const buildPayload = (): ProductPageDesignConfig => {
    const bundleOfferPayload: ProductBundleOffer | null = bundleEnabled
      ? {
          id: existingConfig?.bundleOffer?.id || `bundle-${product.id}`,
          title: bundleTitle,
          includedItems,
          bundlePrice: Number(bundlePrice) || product.price,
          originalBundlePrice: Number(originalBundlePrice) || product.price * 1.5,
          conditionDescription,
          badgeText,
          enabled: true,
        }
      : null;

    return {
      productId: product.id,
      status: existingConfig?.status || "draft",
      designedBy: existingConfig?.designedBy || userEmail,
      designerRole: existingConfig?.designerRole || userRole,
      submittedAt: new Date().toISOString(),
      heroHeadline,
      heroSubheadline,
      themeVibe,
      promotionalRibbon,
      customMaterialBadge,
      bundleOffer: bundleOfferPayload,
      customColors: product.colors,
      videoUrl: product.videoUrl,
      model3dUrl: product.model3dUrl,
    };
  };

  const handleSaveDraft = async () => {
    const payload = buildPayload();
    await saveProductDesignDraft(payload);
    setSavingNotice("Draft saved successfully! (Not yet live)");
    setTimeout(() => {
      setSavingNotice("");
      onClose();
    }, 1400);
  };

  const handleSubmitForApproval = async () => {
    const payload = buildPayload();
    await submitProductDesignForApproval(payload);
    setSavingNotice("Submitted for review! Pending Admin / Designated Approver sign-off.");
    setTimeout(() => {
      setSavingNotice("");
      onClose();
    }, 1800);
  };

  const handleDirectApprove = async () => {
    const payload = buildPayload();
    await submitProductDesignForApproval(payload);
    await approveProductDesign(product.id, userEmail);
    setSavingNotice("Product Page Design Approved & Published Live!");
    setTimeout(() => {
      setSavingNotice("");
      onClose();
    }, 1600);
  };

  const handleReject = async () => {
    if (!rejectionReasonInput.trim()) return;
    await rejectProductDesign(product.id, rejectionReasonInput.trim());
    setSavingNotice("Product Page Design Rejected with notes.");
    setTimeout(() => {
      setSavingNotice("");
      onClose();
    }, 1600);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-white rounded-3xl p-5 sm:p-7 shadow-2xl max-h-[92vh] overflow-y-auto space-y-6 animate-scaleUp border border-slate-100"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-teal-800 bg-teal-50 px-2.5 py-1 rounded-full">
                Product Page Visual Architect
              </span>
              <span
                className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-md ${
                  existingConfig?.status === "published"
                    ? "bg-emerald-100 text-emerald-800"
                    : existingConfig?.status === "pending_approval"
                      ? "bg-amber-100 text-amber-800"
                      : "bg-slate-100 text-slate-700"
                }`}
              >
                Status: {existingConfig?.status || "Standard"}
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-1">
              Design &amp; Bundle: {product.name}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Role: <strong className="text-slate-800">{userRole}</strong> ({userEmail}).
              {!isApprover && " Changes require Admin or Assigned Approver approval before publishing."}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center cursor-pointer transition-colors"
          >
            <FiX className="text-base" />
          </button>
        </div>

        {/* Section 1: Hero Visual Presentation */}
        <div className="space-y-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
            <FiSliders className="text-[#0e4b5d]" />
            <span>Hero Showcase &amp; Story Styling</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Visual Theme Vibe
              </label>
              <select
                value={themeVibe}
                onChange={(e) => setThemeVibe(e.target.value as typeof themeVibe)}
                className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0e4b5d]"
              >
                <option value="atelier">Artisan Atelier (Warm &amp; Rich)</option>
                <option value="modern">Modern Architectural (Deep Cyan &amp; Glass)</option>
                <option value="scandinavian">Nordic Scandinavian (Organic &amp; Light)</option>
                <option value="minimalist">Minimalist Precision (Clean &amp; Sculptural)</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Promotional Ribbon / Tag
              </label>
              <input
                type="text"
                value={promotionalRibbon}
                onChange={(e) => setPromotionalRibbon(e.target.value)}
                placeholder="e.g. Design Award 2026 Winner"
                className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0e4b5d]"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-1">
              Curated Hero Headline
            </label>
            <input
              type="text"
              value={heroHeadline}
              onChange={(e) => setHeroHeadline(e.target.value)}
              placeholder="Headline displayed above showcase image"
              className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0e4b5d]"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-1">
              Designer Story &amp; Vignette Narrative
            </label>
            <textarea
              rows={3}
              value={heroSubheadline}
              onChange={(e) => setHeroSubheadline(e.target.value)}
              placeholder="Explain the ergonomic craft, materials, and spatial harmony..."
              className="w-full p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0e4b5d]"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-1">
              Material &amp; Construction Badge
            </label>
            <input
              type="text"
              value={customMaterialBadge}
              onChange={(e) => setCustomMaterialBadge(e.target.value)}
              placeholder="e.g. Solid Kiln-Dried Ash Wood, Aniline Leather"
              className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0e4b5d]"
            />
          </div>
        </div>

        {/* Section 2: Bundled Products & Conditions Manager */}
        <div className="p-4 sm:p-5 rounded-2xl bg-amber-50/70 border border-amber-200/80 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FiPackage className="text-amber-800 text-lg" />
              <h3 className="text-sm font-bold text-amber-950">
                Bundled Product Offer &amp; Conditions
              </h3>
            </div>
            <label className="flex items-center gap-2 text-xs font-bold text-amber-950 cursor-pointer">
              <input
                type="checkbox"
                checked={bundleEnabled}
                onChange={(e) => setBundleEnabled(e.target.checked)}
                className="w-4 h-4 accent-amber-600 rounded cursor-pointer"
              />
              <span>Enable Bundle Offer</span>
            </label>
          </div>

          {bundleEnabled && (
            <div className="space-y-3 pt-2 border-t border-amber-200/60">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-amber-950 block mb-1">
                    Bundle Title
                  </label>
                  <input
                    type="text"
                    value={bundleTitle}
                    onChange={(e) => setBundleTitle(e.target.value)}
                    placeholder="e.g. Executive Lounge Suite"
                    className="w-full h-9 px-3 rounded-xl bg-white border border-amber-200 text-xs text-slate-800"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-amber-950 block mb-1">
                    Card Ribbon Badge
                  </label>
                  <input
                    type="text"
                    value={badgeText}
                    onChange={(e) => setBadgeText(e.target.value)}
                    placeholder="e.g. Suite Bundle · Save 30%"
                    className="w-full h-9 px-3 rounded-xl bg-white border border-amber-200 text-xs text-slate-800"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-amber-950 block mb-1">
                    Bundle Package Rate (Catalog)
                  </label>
                  <input
                    type="number"
                    value={bundlePrice}
                    onChange={(e) => setBundlePrice(Number(e.target.value))}
                    className="w-full h-9 px-3 rounded-xl bg-white border border-amber-200 text-xs font-bold text-slate-800"
                  />
                  <span className="text-[10px] text-amber-900/80 mt-0.5 block">
                    Shows as: {formatPrice(bundlePrice)}
                  </span>
                </div>
                <div>
                  <label className="text-xs font-semibold text-amber-950 block mb-1">
                    Original Reference Rate (Catalog)
                  </label>
                  <input
                    type="number"
                    value={originalBundlePrice}
                    onChange={(e) => setOriginalBundlePrice(Number(e.target.value))}
                    className="w-full h-9 px-3 rounded-xl bg-white border border-amber-200 text-xs text-slate-800"
                  />
                  <span className="text-[10px] text-amber-900/80 mt-0.5 block">
                    Original: {formatPrice(originalBundlePrice)}
                  </span>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-amber-950 block mb-1">
                  Bundle Condition &amp; Eligibility
                </label>
                <textarea
                  rows={2}
                  value={conditionDescription}
                  onChange={(e) => setConditionDescription(e.target.value)}
                  placeholder="e.g. Offer applies when purchased together with matching Ottoman."
                  className="w-full p-2.5 rounded-xl bg-white border border-amber-200 text-xs text-slate-800"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-amber-950 block mb-1">
                  Included Items in this Bundle:
                </label>
                <div className="space-y-1.5 mb-2">
                  {includedItems.map((item, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between gap-2 p-1.5 bg-white rounded-lg border border-amber-200/60 text-xs"
                    >
                      <span className="text-slate-800 font-medium">✓ {item}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(idx)}
                        className="text-slate-400 hover:text-red-500 cursor-pointer"
                      >
                        <FiTrash2 />
                      </button>
                    </div>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newItemInput}
                    onChange={(e) => setNewItemInput(e.target.value)}
                    placeholder="Add item (e.g. Ottoman, Throw pillow, Care kit)"
                    className="flex-1 h-8 px-2.5 rounded-lg bg-white border border-amber-200 text-xs text-slate-800"
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddItem();
                      }
                    }}
                  />
                  <button
                    type="button"
                    onClick={handleAddItem}
                    className="px-3 py-1 bg-amber-800 hover:bg-amber-900 text-white rounded-lg text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <FiPlus />
                    <span>Add</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Rejection input box if opened */}
        {showRejectBox && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 space-y-2">
            <label className="text-xs font-bold text-rose-900 flex items-center gap-1">
              <FiAlertCircle />
              <span>Feedback / Reason for Rejection:</span>
            </label>
            <textarea
              rows={2}
              value={rejectionReasonInput}
              onChange={(e) => setRejectionReasonInput(e.target.value)}
              placeholder="Provide specific design or pricing guidance for the designer..."
              className="w-full p-2.5 rounded-xl bg-white border border-rose-300 text-xs text-slate-800"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowRejectBox(false)}
                className="px-3 py-1.5 text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleReject}
                className="px-4 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
              >
                Confirm Rejection
              </button>
            </div>
          </div>
        )}

        {/* Notice banner */}
        {savingNotice && (
          <div className="p-3 rounded-xl bg-teal-50 border border-teal-200 text-teal-900 text-xs font-bold text-center">
            {savingNotice}
          </div>
        )}

        {/* Footer Actions */}
        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleSaveDraft}
            className="px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <FiSave />
            <span>Save Draft</span>
          </button>

          <div className="flex items-center gap-2">
            {isApprover ? (
              <>
                <button
                  type="button"
                  onClick={() => setShowRejectBox((prev) => !prev)}
                  className="px-4 py-2.5 rounded-xl border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-bold cursor-pointer"
                >
                  Reject...
                </button>
                <button
                  type="button"
                  onClick={handleDirectApprove}
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow-md"
                >
                  <FiShield />
                  <span>Approve &amp; Publish Live</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={handleSubmitForApproval}
                className="px-5 py-2.5 rounded-xl bg-[#0e4b5d] hover:bg-[#09323e] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow-md"
              >
                <FiSend />
                <span>Submit for Admin Approval</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
