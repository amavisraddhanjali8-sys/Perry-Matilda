import { useState, type FormEvent } from "react";
import { AlertTriangle, CheckCircle2, XCircle } from "lucide-react";
import {
  runCompatibilityCheck,
} from "../../lib/adviceSourcingApi";
import type {
  CompatibilityCheckInput,
  CompatibilityCheckRecord,
} from "../../../../shared/adviceSourcingHelpers";
import { CompatibilityBadge } from "./WorkflowBadges";

interface Props {
  onResultSaved?: (record: CompatibilityCheckRecord) => void;
  history: CompatibilityCheckRecord[];
}

const INITIAL: CompatibilityCheckInput = {
  tapType: "DECK_MOUNTED",
  tapHoleCount: 1,
  tapOutflowReachMm: 140,
  mixerCartridgeMm: 35,
  basinType: "COUNTERTOP",
  basinTapHoles: 1,
  basinHasOverflow: true,
  basinWidthMm: 560,
  basinDepthMm: 420,
  trapType: "BOTTLE_TRAP",
  trapDiameterMm: 32,
  wasteDiameterMm: 32,
  wasteSlotted: true,
  cabinetWidthMm: 600,
  cabinetDepthMm: 460,
  cabinetDrawersCutout: true,
  waterPressureBar: 2.5,
};

export default function CompatibilityCheckerPanel({ onResultSaved, history }: Props) {
  const [title, setTitle] = useState("Main Bathroom Vanity Check");
  const [form, setForm] = useState<CompatibilityCheckInput>(INITIAL);
  const [result, setResult] = useState<CompatibilityCheckRecord | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const saved = await runCompatibilityCheck({ title, ...form });
      setResult(saved);
      onResultSaved?.(saved);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not run compatibility check.");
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
            Taps, traps, basins, mixers, waste & cabinet fit check
          </h3>
          <p className="text-xs text-slate-500 m-0 mt-0.5">
            Enter fixture measurements to detect hole mismatches, overflow issues, trap clashes, and pressure risks.
          </p>
        </div>

        <label className="block space-y-1">
          <span className="text-xs font-semibold text-slate-700">Check name</span>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0e4b5d]"
          />
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700">Tap mounting</span>
            <select
              value={form.tapType}
              onChange={(e) => setForm({ ...form, tapType: e.target.value as CompatibilityCheckInput["tapType"] })}
              className="w-full px-2.5 py-2 rounded-xl border border-slate-300 text-sm bg-white"
            >
              <option value="DECK_MOUNTED">Deck mounted</option>
              <option value="WALL_MOUNTED">Wall mounted</option>
              <option value="TALL_BASIN">Tall basin mixer</option>
              <option value="FREESTANDING">Freestanding</option>
            </select>
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700">Tap holes required</span>
            <input
              type="number"
              min={0}
              max={3}
              value={form.tapHoleCount}
              onChange={(e) => setForm({ ...form, tapHoleCount: Number(e.target.value) })}
              className="w-full px-2.5 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700">Spout reach (mm)</span>
            <input
              type="number"
              min={40}
              max={400}
              value={form.tapOutflowReachMm}
              onChange={(e) => setForm({ ...form, tapOutflowReachMm: Number(e.target.value) })}
              className="w-full px-2.5 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700">Basin type</span>
            <select
              value={form.basinType}
              onChange={(e) => setForm({ ...form, basinType: e.target.value as CompatibilityCheckInput["basinType"] })}
              className="w-full px-2.5 py-2 rounded-xl border border-slate-300 text-sm bg-white"
            >
              <option value="COUNTERTOP">Countertop</option>
              <option value="UNDERMOUNT">Undermount</option>
              <option value="INSET">Inset</option>
              <option value="WALL_HUNG">Wall hung</option>
              <option value="FREESTANDING">Freestanding</option>
            </select>
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700">Basin tap holes</span>
            <input
              type="number"
              min={0}
              max={3}
              value={form.basinTapHoles}
              onChange={(e) => setForm({ ...form, basinTapHoles: Number(e.target.value) })}
              className="w-full px-2.5 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700">Basin W × D (mm)</span>
            <div className="flex gap-1.5">
              <input
                type="number"
                value={form.basinWidthMm}
                onChange={(e) => setForm({ ...form, basinWidthMm: Number(e.target.value) })}
                className="w-1/2 px-2 py-2 rounded-xl border border-slate-300 text-xs"
              />
              <input
                type="number"
                value={form.basinDepthMm}
                onChange={(e) => setForm({ ...form, basinDepthMm: Number(e.target.value) })}
                className="w-1/2 px-2 py-2 rounded-xl border border-slate-300 text-xs"
              />
            </div>
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700">Trap style</span>
            <select
              value={form.trapType}
              onChange={(e) => setForm({ ...form, trapType: e.target.value as CompatibilityCheckInput["trapType"] })}
              className="w-full px-2.5 py-2 rounded-xl border border-slate-300 text-sm bg-white"
            >
              <option value="BOTTLE_TRAP">Bottle trap</option>
              <option value="SPACE_SAVER">Space-saver trap</option>
              <option value="P_TRAP">P-trap</option>
              <option value="S_TRAP">S-trap</option>
            </select>
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700">Trap / Waste Ø (mm)</span>
            <div className="flex gap-1.5">
              <input
                type="number"
                value={form.trapDiameterMm}
                onChange={(e) => setForm({ ...form, trapDiameterMm: Number(e.target.value) })}
                className="w-1/2 px-2 py-2 rounded-xl border border-slate-300 text-xs"
              />
              <input
                type="number"
                value={form.wasteDiameterMm}
                onChange={(e) => setForm({ ...form, wasteDiameterMm: Number(e.target.value) })}
                className="w-1/2 px-2 py-2 rounded-xl border border-slate-300 text-xs"
              />
            </div>
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700">Pressure (bar)</span>
            <input
              type="number"
              step="0.1"
              min={0.1}
              max={10}
              value={form.waterPressureBar}
              onChange={(e) => setForm({ ...form, waterPressureBar: Number(e.target.value) })}
              className="w-full px-2.5 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700">Cabinet width (mm)</span>
            <input
              type="number"
              min={0}
              max={2400}
              value={form.cabinetWidthMm}
              onChange={(e) => setForm({ ...form, cabinetWidthMm: Number(e.target.value) })}
              className="w-full px-2.5 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700">Cabinet depth (mm)</span>
            <input
              type="number"
              min={0}
              max={1000}
              value={form.cabinetDepthMm}
              onChange={(e) => setForm({ ...form, cabinetDepthMm: Number(e.target.value) })}
              className="w-full px-2.5 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700">Mixer cartridge (mm)</span>
            <input
              type="number"
              min={20}
              max={65}
              value={form.mixerCartridgeMm}
              onChange={(e) => setForm({ ...form, mixerCartridgeMm: Number(e.target.value) })}
              className="w-full px-2.5 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </label>
        </div>

        <div className="flex flex-wrap gap-5 pt-1 text-xs font-medium text-slate-700">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={form.basinHasOverflow}
              onChange={(e) => setForm({ ...form, basinHasOverflow: e.target.checked })}
            />
            Basin has overflow
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={form.wasteSlotted}
              onChange={(e) => setForm({ ...form, wasteSlotted: e.target.checked })}
            />
            Slotted waste fitting
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={form.cabinetDrawersCutout}
              onChange={(e) => setForm({ ...form, cabinetDrawersCutout: e.target.checked })}
            />
            Cabinet drawer has trap U-cutout
          </label>
        </div>

        {error && (
          <div role="alert" className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-3">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={busy}
          className="px-5 py-2.5 rounded-xl bg-[#0e4b5d] hover:bg-[#09323e] disabled:opacity-60 text-white text-sm font-bold cursor-pointer"
        >
          {busy ? "Checking..." : "Run & save compatibility check"}
        </button>
      </form>

      {/* Result & Saved History */}
      <div className="lg:col-span-5 space-y-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-900 m-0">Compatibility result</h3>
            {result && <CompatibilityBadge result={result.overallResult} />}
          </div>
          {!result ? (
            <p className="text-xs text-slate-500 m-0">
              Run a check to verify tap/basin hole alignment, overflow waste type, trap clearance, cabinet fit, and water pressure.
            </p>
          ) : (
            <div className="space-y-2.5">
              <div className="text-[11px] font-mono text-slate-500">Ref: {result.checkRef}</div>
              {result.checks.map((c, idx) => (
                <div
                  key={idx}
                  className={`p-3 rounded-xl border text-xs flex items-start gap-2.5 ${
                    c.severity === "OK"
                      ? "bg-emerald-50/60 border-emerald-200 text-emerald-950"
                      : c.severity === "WARN"
                      ? "bg-amber-50/60 border-amber-200 text-amber-950"
                      : "bg-rose-50/60 border-rose-200 text-rose-950"
                  }`}
                >
                  {c.severity === "OK" ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  ) : c.severity === "WARN" ? (
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  ) : (
                    <XCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <div className="font-bold">{c.pair}</div>
                    <div className="mt-0.5 leading-relaxed">{c.message}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {history.length > 0 && (
          <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2">
            <h4 className="text-xs font-bold text-slate-700 m-0">Recent saved checks</h4>
            {history.slice(0, 5).map((h) => (
              <button
                key={h.id}
                type="button"
                onClick={() => setResult(h)}
                className="w-full text-left flex items-center justify-between gap-2 p-2.5 rounded-xl border border-slate-100 hover:bg-slate-50 cursor-pointer bg-white"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-800 truncate">{h.title}</div>
                  <div className="text-[11px] font-mono text-slate-400">{h.checkRef}</div>
                </div>
                <CompatibilityBadge result={h.overallResult} />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
