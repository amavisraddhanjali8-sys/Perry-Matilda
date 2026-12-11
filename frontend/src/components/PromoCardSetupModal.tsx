import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { App as AntdApp } from "antd";
import { FiAlertTriangle, FiTrash2 } from "react-icons/fi";
import {
  PROMO_BADGE_PALETTES,
  PROMO_CARDS_UPDATED_EVENT,
  STANDARD_DELIVERY_FEE_LKR,
  normalizePromoOfferItem,
  type PromoClaimMode,
  type PromoOfferItem,
  type PromoRuleType,
} from "../../../shared/promoHelpers";
import {
  formatRoleLabel,
  isAdminPublisherRole,
  isOperatorRole,
} from "../../../shared/roleHelpers";
import { formatLkr } from "../../../shared/currencyHelpers";
import { useAuth } from "../Context/AuthContext";
import { useFurniture } from "../Context/useFurniture";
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

const QUICK_CATEGORY_CHIPS = [
  "chair",
  "sofa",
  "lounge",
  "seating",
  "living-room",
  "accent-chair",
  "armchair",
  "sectional",
];

const formatLocalDateYmd = (d: Date): string => {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const toDateInput = (isoOrLabel?: string, fallbackDaysOffset = 0): string => {
  const clean = isoOrLabel?.trim();
  if (clean && /^\d{4}-\d{2}-\d{2}/.test(clean)) {
    return clean.slice(0, 10);
  }
  const parsed = clean ? Date.parse(clean) : NaN;
  if (Number.isFinite(parsed)) {
    return formatLocalDateYmd(new Date(parsed));
  }
  const d = new Date(Date.now() + fallbackDaysOffset * 86400_000);
  return formatLocalDateYmd(d);
};

const toSafeBoundaryIso = (
  dateStr: string,
  endOfDay: boolean,
  fallbackDaysOffset: number
): string => {
  const clean = dateStr.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    const dt = new Date(`${clean}T${endOfDay ? "23:59:59.999" : "00:00:00.000"}`);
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
  const navigate = useNavigate();
  const { user } = useAuth();
  const { products, designProducts } = useFurniture();
  const isAdmin = isAdminPublisherRole(user?.role);
  const isOperator = isOperatorRole(user?.role);

  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [authErrorMsg, setAuthErrorMsg] = useState<string>("");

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
  const [productPickerQuery, setProductPickerQuery] = useState("");
  const [selectedRoles, setSelectedRoles] = useState<string[]>([]);
  const [perUserLimit, setPerUserLimit] = useState<number>(5);
  const [dealRoute, setDealRoute] = useState("/shop");
  const [dealLabel, setDealLabel] = useState("");
  const [barcodeNumber, setBarcodeNumber] = useState("");
  const [description, setDescription] = useState("");
  const [autoDescription, setAutoDescription] = useState(true);
  const [termsText, setTermsText] = useState("");
  const [isActive, setIsActive] = useState(true);

  useEffect(() => {
    if (!open) return;
    setConfirmDelete(false);
    setDeleting(false);
    setAuthErrorMsg("");
    setProductPickerQuery("");

    if (editingCard) {
      setClaimMode(editingCard.claimMode);
      setRuleType(editingCard.ruleType);
      setCode(editingCard.code);
      setTitle(editingCard.title);
      setBadge(editingCard.badge);
      setBadgeType(editingCard.badgeType);
      setDiscountType(editingCard.discountType);
      setDiscountValue(
        editingCard.discountType === "FREE_DELIVERY"
          ? STANDARD_DELIVERY_FEE_LKR
          : Number(editingCard.discountValue) || 15
      );
      setMinSpendLkr(editingCard.minSpendLkr);
      setValidFromDate(toDateInput(editingCard.validFrom, 0));
      setValidUntilDate(toDateInput(editingCard.validUntil, 365));
      setEligibleCategoryLabel(editingCard.eligibleCategory || "All Furniture");
      setCategoriesCsv((editingCard.eligibleItemCategories || []).join(", "));
      setProductIdsCsv((editingCard.eligibleProductIds || []).join(", "));
      setSelectedRoles(editingCard.eligibleAccountRoles || []);
      setPerUserLimit(editingCard.perUserLimit || 5);
      setDealRoute(editingCard.dealRoute || "/shop");
      setDealLabel(editingCard.dealLabel || editingCard.title || "");
      setBarcodeNumber(editingCard.barcodeNumber || "");
      setDescription(editingCard.description || "");
      setAutoDescription(!editingCard.description);
      setTermsText(Array.isArray(editingCard.terms) ? editingCard.terms.join("\n") : "");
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
    setTitle(scopedName ? `${scopedName} Offer` : "Seasonal Showroom Offer");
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
    setDealLabel(scopedName ? `${scopedName} Offer` : "Explore Collection");
    setBarcodeNumber("");
    setDescription("");
    setAutoDescription(true);
    setTermsText("");
    setIsActive(true);
  }, [open, editingCard, defaultProductScope]);

  const toggleRole = (roleId: string) => {
    setSelectedRoles((prev) =>
      prev.includes(roleId) ? prev.filter((r) => r !== roleId) : [...prev, roleId]
    );
  };

  const activeCategories = useMemo(
    () =>
      categoriesCsv
        .split(",")
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean),
    [categoriesCsv]
  );

  const activeProductIds = useMemo(
    () =>
      productIdsCsv
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    [productIdsCsv]
  );

  const toggleCategoryChip = (cat: string) => {
    const clean = cat.toLowerCase();
    const next = activeCategories.includes(clean)
      ? activeCategories.filter((c) => c !== clean)
      : [...activeCategories, clean];
    setCategoriesCsv(next.join(", "));
  };

  const toggleProductIdChip = (pid: string) => {
    const next = activeProductIds.includes(pid)
      ? activeProductIds.filter((p) => p !== pid)
      : [...activeProductIds, pid];
    setProductIdsCsv(next.join(", "));
  };

  const searchableProducts = useMemo(() => {
    const items: Array<{ id: string; label: string }> = [
      ...products.map((p) => ({ id: String(p.id), label: `${p.name} (${p.id})` })),
      ...designProducts.map((d) => ({
        id: String(d.id),
        label: `${d.title || d.name || `Design ${d.id}`} (${d.id})`,
      })),
    ];
    const q = productPickerQuery.trim().toLowerCase();
    if (!q) return items.slice(0, 8);
    return items.filter(
      (item) =>
        item.id.toLowerCase().includes(q) || item.label.toLowerCase().includes(q)
    ).slice(0, 12);
  }, [products, designProducts, productPickerQuery]);

  const safeDiscountValue =
    discountType === "PERCENTAGE"
      ? Math.min(95, Math.max(1, Math.round(Number(discountValue) || 15)))
      : discountType === "FREE_DELIVERY"
      ? STANDARD_DELIVERY_FEE_LKR
      : Math.max(100, Math.round(Number(discountValue) || 5000));

  const previewDiscountText =
    discountType === "PERCENTAGE"
      ? `${safeDiscountValue}%`
      : discountType === "FREE_DELIVERY"
      ? "FREE"
      : formatLkr(safeDiscountValue);
  const previewSuffixText =
    discountType === "FREE_DELIVERY"
      ? "DELIVERY"
      : claimMode === "AUTOMATIC"
      ? "AUTO OFF"
      : "OFF";

  const generatedDescription = `${previewDiscountText} ${previewSuffixText} on ${
    eligibleCategoryLabel.trim() || "eligible orders"
  } (Min ${formatLkr(Math.max(0, Number(minSpendLkr) || 0))}).`;

  const handleDiscountTypeChange = (nextType: PromoOfferItem["discountType"]) => {
    setDiscountType(nextType);
    if (nextType === "PERCENTAGE") {
      setDiscountValue((prev) => (prev > 95 || prev < 1 ? 15 : Math.round(prev)));
    } else if (nextType === "FIXED") {
      setDiscountValue((prev) => (prev < 100 ? 5000 : Math.round(prev)));
    } else {
      setDiscountValue(STANDARD_DELIVERY_FEE_LKR);
    }
  };

  const broadcastSync = () => {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("innovista-api-cache-clear"));
      window.dispatchEvent(new CustomEvent(PROMO_CARDS_UPDATED_EVENT));
    }
  };

  const handleSave = async () => {
    setAuthErrorMsg("");
    if (!title.trim()) {
      message.warning("Please enter a promo card title.");
      return;
    }
    if (!code.trim()) {
      message.warning("Please enter a promo code (e.g. AUTO-DOOR15 or LOUNGE25K).");
      return;
    }
    if (discountType === "PERCENTAGE" && (Number(discountValue) < 1 || Number(discountValue) > 95)) {
      message.warning("Percentage discount must be between 1% and 95%.");
      return;
    }
    if (discountType === "FIXED" && Number(discountValue) < 100) {
      message.warning("Fixed LKR discount must be at least LKR 100.");
      return;
    }

    const parsedTerms = termsText
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);

    const validFromIso = toSafeBoundaryIso(validFromDate, false, 0);
    const validUntilIso = toSafeBoundaryIso(validUntilDate, true, 90);
    if (Date.parse(validUntilIso) < Date.parse(validFromIso)) {
      message.warning("Valid Until date must be on or after Valid From date.");
      return;
    }

    const finalDescription = autoDescription
      ? generatedDescription
      : description.trim() || generatedDescription;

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
      discountValue: safeDiscountValue,
      conditionSnippet: `${claimMode === "AUTOMATIC" ? "Auto-applies" : "Sign in & claim"} · Min ${formatLkr(minSpendLkr)}`,
      description: finalDescription,
      minSpendLkr: Math.max(0, Math.round(Number(minSpendLkr) || 0)),
      validFrom: validFromIso,
      validUntil: validUntilIso,
      eligibleCategory: eligibleCategoryLabel.trim() || "Eligible Collections",
      eligibleItemCategories: activeCategories,
      eligibleProductIds: activeProductIds,
      eligibleAccountRoles: selectedRoles,
      barcodeNumber: barcodeNumber.trim() || editingCard?.barcodeNumber,
      perUserLimit: Math.max(1, Math.round(Number(perUserLimit) || 1)),
      tradeOnly: ruleType === "ACCOUNT_TYPE" && selectedRoles.length > 0,
      dealRoute: dealRoute.trim() || "/shop",
      dealLabel: dealLabel.trim() || title.trim(),
      isActive,
      createdByRole: editingCard?.createdByRole,
      createdByEmail: editingCard?.createdByEmail,
      terms:
        parsedTerms.length > 0
          ? parsedTerms
          : undefined,
      palette: PROMO_BADGE_PALETTES[badgeType],
    });

    const payload = {
      ...normalized,
      eligibleItemCategories: activeCategories,
      eligibleProductIds: activeProductIds,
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

      if (res.status === 401 || res.status === 403) {
        const errText =
          data?.message || "Please sign in with an Administrator or Staff account to publish promo card changes.";
        setAuthErrorMsg(errText);
        message.error(errText);
        return;
      }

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
        (editingCard ? "Promo card updated live." : "Promo card published live.");
      broadcastSync();
      message.success(successMsg);
      onSaved?.({ requiresApproval: false, message: successMsg });
      onClose();
    } catch {
      message.error("Network error saving promo card.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!editingCard) return;
    setAuthErrorMsg("");
    try {
      setDeleting(true);
      const res = await authFetch(
        `/api/v1/commerce/promo-cards/${encodeURIComponent(editingCard.id)}`,
        { method: "DELETE" }
      );
      const data = (await res.json().catch(() => ({}))) as {
        requiresApproval?: boolean;
        message?: string;
      };

      if (res.status === 401 || res.status === 403) {
        const errText =
          data?.message || "Please sign in with an Administrator or Staff account to delete promo cards.";
        setAuthErrorMsg(errText);
        message.error(errText);
        return;
      }

      if (res.status === 202 || data?.requiresApproval) {
        const msg =
          data?.message ||
          "Promo card deletion submitted for Administrator approval.";
        window.dispatchEvent(new CustomEvent(AD_APPROVALS_UPDATED_EVENT));
        message.info(msg);
        onSaved?.({ requiresApproval: true, message: msg });
        onClose();
        return;
      }

      if (!res.ok) {
        message.error(data?.message || "Failed to delete promo card.");
        return;
      }

      const successMsg = data?.message || `Promo card "${editingCard.code}" deleted live.`;
      broadcastSync();
      message.success(successMsg);
      onSaved?.({ requiresApproval: false, message: successMsg });
      onClose();
    } catch {
      message.error("Network error deleting promo card.");
    } finally {
      setDeleting(false);
      setConfirmDelete(false);
    }
  };

  const previewGrad = PROMO_BADGE_PALETTES[badgeType].bodyGradient;

  return (
    <Modal
      open={open}
      onClose={onClose}
      maxWidth="lg"
      zIndexClass="z-[1250]"
      title={
        editingCard
          ? isAdmin
            ? `Edit Live Promo Card (${editingCard.code})`
            : `Edit Promo Card (${editingCard.code})`
          : isAdmin
          ? "Create & Publish LKR Promo Card"
          : `Create LKR Promo Card (${formatRoleLabel(user?.role)})`
      }
      subtitle={
        isAdmin
          ? "Updates immediately on Home, Deals, Shopping Bag, and Checkout."
          : "Queued for Admin approval once submitted (requires signed-in staff/admin session)."
      }
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2 w-full">
          <div>
            {editingCard &&
              (!confirmDelete ? (
                <Button
                  variant="outline"
                  onClick={() => setConfirmDelete(true)}
                  className="border-rose-200 text-rose-700 hover:bg-rose-50"
                >
                  <FiTrash2 className="w-3.5 h-3.5 mr-1" />
                  {isAdmin ? "Delete Card" : "Request Delete"}
                </Button>
              ) : (
                <div className="flex items-center gap-1.5">
                  <Button
                    variant="danger"
                    loading={deleting}
                    onClick={() => void handleDelete()}
                  >
                    Confirm Delete ({editingCard.code})
                  </Button>
                  <Button variant="outline" onClick={() => setConfirmDelete(false)}>
                    Keep
                  </Button>
                </div>
              ))}
          </div>

          <div className="flex items-center gap-2 ml-auto">
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button variant="primary" loading={saving} onClick={() => void handleSave()}>
              {isAdmin ? "Save & Publish Live" : "Save Promo Card"}
            </Button>
          </div>
        </div>
      }
    >
      <div className="flex flex-col gap-3.5 text-xs">
        {(!isOperator || authErrorMsg) && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 flex flex-wrap items-center justify-between gap-2 text-amber-950">
            <div className="flex items-center gap-2">
              <FiAlertTriangle className="text-amber-700 shrink-0 w-4 h-4" />
              <span>
                {authErrorMsg ||
                  "You are viewing in guest mode. Sign in with an Admin or Staff account to save live promo changes."}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                navigate("/admin-login");
              }}
              className="px-3 py-1.5 rounded-lg bg-[#0e4b5d] hover:bg-[#082a35] text-white font-bold text-[11px] cursor-pointer border-0"
            >
              Sign In to Admin
            </button>
          </div>
        )}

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
              <option value="AUTOMATIC">Automatic (Applies automatically)</option>
              <option value="CLAIMABLE">Claimable Voucher (Customer clips first)</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Applies To
            </label>
            <select
              value={ruleType}
              onChange={(e) => setRuleType(e.target.value as PromoRuleType)}
              className="w-full p-2 rounded-xl border border-slate-200 bg-white"
            >
              <option value="ITEM">Specific Items / Categories</option>
              <option value="TIMEFRAME">Limited-Time Sale Window</option>
              <option value="ACCOUNT_TYPE">Customer Account Tier</option>
              <option value="SPEND_THRESHOLD">Minimum Spend / Free Delivery</option>
              <option value="WALLET_VOUCHER">Claimable Voucher Card</option>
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
              placeholder="e.g. Dining Chairs Offer"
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
                handleDiscountTypeChange(e.target.value as PromoOfferItem["discountType"])
              }
              className="w-full p-2 rounded-xl border border-slate-200 bg-white"
            >
              <option value="PERCENTAGE">Percentage (%)</option>
              <option value="FIXED">Fixed Amount (LKR)</option>
              <option value="FREE_DELIVERY">Free Delivery</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              {discountType === "PERCENTAGE"
                ? "Discount (%)"
                : discountType === "FREE_DELIVERY"
                ? "Delivery Value (LKR)"
                : "Discount Amount (LKR)"}
            </label>
            <input
              type="number"
              min={discountType === "FIXED" ? 100 : 1}
              max={discountType === "PERCENTAGE" ? 95 : undefined}
              value={discountType === "FREE_DELIVERY" ? STANDARD_DELIVERY_FEE_LKR : discountValue}
              disabled={discountType === "FREE_DELIVERY"}
              onChange={(e) => setDiscountValue(Number(e.target.value))}
              className="w-full p-2 rounded-xl border border-slate-200 bg-white"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Minimum Spend (LKR)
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

        {/* Item & Category Targeting with Quick Pickers */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
          <div className="space-y-1.5">
            <label className="block font-semibold text-slate-700">
              Target Categories (comma-separated or click)
            </label>
            <input
              type="text"
              value={categoriesCsv}
              onChange={(e) => setCategoriesCsv(e.target.value)}
              placeholder="e.g. chair, sofa, door"
              className="w-full p-2 rounded-xl border border-slate-200 bg-white"
            />
            <div className="flex flex-wrap gap-1 pt-0.5">
              {QUICK_CATEGORY_CHIPS.map((cat) => {
                const selected = activeCategories.includes(cat);
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => toggleCategoryChip(cat)}
                    className={`px-2 py-0.5 rounded-md text-[10px] font-semibold cursor-pointer border ${
                      selected
                        ? "bg-[#0e4b5d] text-white border-[#0e4b5d]"
                        : "bg-white text-slate-600 border-slate-200 hover:border-slate-400"
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block font-semibold text-slate-700">
              Specific Product IDs (optional — search &amp; click)
            </label>
            <input
              type="text"
              value={productIdsCsv}
              onChange={(e) => setProductIdsCsv(e.target.value)}
              placeholder="e.g. irul-chair, 101"
              className="w-full p-2 rounded-xl border border-slate-200 bg-white font-mono"
            />
            <input
              type="text"
              value={productPickerQuery}
              onChange={(e) => setProductPickerQuery(e.target.value)}
              placeholder="Search products to pick..."
              className="w-full px-2 py-1 rounded-lg border border-slate-200 bg-white text-[11px]"
            />
            <div className="flex flex-wrap gap-1 max-h-16 overflow-y-auto">
              {searchableProducts.map((p) => {
                const selected = activeProductIds.includes(p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => toggleProductIdChip(p.id)}
                    className={`px-2 py-0.5 rounded-md text-[10px] font-medium cursor-pointer border truncate max-w-[180px] ${
                      selected
                        ? "bg-teal-700 text-white border-teal-700"
                        : "bg-white text-slate-600 border-slate-200 hover:border-slate-400"
                    }`}
                    title={p.label}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Timeframe Dates */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Start Date</label>
            <input
              type="date"
              value={validFromDate}
              onChange={(e) => setValidFromDate(e.target.value)}
              className="w-full p-2 rounded-xl border border-slate-200 bg-white"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">End Date</label>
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
            Eligible Customer Accounts (leave blank for all shoppers)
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

        {/* Badge, Theme, Scope Label */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Badge Text</label>
            <input
              type="text"
              value={badge}
              onChange={(e) => setBadge(e.target.value)}
              placeholder="Specific Items"
              className="w-full p-2 rounded-xl border border-slate-200 bg-white"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Card Style</label>
            <select
              value={badgeType}
              onChange={(e) =>
                setBadgeType(e.target.value as PromoOfferItem["badgeType"])
              }
              className="w-full p-2 rounded-xl border border-slate-200 bg-white"
            >
              <option value="featured">Lavender → Sky Ticket</option>
              <option value="bundle">Ocean Blue → Mint Ticket</option>
              <option value="trade">Peach → Coral Ticket</option>
              <option value="shipping">Citrus → Aqua Ticket</option>
              <option value="welcome">Hot Pink Pop Ticket</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Scope Label</label>
            <input
              type="text"
              value={eligibleCategoryLabel}
              onChange={(e) => setEligibleCategoryLabel(e.target.value)}
              placeholder="Chairs & Sofas"
              className="w-full p-2 rounded-xl border border-slate-200 bg-white"
            />
          </div>
        </div>

        {/* Route, Deal Label, Barcode & Per-User Limit */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Link URL</label>
            <input
              type="text"
              value={dealRoute}
              onChange={(e) => setDealRoute(e.target.value)}
              placeholder="/shop"
              className="w-full p-2 rounded-xl border border-slate-200 bg-white font-mono"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Button Text</label>
            <input
              type="text"
              value={dealLabel}
              onChange={(e) => setDealLabel(e.target.value)}
              placeholder="Shop Offer"
              className="w-full p-2 rounded-xl border border-slate-200 bg-white"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Reference Code</label>
            <input
              type="text"
              value={barcodeNumber}
              onChange={(e) => setBarcodeNumber(e.target.value)}
              placeholder="Auto-generated"
              className="w-full p-2 rounded-xl border border-slate-200 bg-white font-mono"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Limit per Shopper</label>
            <input
              type="number"
              min={1}
              value={perUserLimit}
              onChange={(e) => setPerUserLimit(Number(e.target.value))}
              className="w-full p-2 rounded-xl border border-slate-200 bg-white"
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="block font-semibold text-slate-700">Summary Description</label>
            <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={autoDescription}
                onChange={(e) => setAutoDescription(e.target.checked)}
              />
              <span>Auto-update from discount settings</span>
            </label>
          </div>
          <input
            type="text"
            value={autoDescription ? generatedDescription : description}
            onChange={(e) => {
              setAutoDescription(false);
              setDescription(e.target.value);
            }}
            placeholder={generatedDescription}
            className="w-full p-2 rounded-xl border border-slate-200 bg-white"
          />
        </div>

        <div>
          <label className="block font-semibold text-slate-700 mb-1">
            Terms &amp; Conditions (one bullet per line)
          </label>
          <textarea
            rows={2}
            value={termsText}
            onChange={(e) => setTermsText(e.target.value)}
            placeholder="Applies automatically in your Shopping Bag & Checkout when eligible..."
            className="w-full p-2 rounded-xl border border-slate-200 bg-white"
          />
        </div>

        <label className="inline-flex items-center gap-2 font-semibold text-slate-700 pt-1 cursor-pointer">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
          />
          <span>Active on storefront</span>
        </label>
      </div>
    </Modal>
  );
}
