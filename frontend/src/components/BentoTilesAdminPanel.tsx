import React, { useState, useEffect, useCallback } from "react";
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

      {/* Control Banner */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-bold text-slate-900 m-0">
              Craft Bento Tiles &amp; Showcase Promotions
            </h2>
            <Tag color={isAdmin ? "blue" : "purple"} className="font-semibold">
              {isAdmin ? "Admin Publisher" : "Advertising Manager"}
            </Tag>
          </div>
          <p className="text-xs text-slate-500 mt-1 max-w-xl">
            Configure tiles, reduce corner radius for sleek modern aesthetics, change background colors and gradients, attach motion effects, add promotional banners with CTA buttons, and configure sliding announcement ribbons.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Popconfirm
            title="Reset tiles to original showroom defaults?"
            onConfirm={handleResetDefaults}
            okText="Reset"
            cancelText="Cancel"
          >
            <Button icon={<FiRefreshCw />} danger disabled={saving}>
              Reset Defaults
            </Button>
          </Popconfirm>

          <Button
            icon={<FiSliders />}
            onClick={() => setEditorModalOpen(true)}
            className="font-medium"
          >
            Detailed Tile Customizer
          </Button>

          {!isAdmin && (
            <Button
              onClick={() => handleSave(true)}
              loading={saving}
              className="bg-purple-600 text-white hover:bg-purple-700 border-none font-semibold"
            >
              Submit for Approval
            </Button>
          )}

          <Button
            type="primary"
            onClick={() => handleSave(false)}
            loading={saving}
            className="bg-[#0e4b5d] hover:bg-[#093542] text-white font-bold"
          >
            {isAdmin ? "Save & Publish Live" : "Publish Changes"}
          </Button>
        </div>
      </div>

      {/* Global Section & Corner Radius Settings */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
        <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
          <span className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
            <FiZap className="text-teal-600" />
            Global Section Header &amp; Reduced Component Radius
          </span>
          <span className="text-xs text-slate-500 font-mono">
            Active: <strong>{config.cornerRadius}</strong> ({radiusClasses.container})
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="text-xs font-medium text-slate-600 block mb-1">
              Section Tag / Category Label
            </label>
            <Input
              value={config.sectionTag}
              onChange={(e) =>
                setConfig((prev) => ({ ...prev, sectionTag: e.target.value }))
              }
              placeholder="e.g. CATEGORIES & COLLECTIONS"
            />
          </div>

          <div>
            <label className="text-xs font-medium text-slate-600 block mb-1">
              Section Main Heading
            </label>
            <Input
              value={config.sectionTitle}
              onChange={(e) =>
                setConfig((prev) => ({ ...prev, sectionTitle: e.target.value }))
              }
              placeholder="e.g. Shop by Specialty Craft"
            />
          </div>

          <div>
            <label className="text-xs font-medium text-slate-600 block mb-1">
              Corner Radius of All Components (Reduce or Adjust)
            </label>
            <Select
              value={config.cornerRadius}
              onChange={(val: BentoRadiusPreset) =>
                setConfig((prev) => ({ ...prev, cornerRadius: val }))
              }
              className="w-full"
              options={[
                { value: "sm", label: "Sharp & Crisp (6px · rounded-md)" },
                { value: "md", label: "Sleek Compact (10px · rounded-lg)" },
                { value: "lg", label: "Refined Modern (14px · rounded-xl) [Default Reduced]" },
                { value: "xl", label: "Soft Architectural (16px · rounded-2xl)" },
                { value: "2xl", label: "Gentle Rounded (20px · rounded-2xl)" },
                { value: "none", label: "Square Box (0px · rounded-none)" },
                { value: "3xl", label: "Bulky Rounded (24px · rounded-3xl)" },
              ]}
            />
          </div>
        </div>
      </div>

      {/* Tiles Management Grid Overview */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
        <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
          <span className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
            <FiEye className="text-teal-600" />
            Configured Tiles ({config.tiles.length}) &amp; Motion / Ribbon FX
          </span>
          <Button
            size="small"
            icon={<FiPlus />}
            onClick={() => setEditorModalOpen(true)}
            className="text-xs font-medium"
          >
            Add / Customize Tiles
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
