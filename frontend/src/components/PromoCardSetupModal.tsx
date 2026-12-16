import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { App as AntdApp } from "antd";
import {
  FiAlertTriangle,
  FiCheck,
  FiRepeat,
  FiRotateCcw,
  FiSliders,
  FiTrash2,
} from "react-icons/fi";
import {
  PROMO_BADGE_PALETTES,
  PROMO_CARDS_UPDATED_EVENT,
  PROMO_GRADIENT_PRESETS,
  STANDARD_DELIVERY_FEE_LKR,
  clampGradientAngle,
  getPromoPaletteDisplayName,
  normalizePromoOfferItem,
  normalizePromoPalette,
  resolvePromoTicketStyle,
  sanitizeHexColor,
  type PromoClaimMode,
  type PromoGradientPreset,
  type PromoOfferItem,
  type PromoRuleType,
  type PromoTicketPalette,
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
import { PromoTicketBarcode } from "./PromoTicketVisuals";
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
  initialSection?: "details" | "colors";
  onSaved?: (result: { requiresApproval: boolean; message: string }) => void;
}

function HexColorInput({
  value,
  label,
  onChange,
}: {
  value: string;
  label: string;
  onChange: (nextHex: string) => void;
}) {
  const [draft, setDraft] = useState(value);

  useEffect(() => {
    setDraft(value);
  }, [value]);

  const commit = (raw: string) => {
    const trimmed = raw.trim();
    if (/^#?([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/.test(trimmed)) {
      const normalized = sanitizeHexColor(trimmed, value);
      setDraft(normalized);
      onChange(normalized);
    } else {
      setDraft(value);
    }
  };

  return (
    <div className="flex items-center gap-1.5">
      <input
        type="color"
        value={value}
        aria-label={`${label} color swatch`}
        onChange={(e) => {
          const normalized = sanitizeHexColor(e.target.value, value);
          setDraft(normalized);
          onChange(normalized);
        }}
        className="w-6 h-6 rounded border border-slate-300 cursor-pointer p-0 bg-transparent shrink-0"
      />
      <input
        type="text"
        value={draft}
        maxLength={7}
        aria-label={`${label} hex color`}
        onChange={(e) => {
          const next = e.target.value;
          setDraft(next);
          if (/^#?[0-9A-Fa-f]{6}$/.test(next.trim())) {
            onChange(sanitizeHexColor(next, value));
          }
        }}
        onBlur={() => commit(draft)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            commit(draft);
          }
        }}
        className="w-full min-w-0 px-1.5 py-0.5 rounded border border-slate-200 bg-white font-mono text-[10px] uppercase text-slate-800"
      />
    </div>
  );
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
  initialSection = "details",
  onSaved,
}: PromoCardSetupModalProps) {
  const { message } = AntdApp.useApp();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { products, designProducts } = useFurniture();
  const isAdmin = isAdminPublisherRole(user?.role);
  const isOperator = isOperatorRole(user?.role);
  const colorStudioRef = useRef<HTMLDivElement | null>(null);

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
  const [palette, setPalette] = useState<PromoTicketPalette>(() => ({
    ...PROMO_BADGE_PALETTES.featured,
  }));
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
      setPalette(normalizePromoPalette(editingCard.palette, editingCard.badgeType));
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
    setPalette({ ...PROMO_BADGE_PALETTES.featured });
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

  useEffect(() => {
    if (!open || initialSection !== "colors") return;
    const timer = window.setTimeout(() => {
      colorStudioRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }, 80);
    return () => window.clearTimeout(timer);
  }, [open, initialSection]);

  const updatePaletteField = (patch: Partial<PromoTicketPalette>) => {
    setPalette((prev) =>
      normalizePromoPalette(
        {
          ...prev,
          ...patch,
          presetId: undefined,
        },
        badgeType
      )
    );
  };

  const handleSelectPreset = (preset: PromoGradientPreset) => {
    setBadgeType(preset.badgeType);
    setPalette({ ...preset.palette });
  };

  const handleSwapGradient = () => {
    setPalette((prev) =>
      normalizePromoPalette(
        {
          ...prev,
          presetId: undefined,
          bodyStart: prev.bodyEnd,
          bodyEnd: prev.bodyStart,
          stubStart: prev.stubEnd,
          stubEnd: prev.stubStart,
          pillTone: prev.bodyEnd,
        },
        badgeType
      )
    );
  };

  const handleResetPalette = () => {
    setPalette({ ...PROMO_BADGE_PALETTES[badgeType] });
  };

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
        id: String(d.DesignID),
        label: `${d.Design_Name || `Design ${d.DesignID}`} (${d.DesignID})`,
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
      palette: normalizePromoPalette(palette, badgeType),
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

  const previewStyle = resolvePromoTicketStyle(palette, badgeType);
  const activePaletteName = getPromoPaletteDisplayName(palette, badgeType);
  const hasMiddleStop = Boolean(previewStyle.palette.bodyVia);
  const previewIsLong = previewDiscountText.length > 5;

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

        {/* Faithful Live Perforated Ticket Preview */}
        <div className="rounded-2xl bg-slate-100/90 border border-slate-200 p-3.5 sm:p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2 text-[10.5px]">
            <span className="font-bold uppercase tracking-wider text-slate-600">
              Live Storefront Ticket Preview
            </span>
            <span className="font-semibold text-slate-500">
              {activePaletteName} · {previewStyle.palette.angle}°
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-[1fr_118px] gap-3 items-stretch">
            {/* Horizontal Perforated Ticket */}
            <div
              className="relative overflow-hidden rounded-2xl flex min-h-[126px]"
              style={{
                background: previewStyle.bodyBackground,
                boxShadow: previewStyle.boxShadow,
              }}
            >
              <span
                aria-hidden="true"
                className="w-5 h-5 rounded-full bg-slate-100 absolute -left-2.5 top-1/2 -translate-y-1/2 z-20"
                style={{ boxShadow: "inset -2px 0 3px rgba(15, 23, 42, 0.08)" }}
              />
              <span
                aria-hidden="true"
                className="w-5 h-5 rounded-full bg-slate-100 absolute -right-2.5 top-1/2 -translate-y-1/2 z-20"
                style={{ boxShadow: "inset 2px 0 3px rgba(15, 23, 42, 0.08)" }}
              />
              <div
                className="w-[42px] shrink-0 flex items-center justify-center select-none pl-1"
                style={{
                  background: previewStyle.stubBackground,
                  borderRight: `1px solid ${previewStyle.stubDividerColor}`,
                }}
              >
                <span
                  className="[writing-mode:vertical-rl] rotate-180 uppercase tracking-[0.22em] font-semibold text-[10px]"
                  style={{
                    color: previewStyle.inkColor,
                    textShadow: previewStyle.textShadow,
                  }}
                >
                  {claimMode === "AUTOMATIC" ? "AUTO OFF" : "DISCOUNT"}
                </span>
              </div>
              <div className="flex-1 px-3.5 py-2.5 pr-4 flex flex-col justify-between min-w-0">
                <div className="flex items-start justify-between gap-2.5">
                  <div className="shrink-0">
                    <span
                      className={`font-black tracking-tight leading-none tabular-nums whitespace-nowrap block ${
                        previewIsLong ? "text-[19px]" : "text-[30px]"
                      }`}
                      style={{
                        color: previewStyle.inkColor,
                        textShadow: previewStyle.headlineShadow,
                      }}
                    >
                      {previewDiscountText}
                    </span>
                    <div className="mt-2">
                      <PromoTicketBarcode
                        value={barcodeNumber || editingCard?.barcodeNumber || "1234567890"}
                        compact
                        barColor={previewStyle.barcodeColor}
                        labelColor={previewStyle.barcodeLabelColor}
                      />
                    </div>
                  </div>
                  <div className="flex-1 min-w-0 text-left pl-1">
                    <p
                      className="text-[11px] font-bold leading-snug m-0 line-clamp-2"
                      style={{
                        color: previewStyle.inkColor,
                        textShadow: previewStyle.textShadow,
                      }}
                    >
                      {title || "Seasonal Showroom Offer"}
                    </p>
                    <p
                      className="text-[10px] leading-snug m-0 mt-1 line-clamp-2"
                      style={{
                        color: previewStyle.inkMutedColor,
                        textShadow: previewStyle.textShadow,
                      }}
                    >
                      {claimMode === "AUTOMATIC" ? "Auto-applies" : "Sign in & claim"} · Min{" "}
                      {formatLkr(Math.max(0, Number(minSpendLkr) || 0))}
                    </p>
                  </div>
                </div>
                <div className="mt-1.5 flex items-center justify-between gap-2">
                  <span
                    className="text-[9px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-md truncate max-w-[120px]"
                    style={{
                      backgroundColor: previewStyle.isLightAction
                        ? "rgba(255, 255, 255, 0.18)"
                        : "rgba(255, 255, 255, 0.42)",
                      color: previewStyle.actionColor,
                    }}
                  >
                    {badge || "Promo"}
                  </span>
                  <div
                    className="flex items-center gap-3 text-[10.5px] font-black uppercase tracking-wider shrink-0"
                    style={{ color: previewStyle.actionColor }}
                  >
                    <span>VIEW</span>
                    <span>{claimMode === "AUTOMATIC" ? "APPLY" : "REDEEM"}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Mini Popup Card Preview */}
            <div className="hidden sm:flex flex-col rounded-xl overflow-hidden shadow-md border border-slate-200/80 bg-white">
              <div
                className="flex-1 px-2.5 py-2 flex flex-col justify-between relative overflow-hidden"
                style={{ background: previewStyle.popupBackground }}
              >
                <div className="flex items-start justify-between gap-1">
                  <span
                    className="text-[7px] font-black uppercase leading-tight border-b border-current pb-0.5"
                    style={{ color: previewStyle.actionColor }}
                  >
                    COUPON
                  </span>
                  <span className="w-6 h-6 rounded-full bg-[#FFE600] text-slate-950 text-[6px] font-black flex items-center justify-center shrink-0">
                    {claimMode === "AUTOMATIC" ? "ON" : "GET"}
                  </span>
                </div>
                <div>
                  <span
                    className="text-[15px] font-black leading-none tabular-nums block truncate"
                    style={{
                      color: previewStyle.inkColor,
                      textShadow: previewStyle.headlineShadow,
                    }}
                  >
                    {previewDiscountText}
                  </span>
                  <span
                    className="text-[10px] font-black uppercase leading-none block mt-0.5 truncate"
                    style={{
                      color: previewStyle.inkColor,
                      textShadow: previewStyle.textShadow,
                    }}
                  >
                    {previewSuffixText}
                  </span>
                </div>
              </div>
              <div className="bg-white px-2 py-1.5 text-center">
                <span
                  className="text-[8px] font-extrabold uppercase tracking-wider block truncate"
                  style={{ color: previewStyle.labelColor }}
                >
                  {(code || "AUTO").toUpperCase()}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Ticket Colors & Gradient Designer */}
        <div
          ref={colorStudioRef}
          className={`rounded-2xl border p-3.5 space-y-3 transition-colors ${
            initialSection === "colors"
              ? "border-[#0e4b5d] bg-teal-50/25 ring-2 ring-[#0e4b5d]/15"
              : "border-slate-200 bg-white"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-lg bg-[#0e4b5d] text-white flex items-center justify-center shrink-0">
                <FiSliders className="w-3.5 h-3.5" />
              </span>
              <div>
                <h3 className="text-xs font-extrabold text-slate-900 m-0 leading-tight">
                  Ticket Colors &amp; Gradient Designer
                </h3>
                <p className="text-[10.5px] text-slate-500 m-0">
                  Pick a curated ticket theme or customize exact hex stops, stub colors, angle &amp; text contrast.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleSwapGradient}
                className="px-2 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-[10.5px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                title="Reverse gradient direction"
              >
                <FiRepeat className="w-3 h-3" />
                <span>Swap</span>
              </button>
              <button
                type="button"
                onClick={handleResetPalette}
                className="px-2 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-[10.5px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                title="Reset to default preset colors"
              >
                <FiRotateCcw className="w-3 h-3" />
                <span>Reset</span>
              </button>
            </div>
          </div>

          {/* Curated Gradient Presets Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
            {PROMO_GRADIENT_PRESETS.map((preset) => {
              const pStyle = resolvePromoTicketStyle(preset.palette, preset.badgeType);
              const isSelected =
                previewStyle.palette.presetId === preset.id ||
                (previewStyle.palette.bodyStart === preset.palette.bodyStart &&
                  (previewStyle.palette.bodyVia || "") === (preset.palette.bodyVia || "") &&
                  previewStyle.palette.bodyEnd === preset.palette.bodyEnd &&
                  previewStyle.palette.stubStart === preset.palette.stubStart);

              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectPreset(preset)}
                  className={`rounded-xl p-1.5 border text-left transition-all cursor-pointer space-y-1 ${
                    isSelected
                      ? "border-slate-900 bg-slate-50 ring-1 ring-slate-900/20"
                      : "border-slate-200 bg-white hover:border-slate-400"
                  }`}
                >
                  <div
                    className="relative h-6 w-full rounded-md overflow-hidden flex"
                    style={{ background: pStyle.bodyBackground }}
                  >
                    <span
                      className="w-3 h-full shrink-0"
                      style={{ background: pStyle.stubBackground }}
                    />
                    {isSelected && (
                      <span className="ml-auto mr-1 my-auto w-3.5 h-3.5 rounded-full bg-white/90 text-slate-900 flex items-center justify-center shadow-xs">
                        <FiCheck className="w-2.5 h-2.5 stroke-[3]" />
                      </span>
                    )}
                  </div>
                  <span className="block text-[10px] font-bold text-slate-800 truncate leading-tight">
                    {preset.name}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Custom Color Stops */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-2 border-t border-slate-100">
            {[
              { key: "stubStart" as const, label: "Stub Top" },
              { key: "stubEnd" as const, label: "Stub Bottom" },
              { key: "bodyStart" as const, label: "Body Start" },
              { key: "bodyEnd" as const, label: "Body End" },
              { key: "pillTone" as const, label: "Accent Label" },
            ].map((field) => {
              const hexVal = previewStyle.palette[field.key];
              return (
                <label
                  key={field.key}
                  className="flex flex-col gap-1 p-1.5 rounded-lg border border-slate-200 bg-slate-50/70"
                >
                  <span className="text-[10px] font-semibold text-slate-600">{field.label}</span>
                  <HexColorInput
                    value={hexVal}
                    label={field.label}
                    onChange={(nextHex) => updatePaletteField({ [field.key]: nextHex })}
                  />
                </label>
              );
            })}
          </div>

          {/* Optional Middle Gradient Stop + Angle + Text Ink */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-center pt-1">
            {/* Middle Stop Toggle */}
            <div className="p-2 rounded-lg border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-2">
              <label className="inline-flex items-center gap-1.5 text-[10.5px] font-semibold text-slate-700 cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={hasMiddleStop}
                  onChange={(e) =>
                    updatePaletteField({
                      bodyVia: e.target.checked
                        ? previewStyle.palette.bodyVia || "#8EB5FC"
                        : "",
                    })
                  }
                  className="accent-[#0e4b5d] cursor-pointer"
                />
                <span>Middle Color</span>
              </label>
              {hasMiddleStop && (
                <div className="w-[104px] shrink-0">
                  <HexColorInput
                    value={previewStyle.palette.bodyVia || "#8EB5FC"}
                    label="Middle gradient stop"
                    onChange={(nextHex) => updatePaletteField({ bodyVia: nextHex })}
                  />
                </div>
              )}
            </div>

            {/* Gradient Angle */}
            <div className="p-2 rounded-lg border border-slate-200 bg-slate-50/70 space-y-1">
              <div className="flex items-center justify-between text-[10px]">
                <span className="font-semibold text-slate-600">Gradient Angle</span>
                <span className="font-mono font-bold text-slate-800 tabular-nums">
                  {previewStyle.palette.angle}°
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  type="range"
                  min={0}
                  max={360}
                  step={5}
                  value={previewStyle.palette.angle}
                  onChange={(e) =>
                    updatePaletteField({ angle: clampGradientAngle(e.target.value, 95) })
                  }
                  aria-label="Gradient angle in degrees"
                  className="flex-1 accent-[#0e4b5d] cursor-pointer h-1.5"
                />
                <div className="flex items-center gap-0.5 shrink-0">
                  {[90, 115, 135, 180].map((deg) => (
                    <button
                      key={deg}
                      type="button"
                      onClick={() => updatePaletteField({ angle: deg })}
                      className={`px-1 py-0.5 rounded text-[9px] font-bold border cursor-pointer ${
                        previewStyle.palette.angle === deg
                          ? "bg-[#0e4b5d] text-white border-[#0e4b5d]"
                          : "bg-white text-slate-600 border-slate-200 hover:border-slate-400"
                      }`}
                    >
                      {deg}°
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Text & Action Ink Contrast */}
            <div className="p-2 rounded-lg border border-slate-200 bg-slate-50/70 space-y-1">
              <span className="block text-[10px] font-semibold text-slate-600">
                Text &amp; Action Contrast
              </span>
              <div className="grid grid-cols-2 gap-1">
                <button
                  type="button"
                  onClick={() =>
                    updatePaletteField({
                      inkColor: previewStyle.isDarkInk ? "#FFFFFF" : "#0F172A",
                    })
                  }
                  className="px-2 py-1 rounded-md border border-slate-200 bg-white hover:border-slate-400 text-[10px] font-bold text-slate-800 flex items-center justify-center gap-1 cursor-pointer"
                  title="Toggle headline & description color"
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full border border-slate-400 shrink-0"
                    style={{ backgroundColor: previewStyle.inkColor }}
                  />
                  <span>{previewStyle.isDarkInk ? "Dark Text" : "White Text"}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updatePaletteField({
                      actionColor: previewStyle.isLightAction ? "#0F172A" : "#FFFFFF",
                    })
                  }
                  className="px-2 py-1 rounded-md border border-slate-200 bg-white hover:border-slate-400 text-[10px] font-bold text-slate-800 flex items-center justify-center gap-1 cursor-pointer"
                  title="Toggle VIEW / REDEEM & barcode ink"
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full border border-slate-400 shrink-0"
                    style={{ backgroundColor: previewStyle.actionColor }}
                  />
                  <span>{previewStyle.isLightAction ? "White Links" : "Dark Links"}</span>
                </button>
              </div>
            </div>
          </div>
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

        {/* Badge & Scope Label */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
