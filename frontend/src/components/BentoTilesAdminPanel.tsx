import { useState, useEffect, useCallback } from "react";
import {
  Button,
  Input,
  Select,
  Switch,
  message,
  Popconfirm,
  Tag,
  Spin,
} from "antd";
import {
  FiSliders,
  FiPlus,
  FiRefreshCw,
  FiEye,
  FiZap,
  FiEdit,
} from "react-icons/fi";
import AxiosConfig from "../Context/AxiosConfig";
import { useAuth } from "../Context/AuthContext";
import { isAdminPublisherRole } from "../../../shared/roleHelpers";
import {
  DEFAULT_BENTO_SECTION_CONFIG,
  getRadiusClasses,
  normalizeBentoSectionConfig,
  type BentoRadiusPreset,
  type BentoSectionConfig,
} from "../../../shared/bentoTilesHelpers";
import BentoTilesEditorModal, {
  BENTO_TILES_UPDATED_EVENT,
} from "./furnish/BentoTilesEditorModal";

export default function BentoTilesAdminPanel() {
  const { user } = useAuth();
  const isAdmin = isAdminPublisherRole(user?.role);
  const [msgApi, msgContextHolder] = message.useMessage();

  const [config, setConfig] = useState<BentoSectionConfig>(DEFAULT_BENTO_SECTION_CONFIG);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editorModalOpen, setEditorModalOpen] = useState(false);

  const fetchConfig = useCallback(async () => {
    try {
      setLoading(true);
      const res = await AxiosConfig.get<{ data?: BentoSectionConfig }>("/api/bento-tiles", {
        headers: { "x-no-cache": "true" },
      });
      if (res.data?.data) {
        setConfig(normalizeBentoSectionConfig(res.data.data));
      }
    } catch {
      msgApi.error("Could not load bento tiles configuration.");
    } finally {
      setLoading(false);
    }
  }, [msgApi]);

  useEffect(() => {
    void fetchConfig();
  }, [fetchConfig]);

  const handleSave = async (submitForApproval = false) => {
    try {
      setSaving(true);
      const url = submitForApproval
        ? "/api/bento-tiles?requireApproval=true"
        : "/api/bento-tiles";
      const res = await AxiosConfig.put(url, config);

      if (res.status === 202 || res.data?.requiresApproval) {
        msgApi.info(
          res.data?.message ||
            "Updates submitted for Administrator review. They will appear live once approved."
        );
        return;
      }

      const saved = normalizeBentoSectionConfig(res.data?.data || config);
      setConfig(saved);
      window.dispatchEvent(
        new CustomEvent(BENTO_TILES_UPDATED_EVENT, { detail: saved })
      );
      msgApi.success("Bento craft tiles & promotional ads published successfully!");
    } catch {
      msgApi.error("Failed to save changes. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefaults = async () => {
    try {
      setSaving(true);
      const res = await AxiosConfig.post("/api/bento-tiles/reset");
      const reset = normalizeBentoSectionConfig(res.data?.data || DEFAULT_BENTO_SECTION_CONFIG);
      setConfig(reset);
      window.dispatchEvent(
        new CustomEvent(BENTO_TILES_UPDATED_EVENT, { detail: reset })
      );
      msgApi.success("Showcase reset to showroom default layout.");
    } catch {
      msgApi.error("Failed to reset tiles.");
    } finally {
      setSaving(false);
    }
  };

  const radiusClasses = getRadiusClasses(config.cornerRadius);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        {msgContextHolder}
        <Spin size="large" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {msgContextHolder}

      {/* Control Bar */}
      <div className="bg-white border border-neutral-200 rounded-none p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <h2 className="text-xs font-extrabold uppercase tracking-[0.06em] text-neutral-900 m-0">
            Showcase
          </h2>
          <Tag color={isAdmin ? "blue" : "gold"} className="m-0 font-semibold">
            {isAdmin ? "Direct" : "Approval"}
          </Tag>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Popconfirm
            title="Reset?"
            onConfirm={handleResetDefaults}
            okText="Reset"
            cancelText="Cancel"
          >
            <Button size="small" icon={<FiRefreshCw />} danger disabled={saving}>
              Reset
            </Button>
          </Popconfirm>

          <Button
            size="small"
            icon={<FiSliders />}
            onClick={() => setEditorModalOpen(true)}
          >
            Customize
          </Button>

          {!isAdmin && (
            <Button
              size="small"
              onClick={() => handleSave(true)}
              loading={saving}
              type="primary"
              style={{ background: "#0e4b5d", borderColor: "#0e4b5d" }}
            >
              Submit
            </Button>
          )}

          {isAdmin && (
            <Button
              size="small"
              type="primary"
              onClick={() => handleSave(false)}
              loading={saving}
              style={{ background: "#0e4b5d", borderColor: "#0e4b5d" }}
            >
              Publish
            </Button>
          )}
        </div>
      </div>

      {/* Settings */}
      <div className="bg-white border border-neutral-200 rounded-none p-4">
        <div className="flex items-center justify-between mb-3 pb-2.5 border-b border-neutral-200">
          <span className="text-xs font-extrabold text-neutral-800 uppercase tracking-[0.06em] flex items-center gap-1.5">
            <FiZap className="text-teal-600" />
            Header
          </span>
          <span className="text-[11px] text-neutral-500 font-mono">
            {config.cornerRadius} ({radiusClasses.container})
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="text-xs font-bold text-neutral-700 block mb-1">
              Tag
            </label>
            <Input
              value={config.sectionTag}
              onChange={(e) =>
                setConfig((prev) => ({ ...prev, sectionTag: e.target.value }))
              }
              placeholder="CATEGORIES"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-neutral-700 block mb-1">
              Title
            </label>
            <Input
              value={config.sectionTitle}
              onChange={(e) =>
                setConfig((prev) => ({ ...prev, sectionTitle: e.target.value }))
              }
              placeholder="Title"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-neutral-700 block mb-1">
              Radius
            </label>
            <Select
              value={config.cornerRadius}
              onChange={(val: BentoRadiusPreset) =>
                setConfig((prev) => ({ ...prev, cornerRadius: val }))
              }
              className="w-full"
              options={[
                { value: "none", label: "None (0px)" },
                { value: "sm", label: "Small (6px)" },
                { value: "md", label: "Medium (10px)" },
                { value: "lg", label: "Large (14px)" },
                { value: "xl", label: "XL (16px)" },
                { value: "2xl", label: "2XL (20px)" },
                { value: "3xl", label: "3XL (24px)" },
              ]}
            />
          </div>
        </div>
      </div>

      {/* Tiles */}
      <div className="bg-white border border-neutral-200 rounded-none p-4">
        <div className="flex items-center justify-between mb-3 pb-2.5 border-b border-neutral-200">
          <span className="text-xs font-extrabold text-neutral-800 uppercase tracking-[0.06em] flex items-center gap-1.5">
            <FiEye className="text-teal-600" />
            Tiles ({config.tiles.length})
          </span>
          <Button
            size="small"
            icon={<FiPlus />}
            onClick={() => setEditorModalOpen(true)}
          >
            Edit Tiles
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {config.tiles.map((tile, idx) => (
            <div
              key={tile.id}
              className={`p-4 border rounded-xl flex flex-col justify-between transition-all ${
                tile.isPromoAd
                  ? "border-teal-300 bg-teal-50/40"
                  : "border-slate-200 bg-slate-50/60"
              }`}
            >
              <div className="flex items-start justify-between gap-2 mb-2">
                <div className="flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-slate-800 text-white font-mono text-[11px] flex items-center justify-center font-bold">
                    {idx + 1}
                  </span>
                  <div>
                    <h4 className="font-bold text-sm text-slate-900 m-0">
                      {tile.title}
                    </h4>
                    <span className="text-[11px] text-slate-500 font-mono">
                      {tile.gridColSpan} Cols · {tile.isPromoAd ? "Promo Ad" : "Category"}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  {tile.slidingRibbon?.enabled && (
                    <Tag color="cyan" className="text-[10px]">
                      Ribbon ON
                    </Tag>
                  )}
                  {tile.motionEffect !== "none" && (
                    <Tag color="geekblue" className="text-[10px]">
                      {tile.motionEffect}
                    </Tag>
                  )}
                  <span
                    className="w-4 h-4 rounded-full border border-slate-300 shrink-0"
                    style={{
                      background:
                        tile.isGradient && tile.bgGradientEnd
                          ? `linear-gradient(135deg, ${tile.bgColor}, ${tile.bgGradientEnd})`
                          : tile.bgColor,
                    }}
                    title="Card Color"
                  />
                </div>
              </div>

              {tile.bulletPoints.length > 0 && (
                <div className="text-xs text-slate-600 line-clamp-2 my-1">
                  {tile.bulletPoints.join(" • ")}
                </div>
              )}

              <div className="flex items-center justify-between pt-3 mt-2 border-t border-slate-200/60 text-xs">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-slate-500">Active:</span>
                  <Switch
                    size="small"
                    checked={tile.isPublished}
                    onChange={(checked) =>
                      setConfig((prev) => ({
                        ...prev,
                        tiles: prev.tiles.map((t) =>
                          t.id === tile.id ? { ...t, isPublished: checked } : t
                        ),
                      }))
                    }
                  />
                </div>

                <Button
                  size="small"
                  type="link"
                  icon={<FiEdit />}
                  onClick={() => setEditorModalOpen(true)}
                  className="text-teal-700 font-semibold p-0"
                >
                  Edit Tile
                </Button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Detailed Modal Customizer */}
      <BentoTilesEditorModal
        open={editorModalOpen}
        onClose={() => setEditorModalOpen(false)}
        initialConfig={config}
        onConfigSaved={(saved) => setConfig(saved)}
      />
    </div>
  );
}
