import { useEffect, useState } from "react";
import { App as AntdApp } from "antd";
import {
  PROMO_BADGE_PALETTES,
  PROMO_CARDS_UPDATED_EVENT,
  STANDARD_DELIVERY_FEE_LKR,
  normalizePromoOfferItem,
  type PromoClaimMode,
  type PromoOfferItem,
  type PromoRuleType,
} from "../../../shared/promoHelpers";
import { formatRoleLabel, isAdminPublisherRole } from "../../../shared/roleHelpers";
import { formatLkr } from "../../../shared/currencyHelpers";
import { useAuth } from "../Context/AuthContext";
import { authFetch } from "../utils/adminPortalHelpers";
import { AD_APPROVALS_UPDATED_EVENT } from "./AdApprovalQueuePanel";
import { Button, Modal } from "./designSystem";

export interface ProductPromoScope {
  productId?: string;
  productName?: string;
  category?: string;
}

interface PromoCardSetupModalProps {
  open: boolean;
  onClose: () => void;
  editingCard?: PromoOfferItem | null;
  defaultProductScope?: ProductPromoScope | null;
  onSaved?: (result: { requiresApproval: boolean; message: string }) => void;
}

const ACCOUNT_ROLE_OPTIONS = [
  { id: "architect", label: "Architect" },
  { id: "designer", label: "Interior Designer" },
  { id: "corporate", label: "Corporate Client" },
  { id: "contractor", label: "Contractor" },
  { id: "hotel", label: "Hospitality / Hotel" },
  { id: "wholesaler", label: "Wholesaler" },
];

const toDateInput = (isoOrLabel?: string, fallbackDaysOffset = 0): string => {
  const clean = isoOrLabel?.trim();
  if (clean && /^\d{4}-\d{2}-\d{2}/.test(clean)) {
    return clean.slice(0, 10);
  }
  const parsed = clean ? Date.parse(clean) : NaN;
  if (Number.isFinite(parsed)) {
    return new Date(parsed).toISOString().slice(0, 10);
  }
  const d = new Date(Date.now() + fallbackDaysOffset * 86400_000);
  return d.toISOString().slice(0, 10);
};

const toSafeBoundaryIso = (
  dateStr: string,
  endOfDay: boolean,
  fallbackDaysOffset: number
): string => {
  const clean = dateStr.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    const dt = new Date(`${clean}T${endOfDay ? "23:59:59.000Z" : "00:00:00.000Z"}`);
    if (Number.isFinite(dt.getTime())) {
      return dt.toISOString();
    }
  }
  return new Date(Date.now() + fallbackDaysOffset * 86400_000).toISOString();
};

export default function PromoCardSetupModal({
  open,
  onClose,
  editingCard,
  defaultProductScope,
  onSaved,
}: PromoCardSetupModalProps) {
  const { message } = AntdApp.useApp();
  const { user } = useAuth();
  const isAdmin = isAdminPublisherRole(user?.role);

  const [saving, setSaving] = useState(false);
  const [claimMode, setClaimMode] = useState<PromoClaimMode>("AUTOMATIC");
  const [ruleType, setRuleType] = useState<PromoRuleType>("ITEM");
  const [code, setCode] = useState("");
  const [title, setTitle] = useState("");
  const [badge, setBadge] = useState("Specific Items");
  const [badgeType, setBadgeType] = useState<PromoOfferItem["badgeType"]>("featured");
  const [discountType, setDiscountType] = useState<PromoOfferItem["discountType"]>("PERCENTAGE");
  const [discountValue, setDiscountValue] = useState<number>(15);
  const [minSpendLkr, setMinSpendLkr] = useState<number>(25000);
  const [validFromDate, setValidFromDate] = useState<string>(() => toDateInput(undefined, 0));
  const [validUntilDate, setValidUntilDate] = useState<string>(() => toDateInput(undefined, 90));
  const [eligibleCategoryLabel, setEligibleCategoryLabel] = useState("Showroom Items");
  const [categoriesCsv, setCategoriesCsv] = useState("");
  const [productIdsCsv, setProductIdsCsv] = useState("");
  const [selectedRoles, setSelectedRoles] = useState<string[]>([]);
  const [perUserLimit, setPerUserLimit] = useState<number>(5);
  const [dealRoute, setDealRoute] = useState("/shop");
  const [description, setDescription] = useState("");
  const [isActive, setIsActive] = useState(true);

  useEffect(() => {
    if (!open) return;
    if (editingCard) {
      setClaimMode(editingCard.claimMode);
      setRuleType(editingCard.ruleType);
      setCode(editingCard.code);
      setTitle(editingCard.title);
      setBadge(editingCard.badge);
      setBadgeType(editingCard.badgeType);
      setDiscountType(editingCard.discountType);
      setDiscountValue(editingCard.discountValue);
      setMinSpendLkr(editingCard.minSpendLkr);
      setValidFromDate(toDateInput(editingCard.validFrom, 0));
      setValidUntilDate(toDateInput(editingCard.validUntil, 365));
      setEligibleCategoryLabel(editingCard.eligibleCategory || "All Furniture");
      setCategoriesCsv((editingCard.eligibleItemCategories || []).join(", "));
      setProductIdsCsv((editingCard.eligibleProductIds || []).join(", "));
      setSelectedRoles(editingCard.eligibleAccountRoles || []);
      setPerUserLimit(editingCard.perUserLimit || 5);
      setDealRoute(editingCard.dealRoute || "/shop");
      setDescription(editingCard.description || "");
      setIsActive(editingCard.isActive !== false);
      return;
    }

    const scopedName = defaultProductScope?.productName?.trim();
    const scopedCat = defaultProductScope?.category?.trim();
    const scopedId = defaultProductScope?.productId?.trim();
    const slugCode = (scopedCat || scopedName || "SHOWROOM")
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, "")
      .slice(0, 8);

    setClaimMode("AUTOMATIC");
    setRuleType(scopedName || scopedCat || scopedId ? "ITEM" : "TIMEFRAME");
    setCode(`AUTO-${slugCode || "LKR"}15`);
    setTitle(scopedName ? `${scopedName} Privilege` : "Seasonal LKR Showroom Offer");
    setBadge(scopedName ? "Item Promo" : "Seasonal Offer");
    setBadgeType("featured");
    setDiscountType("PERCENTAGE");
    setDiscountValue(15);
    setMinSpendLkr(25000);
    setValidFromDate(toDateInput(undefined, 0));
    setValidUntilDate(toDateInput(undefined, 90));
    setEligibleCategoryLabel(scopedName || scopedCat || "All Furniture Collections");
    setCategoriesCsv(scopedCat ? scopedCat.toLowerCase() : "");
    setProductIdsCsv(scopedId || "");
    setSelectedRoles([]);
    setPerUserLimit(99);
    setDealRoute("/shop");
    setDescription("");
    setIsActive(true);
  }, [open, editingCard, defaultProductScope]);

  const toggleRole = (roleId: string) => {
    setSelectedRoles((prev) =>
      prev.includes(roleId) ? prev.filter((r) => r !== roleId) : [...prev, roleId]
    );
  };

  const previewDiscountText =
    discountType === "PERCENTAGE"
      ? `${discountValue}%`
      : discountType === "FREE_DELIVERY"
      ? "FREE"
      : formatLkr(discountValue);
  const previewSuffixText =
    discountType === "FREE_DELIVERY"
      ? "DELIVERY"
      : claimMode === "AUTOMATIC"
      ? "AUTO OFF"
      : "OFF";

  const handleSave = async () => {
    if (!title.trim()) {
      message.warning("Please enter a promo card title.");
      return;
    }
    if (!code.trim()) {
      message.warning("Please enter a promo code (e.g. AUTO-DOOR15 or LOUNGE25K).");
      return;
    }

    const categoriesArr = categoriesCsv
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    const productIdsArr = productIdsCsv
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const validFromIso = toSafeBoundaryIso(validFromDate, false, 0);
    const validUntilIso = toSafeBoundaryIso(validUntilDate, true, 90);
    if (Date.parse(validUntilIso) < Date.parse(validFromIso)) {
      message.warning("Valid Until date must be on or after Valid From date.");
      return;
    }

    const normalized = normalizePromoOfferItem({
      id: editingCard?.id,
      code: code.trim().toUpperCase(),
      claimMode,
      ruleType,
      badge: badge.trim() || (claimMode === "AUTOMATIC" ? "Auto Promo" : "Claim Card"),
      badgeType,
      title: title.trim(),
      discountDisplay: previewDiscountText,
      discountSuffix: previewSuffixText,
      discountType,
      discountValue:
        discountType === "FREE_DELIVERY"
          ? STANDARD_DELIVERY_FEE_LKR
          : Math.max(1, Number(discountValue) || 0),
      conditionSnippet: `${claimMode === "AUTOMATIC" ? "Auto-applies" : "Sign in & claim"} · Min ${formatLkr(minSpendLkr)}`,
      description:
        description.trim() ||
        `${previewDiscountText} ${previewSuffixText} on ${eligibleCategoryLabel || "eligible orders"} (Min ${formatLkr(minSpendLkr)}).`,
      minSpendLkr: Math.max(0, Math.round(Number(minSpendLkr) || 0)),
      validFrom: validFromIso,
      validUntil: validUntilIso,
      eligibleCategory: eligibleCategoryLabel.trim() || "Eligible Collections",
      eligibleItemCategories: categoriesArr,
      eligibleProductIds: productIdsArr,
      eligibleAccountRoles: selectedRoles,
      perUserLimit: Math.max(1, Math.round(Number(perUserLimit) || 1)),
      tradeOnly: ruleType === "ACCOUNT_TYPE" && selectedRoles.length > 0,
      dealRoute: dealRoute.trim() || "/shop",
      isActive,
      palette: PROMO_BADGE_PALETTES[badgeType],
    });

    const payload = {
      ...normalized,
      eligibleItemCategories: categoriesArr,
      eligibleProductIds: productIdsArr,
      eligibleAccountRoles: selectedRoles,
    };

    try {
      setSaving(true);
      const endpoint = editingCard
        ? `/api/v1/commerce/promo-cards/${encodeURIComponent(editingCard.id)}`
        : "/api/v1/commerce/promo-cards";
      const res = await authFetch(endpoint, {
        method: editingCard ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as {
        requiresApproval?: boolean;
        message?: string;
      };

      if (res.status === 202 || data?.requiresApproval) {
        const msg =
          data?.message ||
          "Promo card submitted for Administrator approval. It will sync live once approved.";
        window.dispatchEvent(new CustomEvent(AD_APPROVALS_UPDATED_EVENT));
        message.info(msg);
        onSaved?.({ requiresApproval: true, message: msg });
        onClose();
        return;
      }

      if (!res.ok) {
        message.error(data?.message || "Failed to save promo card.");
        return;
      }

      const successMsg =
        data?.message ||
        (editingCard ? "Promo card updated live in LKR." : "Promo card published live in LKR.");
      window.dispatchEvent(new CustomEvent(PROMO_CARDS_UPDATED_EVENT));
      message.success(successMsg);
      onSaved?.({ requiresApproval: false, message: successMsg });
      onClose();
    } catch {
      message.error("Network error saving promo card.");
    } finally {
      setSaving(false);
    }
  };

  const previewGrad = PROMO_BADGE_PALETTES[badgeType].bodyGradient;

  return (
    <Modal
      open={open}
      onClose={onClose}
      maxWidth="lg"
      zIndexClass="z-[1100]"
      title={
        editingCard
          ? isAdmin
            ? `Edit Live Promo Card (${editingCard.code})`
            : `Submit Promo Card Update (${editingCard.code})`
          : isAdmin
          ? "Create & Publish LKR Promo Card"
          : `Submit LKR Promo Card (${formatRoleLabel(user?.role)})`
      }
      subtitle={
        isAdmin
          ? "Publishes immediately to Home, Deals, Shopping Bag, and Checkout (strictly LKR)."
          : "Queued for Administrator approval — goes live automatically across Storefront & Checkout once approved."
      }
      footer={
        <div className="flex items-center justify-end gap-2 w-full">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" loading={saving} onClick={() => void handleSave()}>
            {isAdmin ? "Save & Publish Live" : "Submit for Admin Approval"}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-3.5 text-xs">
        {/* Live Mini Ticket Preview */}
        <div
          className={`rounded-xl p-2.5 bg-gradient-to-r ${previewGrad} text-white flex items-center justify-between gap-3 shadow-xs`}
        >
          <div className="min-w-0">
            <span className="text-[9px] font-bold uppercase tracking-wider text-white/85 block">
              {badge || "Promo"} · {claimMode === "AUTOMATIC" ? "AUTO APPLY" : "SIGN IN & CLAIM"}
            </span>
            <span className="text-sm font-black block truncate">
              {previewDiscountText} {previewSuffixText} — {title || "Promo Title"}
            </span>
            <span className="text-[10px] text-white/85 font-mono block">
              Code: {(code || "AUTO").toUpperCase()} · Min: {formatLkr(minSpendLkr)}
            </span>
          </div>
          <span className="px-2 py-0.5 rounded bg-white/25 text-[10px] font-bold uppercase shrink-0">
            {ruleType.replace(/_/g, " ")}
          </span>
        </div>

        {/* Claim Mode & Rule Type */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Claim Behavior
            </label>
            <select
              value={claimMode}
              onChange={(e) => {
                const mode = e.target.value as PromoClaimMode;
                setClaimMode(mode);
                if (mode === "CLAIMABLE" && ruleType !== "ITEM" && ruleType !== "ACCOUNT_TYPE") {
                  setRuleType("WALLET_VOUCHER");
                }
              }}
              className="w-full p-2 rounded-xl border border-slate-200 bg-white"
            >
              <option value="AUTOMATIC">Automatic (No Claim Needed — Auto-Applied)</option>
              <option value="CLAIMABLE">Claimable Wallet Card (Sign In &amp; Claim First)</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Rule Target / Trigger
            </label>
            <select
              value={ruleType}
              onChange={(e) => setRuleType(e.target.value as PromoRuleType)}
              className="w-full p-2 rounded-xl border border-slate-200 bg-white"
            >
              <option value="ITEM">Specific Items / Categories</option>
              <option value="TIMEFRAME">Promotional Timeframe Window</option>
              <option value="ACCOUNT_TYPE">Customer Account Tier / Role</option>
              <option value="SPEND_THRESHOLD">Minimum Spend Threshold / Free Delivery</option>
              <option value="WALLET_VOUCHER">Claimable Wallet Voucher</option>
            </select>
          </div>
        </div>

        {/* Title & Code */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Card Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Dining Chairs Monsoon Promo"
              className="w-full p-2 rounded-xl border border-slate-200 bg-white"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Promo Code</label>
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="e.g. AUTO-CHAIR15"
              className="w-full p-2 rounded-xl border border-slate-200 bg-white font-mono uppercase"
            />
          </div>
        </div>

        {/* Discount & Minimum Spend (LKR) */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Discount Type</label>
            <select
              value={discountType}
              onChange={(e) =>
                setDiscountType(e.target.value as PromoOfferItem["discountType"])
              }
              className="w-full p-2 rounded-xl border border-slate-200 bg-white"
            >
              <option value="PERCENTAGE">Percentage (%)</option>
              <option value="FIXED">Fixed Amount (LKR)</option>
              <option value="FREE_DELIVERY">Free Delivery Waiver (LKR)</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              {discountType === "PERCENTAGE"
                ? "Discount (%)"
                : discountType === "FREE_DELIVERY"
                ? "Delivery Value (LKR)"
                : "Discount Value (LKR)"}
            </label>
            <input
              type="number"
              min={1}
              value={discountType === "FREE_DELIVERY" ? STANDARD_DELIVERY_FEE_LKR : discountValue}
              disabled={discountType === "FREE_DELIVERY"}
              onChange={(e) => setDiscountValue(Number(e.target.value))}
              className="w-full p-2 rounded-xl border border-slate-200 bg-white"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Min Order Spend (LKR)
            </label>
            <input
              type="number"
              min={0}
              step={500}
              value={minSpendLkr}
              onChange={(e) => setMinSpendLkr(Number(e.target.value))}
              className="w-full p-2 rounded-xl border border-slate-200 bg-white"
            />
          </div>
        </div>

        {/* Item & Category Targeting */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Target Item Categories (comma-separated)
            </label>
            <input
              type="text"
              value={categoriesCsv}
              onChange={(e) => setCategoriesCsv(e.target.value)}
              placeholder="e.g. chair, sofa, seating, door"
              className="w-full p-2 rounded-xl border border-slate-200 bg-white"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Specific Product IDs (optional, comma-separated)
            </label>
            <input
              type="text"
              value={productIdsCsv}
              onChange={(e) => setProductIdsCsv(e.target.value)}
              placeholder="e.g. irul-chair, 101"
              className="w-full p-2 rounded-xl border border-slate-200 bg-white font-mono"
            />
          </div>
        </div>

        {/* Timeframe Dates */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Valid From</label>
            <input
              type="date"
              value={validFromDate}
              onChange={(e) => setValidFromDate(e.target.value)}
              className="w-full p-2 rounded-xl border border-slate-200 bg-white"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Valid Until</label>
            <input
              type="date"
              value={validUntilDate}
              onChange={(e) => setValidUntilDate(e.target.value)}
              className="w-full p-2 rounded-xl border border-slate-200 bg-white"
            />
          </div>
        </div>

        {/* Account Tier Targeting */}
        <div>
          <label className="block font-semibold text-slate-700 mb-1">
            Eligible Account Types (leave unchecked for all visitors &amp; customers)
          </label>
          <div className="flex flex-wrap gap-2">
            {ACCOUNT_ROLE_OPTIONS.map((role) => {
              const checked = selectedRoles.includes(role.id);
              return (
                <button
                  key={role.id}
                  type="button"
                  onClick={() => toggleRole(role.id)}
                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors ${
                    checked
                      ? "bg-[#0e4b5d] text-white border-[#0e4b5d]"
                      : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  {role.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Badge, Theme, Display Scope, Per-User Limit */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Badge Label</label>
            <input
              type="text"
              value={badge}
              onChange={(e) => setBadge(e.target.value)}
              placeholder="Specific Items"
              className="w-full p-2 rounded-xl border border-slate-200 bg-white"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Card Theme</label>
            <select
              value={badgeType}
              onChange={(e) =>
                setBadgeType(e.target.value as PromoOfferItem["badgeType"])
              }
              className="w-full p-2 rounded-xl border border-slate-200 bg-white"
            >
              <option value="featured">Teal / Cyan</option>
              <option value="bundle">Emerald Green</option>
              <option value="trade">Amber Orange</option>
              <option value="shipping">Indigo Blue</option>
              <option value="welcome">Warm Gold</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Scope Label / Route</label>
            <div className="flex gap-1.5">
              <input
                type="text"
                value={eligibleCategoryLabel}
                onChange={(e) => setEligibleCategoryLabel(e.target.value)}
                placeholder="Chairs & Sofas"
                className="w-full p-2 rounded-xl border border-slate-200 bg-white"
              />
              <input
                type="number"
                min={1}
                value={perUserLimit}
                onChange={(e) => setPerUserLimit(Number(e.target.value))}
                title="Redemption limit per customer"
                className="w-16 p-2 rounded-xl border border-slate-200 bg-white text-center"
              />
            </div>
          </div>
        </div>

        <div>
          <label className="block font-semibold text-slate-700 mb-1">Description (LKR Terms)</label>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Auto-generated if left blank"
            className="w-full p-2 rounded-xl border border-slate-200 bg-white"
          />
        </div>

        <label className="inline-flex items-center gap-2 font-semibold text-slate-700 pt-1 cursor-pointer">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
          />
          <span>Active on storefront once approved/published</span>
        </label>
      </div>
    </Modal>
  );
}
