import { useState, type FormEvent } from "react";
import { saveProductConfiguration } from "../../lib/adviceSourcingApi";
import type {
  CatalogSummaryItem,
  ProductConfigurationRecord,
} from "../../../../shared/adviceSourcingHelpers";
import { CompatibilityBadge, SourceTimingMeta } from "./WorkflowBadges";

interface Props {
  catalog: CatalogSummaryItem[];
  savedConfigs: ProductConfigurationRecord[];
  onSaved: (cfg: ProductConfigurationRecord) => void;
}

export default function BundleConfigPanel({ catalog, savedConfigs, onSaved }: Props) {
  const [productId, setProductId] = useState(catalog[0]?.id || "");
  const [selectedFinish, setSelectedFinish] = useState("Matte Oak / Teal");
  const [selectedMaterial, setSelectedMaterial] = useState("Solid Timber & Bouclé");
  const [selectedSize, setSelectedSize] = useState("Standard");
  const [hardwareOption, setHardwareOption] = useState("Brushed Brass");
  const [customWidthMm, setCustomWidthMm] = useState(1800);
  const [customDepthMm, setCustomDepthMm] = useState(900);
  const [customHeightMm, setCustomHeightMm] = useState(780);
  const [roomWidthMm, setRoomWidthMm] = useState(4200);
  const [roomDepthMm, setRoomDepthMm] = useState(3600);
  const [companionId, setCompanionId] = useState("");
  const [companionW, setCompanionW] = useState(800);
  const [companionD, setCompanionD] = useState(750);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ProductConfigurationRecord | null>(null);
  const [error, setError] = useState("");

  const activeProduct = catalog.find((c) => c.id === productId) || catalog[0];

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeProduct) return;
    setBusy(true);
    setError("");
    try {
      const companion = catalog.find((c) => c.id === companionId);
      const saved = await saveProductConfiguration({
        productId: activeProduct.id,
        selectedFinish,
        selectedMaterial,
        selectedSize,
        hardwareOption,
        customWidthMm,
        customDepthMm,
        customHeightMm,
        roomWidthMm,
        roomDepthMm,
        bundleItems: companion
          ? [{ productId: companion.id, name: companion.name, widthMm: companionW, depthMm: companionD }]
          : [],
      });
      setResult(saved);
      onSaved(saved);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save configuration.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 space-y-4"
      >
        <div>
          <h3 className="text-sm font-bold text-slate-900 m-0">
            Exact product configuration & bundle-fit check
          </h3>
          <p className="text-xs text-slate-500 m-0 mt-0.5">
            Lock exact finish, hardware, and dimensions, then verify clearance inside your room before ordering.
          </p>
        </div>

        <label className="block space-y-1">
          <span className="text-xs font-semibold text-slate-700">Primary product</span>
          <select
            value={activeProduct?.id || ""}
            onChange={(e) => setProductId(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
          >
            {catalog.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.sku}) — {c.priceDisplay}
              </option>
            ))}
          </select>
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700">Finish</span>
            <input
              type="text"
              value={selectedFinish}
              onChange={(e) => setSelectedFinish(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700">Material</span>
            <input
              type="text"
              value={selectedMaterial}
              onChange={(e) => setSelectedMaterial(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700">Size option</span>
            <input
              type="text"
              value={selectedSize}
              onChange={(e) => setSelectedSize(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700">Hardware / accent</span>
            <input
              type="text"
              value={hardwareOption}
              onChange={(e) => setHardwareOption(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </label>
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
          <label className="block space-y-1">
            <span className="text-[11px] font-semibold text-slate-700">Piece W (mm)</span>
            <input type="number" value={customWidthMm} onChange={(e) => setCustomWidthMm(Number(e.target.value))} className="w-full px-2 py-1.5 rounded-lg border border-slate-300 text-xs" />
          </label>
          <label className="block space-y-1">
            <span className="text-[11px] font-semibold text-slate-700">Piece D (mm)</span>
            <input type="number" value={customDepthMm} onChange={(e) => setCustomDepthMm(Number(e.target.value))} className="w-full px-2 py-1.5 rounded-lg border border-slate-300 text-xs" />
          </label>
          <label className="block space-y-1">
            <span className="text-[11px] font-semibold text-slate-700">Piece H (mm)</span>
            <input type="number" value={customHeightMm} onChange={(e) => setCustomHeightMm(Number(e.target.value))} className="w-full px-2 py-1.5 rounded-lg border border-slate-300 text-xs" />
          </label>
          <label className="block space-y-1">
            <span className="text-[11px] font-semibold text-slate-700">Room W (mm)</span>
            <input type="number" value={roomWidthMm} onChange={(e) => setRoomWidthMm(Number(e.target.value))} className="w-full px-2 py-1.5 rounded-lg border border-slate-300 text-xs" />
          </label>
          <label className="block space-y-1">
            <span className="text-[11px] font-semibold text-slate-700">Room D (mm)</span>
            <input type="number" value={roomDepthMm} onChange={(e) => setRoomDepthMm(Number(e.target.value))} className="w-full px-2 py-1.5 rounded-lg border border-slate-300 text-xs" />
          </label>
        </div>

        <div className="pt-2 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-4 gap-2">
          <label className="sm:col-span-2 block space-y-1">
            <span className="text-xs font-semibold text-slate-700">Optional bundle companion</span>
            <select
              value={companionId}
              onChange={(e) => setCompanionId(e.target.value)}
              className="w-full px-2.5 py-2 rounded-xl border border-slate-300 text-xs bg-white"
            >
              <option value="">None (single piece)</option>
              {catalog.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1">
            <span className="text-[11px] font-semibold text-slate-700">Comp. W (mm)</span>
            <input type="number" value={companionW} onChange={(e) => setCompanionW(Number(e.target.value))} className="w-full px-2 py-2 rounded-xl border border-slate-300 text-xs" />
          </label>
          <label className="block space-y-1">
            <span className="text-[11px] font-semibold text-slate-700">Comp. D (mm)</span>
            <input type="number" value={companionD} onChange={(e) => setCompanionD(Number(e.target.value))} className="w-full px-2 py-2 rounded-xl border border-slate-300 text-xs" />
          </label>
        </div>

        {error && (
          <div role="alert" className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-3">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={busy || !activeProduct}
          className="px-5 py-2.5 rounded-xl bg-[#0e4b5d] hover:bg-[#09323e] disabled:opacity-60 text-white text-sm font-bold cursor-pointer"
        >
          {busy ? "Checking fit..." : "Check bundle fit & save configuration"}
        </button>
      </form>

      <div className="lg:col-span-5 space-y-4">
        {result && (
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="text-sm font-bold text-slate-900">{result.referenceCode}</div>
              <CompatibilityBadge result={result.bundleFitResult} />
            </div>
            <div className="text-xs font-semibold text-slate-800">{result.productName}</div>
            <div className="text-xs text-slate-600">
              {result.selectedFinish} · {result.selectedMaterial} · {result.hardwareOption}
            </div>
            <SourceTimingMeta
              sourceLabel={result.priceSource}
              timingLabel={result.availabilityLabel}
            />
            <div className="text-sm font-bold text-[#0e4b5d]">
              {result.unitPriceUsd != null ? `USD ${result.unitPriceUsd.toLocaleString()}` : "Quote on request"}
            </div>
            <ul className="space-y-1 text-xs text-slate-700 pl-4 m-0">
              {result.bundleFitNotes.map((n, i) => (
                <li key={i}>{n}</li>
              ))}
            </ul>
          </div>
        )}

        {savedConfigs.length > 0 && (
          <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2">
            <h4 className="text-xs font-bold text-slate-700 m-0">Saved configurations</h4>
            {savedConfigs.slice(0, 5).map((cfg) => (
              <button
                key={cfg.id}
                type="button"
                onClick={() => setResult(cfg)}
                className="w-full text-left flex items-center justify-between gap-2 p-2.5 rounded-xl border border-slate-100 hover:bg-slate-50 cursor-pointer bg-white"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-800 truncate">{cfg.productName}</div>
                  <div className="text-[11px] text-slate-500 truncate">{cfg.referenceCode} · {cfg.selectedFinish}</div>
                </div>
                <CompatibilityBadge result={cfg.bundleFitResult} />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
