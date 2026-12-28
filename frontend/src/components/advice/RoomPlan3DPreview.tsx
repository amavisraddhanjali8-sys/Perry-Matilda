import { useState } from "react";
import { Box, CheckCircle2, Layers, Plus, RotateCw, Trash2 } from "lucide-react";
import type {
  RoomPlanItemPlacement,
  RoomPlanVersionRecord,
} from "../../../../shared/adviceSourcingHelpers";

interface RoomPlan3DPreviewProps {
  isLoggedIn: boolean;
  savedPlans: RoomPlanVersionRecord[];
  onSaveVersion: (payload: {
    planRef?: string;
    title: string;
    roomType: string;
    lengthMm: number;
    widthMm: number;
    ceilingHeightMm: number;
    placements: RoomPlanItemPlacement[];
  }) => Promise<void>;
  onApproveVersion: (planId: number, note: string) => Promise<void>;
}

const DEFAULT_PLACEMENTS: RoomPlanItemPlacement[] = [
  {
    id: "item-1",
    label: "Curved Sofa",
    category: "Seating",
    xMm: 600,
    yMm: 450,
    widthMm: 2400,
    depthMm: 950,
    heightMm: 780,
    rotationDeg: 0,
  },
  {
    id: "item-2",
    label: "Coffee Table",
    category: "Table",
    xMm: 1200,
    yMm: 1750,
    widthMm: 1200,
    depthMm: 700,
    heightMm: 400,
    rotationDeg: 0,
  },
];

export default function RoomPlan3DPreview({
  isLoggedIn,
  savedPlans,
  onSaveVersion,
  onApproveVersion,
}: RoomPlan3DPreviewProps) {
  const [title, setTitle] = useState("Living Suite Floor Plan");
  const [roomType, setRoomType] = useState("Living room");
  const [lengthMm, setLengthMm] = useState(4800);
  const [widthMm, setWidthMm] = useState(3800);
  const [ceilingHeightMm, setCeilingHeightMm] = useState(2800);
  const [placements, setPlacements] = useState<RoomPlanItemPlacement[]>(DEFAULT_PLACEMENTS);
  const [viewMode, setViewMode] = useState<"2D" | "3D">("3D");
  const [tiltDeg, setTiltDeg] = useState(42);
  const [approvalNote, setApprovalNote] = useState("");
  const [selectedPlanId, setSelectedPlanId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");

  const [newLabel, setNewLabel] = useState("Accent Chair");
  const [newW, setNewW] = useState(780);
  const [newD, setNewD] = useState(800);

  const activePlan =
    savedPlans.find((p) => p.id === selectedPlanId) || savedPlans[0] || null;

  const displayLen = activePlan ? activePlan.lengthMm : lengthMm;
  const displayWid = activePlan ? activePlan.widthMm : widthMm;
  const displayCeil = activePlan ? activePlan.ceilingHeightMm : ceilingHeightMm;
  const displayItems = activePlan ? activePlan.placements : placements;

  const areaSqm = ((displayLen / 1000) * (displayWid / 1000)).toFixed(1);

  const addItem = () => {
    if (!newLabel.trim()) return;
    setSelectedPlanId(null);
    setPlacements((prev) => [
      ...prev,
      {
        id: `item-${Date.now()}`,
        label: newLabel.trim(),
        category: "Furniture",
        xMm: Math.min(400 + prev.length * 350, Math.max(200, lengthMm - newW)),
        yMm: Math.min(600 + prev.length * 300, Math.max(200, widthMm - newD)),
        widthMm: newW,
        depthMm: newD,
        heightMm: 760,
        rotationDeg: 0,
      },
    ]);
  };

  const handleSave = async () => {
    setBusy(true);
    setFeedback("");
    try {
      await onSaveVersion({
        planRef: activePlan?.planRef,
        title,
        roomType,
        lengthMm,
        widthMm,
        ceilingHeightMm,
        placements,
      });
      setSelectedPlanId(null);
      setFeedback("New room plan version saved and ready for approval.");
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Could not save plan version.");
    } finally {
      setBusy(false);
    }
  };

  const handleApprove = async (planId: number) => {
    setBusy(true);
    setFeedback("");
    try {
      await onApproveVersion(planId, approvalNote);
      setApprovalNote("");
      setFeedback("Room plan version approved and recorded in the audit trail.");
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Could not approve plan version.");
    } finally {
      setBusy(false);
    }
  };

  const svgW = 520;
  const scale = Math.min(svgW / Math.max(displayLen, 1000), 340 / Math.max(displayWid, 1000));
  const roomPxW = displayLen * scale;
  const roomPxH = displayWid * scale;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Controls */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-900 m-0">Room measurements</h3>
            <span className="text-xs font-mono text-[#0e4b5d] font-semibold">{areaSqm} m²</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700">Plan title</span>
              <input
                type="text"
                value={title}
                onChange={(e) => {
                  setSelectedPlanId(null);
                  setTitle(e.target.value);
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0e4b5d]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700">Room type</span>
              <select
                value={roomType}
                onChange={(e) => setRoomType(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#0e4b5d]"
              >
                <option>Living room</option>
                <option>Bathroom</option>
                <option>Bedroom</option>
                <option>Dining</option>
                <option>Office / Lobby</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold text-slate-700">Length (mm)</span>
              <input
                type="number"
                min={1200}
                max={25000}
                value={lengthMm}
                onChange={(e) => {
                  setSelectedPlanId(null);
                  setLengthMm(Number(e.target.value) || 4000);
                }}
                className="w-full px-2.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0e4b5d]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold text-slate-700">Width (mm)</span>
              <input
                type="number"
                min={1200}
                max={25000}
                value={widthMm}
                onChange={(e) => {
                  setSelectedPlanId(null);
                  setWidthMm(Number(e.target.value) || 3500);
                }}
                className="w-full px-2.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0e4b5d]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold text-slate-700">Ceiling (mm)</span>
              <input
                type="number"
                min={2000}
                max={8000}
                value={ceilingHeightMm}
                onChange={(e) => {
                  setSelectedPlanId(null);
                  setCeilingHeightMm(Number(e.target.value) || 2800);
                }}
                className="w-full px-2.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0e4b5d]"
              />
            </label>
          </div>

          <div className="pt-2 border-t border-slate-100 space-y-2">
            <div className="text-xs font-semibold text-slate-700">Add fixture / furniture block</div>
            <div className="grid grid-cols-12 gap-2">
              <input
                type="text"
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                placeholder="Item name"
                className="col-span-6 px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
              />
              <input
                type="number"
                value={newW}
                onChange={(e) => setNewW(Number(e.target.value) || 600)}
                placeholder="W mm"
                className="col-span-2 px-2 py-1.5 rounded-lg border border-slate-300 text-xs"
              />
              <input
                type="number"
                value={newD}
                onChange={(e) => setNewD(Number(e.target.value) || 600)}
                placeholder="D mm"
                className="col-span-2 px-2 py-1.5 rounded-lg border border-slate-300 text-xs"
              />
              <button
                type="button"
                onClick={addItem}
                className="col-span-2 rounded-lg bg-[#0e4b5d] text-white text-xs font-bold inline-flex items-center justify-center cursor-pointer"
                aria-label="Add item to floor plan"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="space-y-1.5 max-h-36 overflow-y-auto pt-1">
              {placements.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs"
                >
                  <span className="font-medium text-slate-800 truncate">{item.label}</span>
                  <span className="text-slate-500 font-mono shrink-0">
                    {item.widthMm}×{item.depthMm}
                  </span>
                  <button
                    type="button"
                    aria-label={`Remove ${item.label}`}
                    onClick={() =>
                      setPlacements((prev) => prev.filter((p) => p.id !== item.id))
                    }
                    className="text-slate-400 hover:text-rose-600 bg-transparent border-0 cursor-pointer p-0.5"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={handleSave}
            className="w-full py-2.5 rounded-xl bg-[#0e4b5d] hover:bg-[#09323e] disabled:opacity-60 text-white text-xs sm:text-sm font-bold cursor-pointer transition-colors"
          >
            {busy ? "Saving..." : "Save new plan version"}
          </button>

          {feedback && (
            <p role="status" className="text-xs text-[#0e4b5d] font-medium m-0">
              {feedback}
            </p>
          )}
        </div>

        {/* Interactive 2D / 3D Perspective Floor Plan Preview */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 m-0">
                {activePlan
                  ? `${activePlan.title} (${activePlan.planRef} · v${activePlan.versionNumber})`
                  : `${title} (Draft preview)`}
              </h3>
              <p className="text-xs text-slate-500 m-0 mt-0.5">
                {displayLen} mm × {displayWid} mm · Ceiling {displayCeil} mm · {areaSqm} m²
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setViewMode("2D")}
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                  viewMode === "2D"
                    ? "bg-[#0e4b5d] text-white border-[#0e4b5d]"
                    : "bg-white text-slate-700 border-slate-200"
                }`}
              >
                <Layers className="w-3.5 h-3.5" /> 2D Plan
              </button>
              <button
                type="button"
                onClick={() => setViewMode("3D")}
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                  viewMode === "3D"
                    ? "bg-[#0e4b5d] text-white border-[#0e4b5d]"
                    : "bg-white text-slate-700 border-slate-200"
                }`}
              >
                <Box className="w-3.5 h-3.5" /> 3D Tilt
              </button>
              {viewMode === "3D" && (
                <button
                  type="button"
                  onClick={() => setTiltDeg((t) => (t >= 54 ? 26 : t + 14))}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 text-slate-700 bg-white cursor-pointer"
                  title="Rotate 3D angle"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <div
            className="flex-1 min-h-[300px] bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-center overflow-hidden p-6"
            style={{ perspective: "900px" }}
          >
            <div
              className="transition-transform duration-300"
              style={{
                transform:
                  viewMode === "3D"
                    ? `rotateX(${tiltDeg}deg) rotateZ(-14deg)`
                    : "none",
              }}
            >
              <svg
                width={roomPxW + 64}
                height={roomPxH + 56}
                viewBox={`0 0 ${roomPxW + 64} ${roomPxH + 56}`}
                role="img"
                aria-label="Room floor plan preview with measurements"
              >
                {/* Dimension line top */}
                <line x1={32} y1={18} x2={32 + roomPxW} y2={18} stroke="#0e4b5d" strokeWidth="1.2" />
                <text
                  x={32 + roomPxW / 2}
                  y={13}
                  textAnchor="middle"
                  className="fill-[#0e4b5d] text-[11px] font-mono font-bold"
                >
                  {displayLen} mm
                </text>
                {/* Dimension line left */}
                <text
                  x={12}
                  y={32 + roomPxH / 2}
                  textAnchor="middle"
                  transform={`rotate(-90 12 ${32 + roomPxH / 2})`}
                  className="fill-[#0e4b5d] text-[11px] font-mono font-bold"
                >
                  {displayWid} mm
                </text>
                {/* Floor surface */}
                <rect
                  x={32}
                  y={30}
                  width={roomPxW}
                  height={roomPxH}
                  fill="#ffffff"
                  stroke="#0e4b5d"
                  strokeWidth={2.5}
                  rx={4}
                />
                {/* Placed items */}
                {displayItems.map((item) => {
                  const ix = 32 + item.xMm * scale;
                  const iy = 30 + item.yMm * scale;
                  const iw = Math.max(24, item.widthMm * scale);
                  const ih = Math.max(20, item.depthMm * scale);
                  return (
                    <g key={item.id}>
                      {viewMode === "3D" && (
                        <rect
                          x={ix + 5}
                          y={iy + 6}
                          width={iw}
                          height={ih}
                          fill="#cbd5e1"
                          opacity={0.7}
                          rx={3}
                        />
                      )}
                      <rect
                        x={ix}
                        y={iy}
                        width={iw}
                        height={ih}
                        fill="#00A88F"
                        fillOpacity={0.18}
                        stroke="#0e4b5d"
                        strokeWidth={1.6}
                        rx={3}
                      />
                      <text
                        x={ix + iw / 2}
                        y={iy + ih / 2 + 3}
                        textAnchor="middle"
                        className="fill-slate-900 text-[10px] font-semibold"
                      >
                        {item.label}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>

          {/* Clear Version-Approval Bar */}
          {savedPlans.length > 0 && (
            <div className="border-t border-slate-100 pt-4 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-slate-600">Saved versions:</span>
                {savedPlans.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedPlanId(p.id)}
                    className={`px-3 py-1 rounded-full text-xs font-semibold border cursor-pointer ${
                      activePlan?.id === p.id
                        ? "bg-[#0e4b5d] text-white border-[#0e4b5d]"
                        : "bg-slate-50 text-slate-700 border-slate-200"
                    }`}
                  >
                    v{p.versionNumber} · {p.status === "APPROVED" ? "Approved" : "Pending"}
                  </button>
                ))}
              </div>

              {activePlan && (
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-0.5 text-xs">
                    {activePlan.status === "APPROVED" ? (
                      <div className="flex items-center gap-1.5 text-emerald-800 font-bold">
                        <CheckCircle2 className="w-4 h-4" />
                        Version {activePlan.versionNumber} approved by {activePlan.approvedByEmail}
                      </div>
                    ) : (
                      <div className="font-bold text-slate-900">
                        Approve version {activePlan.versionNumber} ({activePlan.planRef})
                      </div>
                    )}
                    <div className="text-slate-500">
                      {activePlan.approvedAt
                        ? `Approved on ${new Date(activePlan.approvedAt).toLocaleString()}`
                        : isLoggedIn
                        ? "Recording approval locks this revision into the project audit log."
                        : "Sign in to record an authorized version approval."}
                    </div>
                  </div>
                  {activePlan.status !== "APPROVED" && isLoggedIn && (
                    <div className="flex items-center gap-2 shrink-0">
                      <input
                        type="text"
                        value={approvalNote}
                        onChange={(e) => setApprovalNote(e.target.value)}
                        placeholder="Approval note (optional)"
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                      />
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleApprove(activePlan.id)}
                        className="px-3.5 py-1.5 rounded-lg bg-[#00A88F] hover:bg-[#008f7a] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                      >
                        Approve v{activePlan.versionNumber}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
