import React, { useState, useEffect } from "react";
import {
  Modal,
  Input,
  Select,
  Switch,
  Slider,
  Button,
  message,
  Popconfirm,
  Tag,
} from "antd";
import {
  FiSliders,
  FiPlus,
  FiTrash2,
  FiRefreshCw,
  FiEye,
  FiPlay,
  FiZap,
} from "react-icons/fi";
import AxiosConfig from "../../Context/AxiosConfig";
import { useAuth } from "../../Context/AuthContext";
import { isAdminPublisherRole } from "../../../../shared/roleHelpers";
import {
  COLOR_SWATCH_PRESETS,
  DEFAULT_BENTO_SECTION_CONFIG,
  MOTION_EFFECT_PRESETS,
  getRadiusClasses,
  normalizeBentoSectionConfig,
  type BentoMotionEffect,
  type BentoRadiusPreset,
  type BentoSectionConfig,
  type BentoTileItem,
} from "../../../../shared/bentoTilesHelpers";

export const BENTO_TILES_UPDATED_EVENT = "innovista:bento-tiles-updated";

interface BentoTilesEditorModalProps {
  open: boolean;
  onClose: () => void;
  initialConfig?: BentoSectionConfig;
  onConfigSaved?: (saved: BentoSectionConfig) => void;
}

const IMAGE_PRESETS = [
  { label: "Pedestal Dining Table", url: "/assets/furnish/furnish_pedestal_table_1796498689119.jpg" },
  { label: "Cyan Lounge Chair", url: "/assets/furnish/furnish_cyan_lounge_chair_1796498689396.jpg" },
  { label: "Matte Dome Pendant Lamp", url: "/assets/furnish/furnish_pendant_lamp_1796498689956.jpg" },
  { label: "Irul Wooden Chair", url: "/assets/furnish/furnish_irul_chair_1796498690100.jpg" },
  { label: "Teal Modern Sofa", url: "/assets/furnish/hero_furnish_teal_sofa_1796498688500.jpg" },
  { label: "Interior Vignette Living", url: "/assets/furnish/furnish_interior_vignette_1796498690440.jpg" },
  { label: "Architectural Showroom", url: "/assets/products/hero-showroom.jpg" },
  { label: "Thermal Door System", url: "/assets/products/door.jpg" },
  { label: "Minimalist Window System", url: "/assets/products/window.jpg" },
];

export default function BentoTilesEditorModal({
  open,
  onClose,
  initialConfig,
  onConfigSaved,
}: BentoTilesEditorModalProps) {
  const { user } = useAuth();
  const isAdmin = isAdminPublisherRole(user?.role);
  const [msgApi, msgContextHolder] = message.useMessage();

  const [config, setConfig] = useState<BentoSectionConfig>(() =>
    initialConfig ? normalizeBentoSectionConfig(initialConfig) : DEFAULT_BENTO_SECTION_CONFIG
  );
  const [selectedTileId, setSelectedTileId] = useState<string>("");
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);

  useEffect(() => {
    if (initialConfig) {
      const normalized = normalizeBentoSectionConfig(initialConfig);
      setConfig(normalized);
      if (normalized.tiles.length > 0) {
        setSelectedTileId(normalized.tiles[0].id);
      }
    }
  }, [initialConfig, open]);

  const activeTileIndex = config.tiles.findIndex((t) => t.id === selectedTileId);
  const activeTile = activeTileIndex >= 0 ? config.tiles[activeTileIndex] : config.tiles[0];

  const updateActiveTile = (updater: Partial<BentoTileItem> | ((prev: BentoTileItem) => BentoTileItem)) => {
    if (!activeTile) return;
    setConfig((prev) => {
      const nextTiles = prev.tiles.map((item) => {
        if (item.id === activeTile.id) {
          return typeof updater === "function" ? updater(item) : { ...item, ...updater };
        }
        return item;
      });
      return { ...prev, tiles: nextTiles };
    });
  };

  const handleUploadImage = async (file: File) => {
    try {
      setUploadingImage(true);
      const fd = new FormData();
      fd.append("file", file);
      const res = await AxiosConfig.post<{ secure_url?: string; url?: string }>("/api/upload", fd);
      const url = res.data?.secure_url || res.data?.url;
      if (url) {
        updateActiveTile({ imageUrl: url });
        msgApi.success("Image uploaded successfully.");
        return;
      }
    } catch {
      // Fallback to local FileReader
    } finally {
      setUploadingImage(false);
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        updateActiveTile({ imageUrl: reader.result });
        msgApi.info("Local image loaded.");
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAddNewTile = () => {
    const newId = `tile-custom-${Date.now()}`;
    const newTile: BentoTileItem = {
      id: newId,
      tileKey: `custom_${config.tiles.length + 1}`,
      title: "New Featured Collection",
      subtitle: "Architectural Showcase",
      badgeText: "NEW ARRIVAL",
      badgeBgColor: "rgba(255, 255, 255, 0.9)",
      badgeTextColor: "#0e4b5d",
      bulletPoints: ["Handcrafted joinery", "Custom measurements", "Premium materials"],
      imageUrl: "/assets/furnish/furnish_pedestal_table_1796498689119.jpg",
      imageAlt: "Showcase Furniture",
      categorySlug: "table",
      gridColSpan: 6,
      isPromoAd: false,
      isPublished: true,
      bgColor: "#f6f7f9",
      isGradient: false,
      textColor: "#0f172a",
      accentColor: "#0e4b5d",
      buttons: [
        {
          id: `btn-${Date.now()}`,
          label: "View Collection →",
          url: "/shop",
          actionType: "link",
          variant: "primary",
        },
      ],
      motionEffect: "float",
      slidingRibbon: {
        enabled: false,
        text: "⚡ SPECIAL PROMOTION • FREE DELIVERY ON ORDERS OVER LKR 45,000",
        speedSec: 16,
        bgColor: "#0e4b5d",
        textColor: "#ffffff",
        position: "top",
      },
    };

    setConfig((prev) => ({
      ...prev,
      tiles: [...prev.tiles, newTile],
    }));
    setSelectedTileId(newId);
    msgApi.success("New tile added.");
  };

  const handleRemoveTile = (tileId: string) => {
    if (config.tiles.length <= 1) {
      msgApi.warning("At least one craft tile must be retained in the showcase.");
      return;
    }
    const remaining = config.tiles.filter((t) => t.id !== tileId);
    setConfig((prev) => ({ ...prev, tiles: remaining }));
    setSelectedTileId(remaining[0]?.id || "");
    msgApi.info("Tile removed from grid.");
  };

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
        onClose();
        return;
      }

      const saved = normalizeBentoSectionConfig(res.data?.data || config);
      setConfig(saved);
      window.dispatchEvent(
        new CustomEvent(BENTO_TILES_UPDATED_EVENT, { detail: saved })
      );
      if (onConfigSaved) onConfigSaved(saved);
      msgApi.success("Bento craft tiles & promotional ads published successfully!");
      onClose();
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
      setSelectedTileId(reset.tiles[0]?.id || "");
      window.dispatchEvent(
        new CustomEvent(BENTO_TILES_UPDATED_EVENT, { detail: reset })
      );
      if (onConfigSaved) onConfigSaved(reset);
      msgApi.success("Showcase reset to default layout.");
    } catch {
      msgApi.error("Failed to reset tiles.");
    } finally {
      setSaving(false);
    }
  };

  const radiusClasses = getRadiusClasses(config.cornerRadius);

  return (
    <>
      {msgContextHolder}
      <Modal
        title={
          <div className="flex items-center gap-2 text-slate-800">
            <FiSliders className="text-teal-600 text-lg" />
            <span className="font-bold text-base">
              Edit Craft Bento Tiles &amp; Promotional Ads
            </span>
            <Tag color={isAdmin ? "blue" : "purple"} className="ml-2 font-medium">
              {isAdmin ? "Admin Publisher" : "Advertising Manager"}
            </Tag>
          </div>
        }
        open={open}
        onCancel={onClose}
        width={1050}
        footer={null}
        destroyOnHidden
        className="bento-editor-modal"
      >
        <div className="space-y-6 pt-2 pb-4 max-h-[80vh] overflow-y-auto pr-1">
          {/* Section 1: Global Section & Component Radius Controls */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                <FiZap className="text-teal-600" />
                Section Header &amp; Reduced Component Radius
              </span>
              <Tag color="cyan" className="font-mono text-xs">
                Active Radius: {config.cornerRadius} ({radiusClasses.container})
              </Tag>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-medium text-slate-600 block mb-1">
                  Tag / Subheading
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
                  Main Section Title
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
                  Corner Radius of All Components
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
                    { value: "lg", label: "Refined Modern (14px · rounded-xl) [Reduced Default]" },
                    { value: "xl", label: "Soft Architectural (16px · rounded-2xl)" },
                    { value: "2xl", label: "Gentle Rounded (20px · rounded-2xl)" },
                    { value: "none", label: "Sharp Box (0px · rounded-none)" },
                    { value: "3xl", label: "Large Rounded (24px · rounded-3xl)" },
                  ]}
                />
              </div>
            </div>
          </div>

          {/* Section 2: Tiles Selector Bar */}
          <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2 overflow-x-auto">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider whitespace-nowrap">
                Select Tile:
              </span>
              {config.tiles.map((tile, idx) => {
                const isSelected = (activeTile?.id || "") === tile.id;
                return (
                  <button
                    key={tile.id}
                    type="button"
                    onClick={() => setSelectedTileId(tile.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap border ${
                      isSelected
                        ? "bg-[#0e4b5d] text-white border-[#0e4b5d] shadow-sm"
                        : "bg-white text-slate-700 border-slate-200 hover:border-teal-600 hover:text-teal-700"
                    }`}
                  >
                    <span>{idx + 1}.</span>
                    <span>{tile.title || `Tile ${idx + 1}`}</span>
                    {tile.isPromoAd && (
                      <span className="w-2 h-2 rounded-full bg-amber-400" title="Promotional Ad Banner" />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <Button
                size="small"
                icon={<FiPlus />}
                onClick={handleAddNewTile}
                className="text-xs font-semibold"
              >
                Add Tile
              </Button>
            </div>
          </div>

          {/* Section 3: Active Tile Detail Editor */}
          {activeTile && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left Column: Form Controls (7 cols) */}
              <div className="lg:col-span-7 space-y-4">
                {/* Tile Type & Grid Placement */}
                <div className="p-3.5 bg-white border border-slate-200 rounded-xl space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <span className="text-xs font-bold text-slate-700">Tile Mode:</span>
                      <Switch
                        checked={activeTile.isPromoAd}
                        onChange={(checked) => updateActiveTile({ isPromoAd: checked })}
                        checkedChildren="Ad / Promo Banner"
                        unCheckedChildren="Category Tile"
                      />
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-xs font-medium text-slate-600">Active:</span>
                      <Switch
                        checked={activeTile.isPublished}
                        onChange={(checked) => updateActiveTile({ isPublished: checked })}
                      />
                      <Popconfirm
                        title="Remove this tile from the grid?"
                        onConfirm={() => handleRemoveTile(activeTile.id)}
                        okText="Remove"
                        cancelText="Cancel"
                      >
                        <Button
                          size="small"
                          danger
                          icon={<FiTrash2 />}
                          type="text"
                          className="text-xs"
                        />
                      </Popconfirm>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100">
                    <div>
                      <label className="text-xs font-medium text-slate-600 block mb-1">
                        Column Width (12-Grid)
                      </label>
                      <Select
                        value={activeTile.gridColSpan}
                        onChange={(val) => updateActiveTile({ gridColSpan: val })}
                        className="w-full"
                        options={[
                          { value: 5, label: "5 Columns (~42% width)" },
                          { value: 6, label: "6 Columns (50% half width)" },
                          { value: 7, label: "7 Columns (~58% width)" },
                          { value: 12, label: "12 Columns (100% full width)" },
                          { value: 4, label: "4 Columns (33% third width)" },
                        ]}
                      />
                    </div>

                    <div>
                      <label className="text-xs font-medium text-slate-600 block mb-1">
                        Category Slug
                      </label>
                      <Input
                        value={activeTile.categorySlug || ""}
                        onChange={(e) => updateActiveTile({ categorySlug: e.target.value })}
                        placeholder="e.g. table, chair, lamp"
                      />
                    </div>
                  </div>
                </div>

                {/* Typography & Badge */}
                <div className="p-3.5 bg-white border border-slate-200 rounded-xl space-y-3">
                  <span className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
                    Content &amp; Typography
                  </span>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-medium text-slate-600 block mb-1">
                        Card Title
                      </label>
                      <Input
                        value={activeTile.title}
                        onChange={(e) => updateActiveTile({ title: e.target.value })}
                        placeholder="e.g. Table, Chairs, 30% OFFER"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-medium text-slate-600 block mb-1">
                        Badge Label
                      </label>
                      <Input
                        value={activeTile.badgeText || ""}
                        onChange={(e) => updateActiveTile({ badgeText: e.target.value })}
                        placeholder="e.g. 1230+ Items, GET DISCOUNT"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-medium text-slate-600 block mb-1">
                      Bullet Points / Subcategory Items (comma separated)
                    </label>
                    <Input.TextArea
                      rows={2}
                      value={activeTile.bulletPoints.join(", ")}
                      onChange={(e) =>
                        updateActiveTile({
                          bulletPoints: e.target.value
                            .split(",")
                            .map((s) => s.trim())
                            .filter(Boolean),
                        })
                      }
                      placeholder="e.g. Folding table, Minimalist desk, Pedestal dining table"
                    />
                  </div>
                </div>

                {/* Custom Colors & Presets */}
                <div className="p-3.5 bg-white border border-slate-200 rounded-xl space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                      Tile Colors &amp; Gradients
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs text-slate-500">Gradient:</span>
                      <Switch
                        size="small"
                        checked={activeTile.isGradient}
                        onChange={(checked) => updateActiveTile({ isGradient: checked })}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <div>
                      <label className="text-[11px] font-medium text-slate-500 block mb-1">
                        Background 1
                      </label>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="color"
                          value={activeTile.bgColor}
                          onChange={(e) => updateActiveTile({ bgColor: e.target.value })}
                          className="w-7 h-7 rounded border border-slate-200 cursor-pointer p-0"
                        />
                        <Input
                          size="small"
                          value={activeTile.bgColor}
                          onChange={(e) => updateActiveTile({ bgColor: e.target.value })}
                          className="font-mono text-xs"
                        />
                      </div>
                    </div>

                    {activeTile.isGradient && (
                      <div>
                        <label className="text-[11px] font-medium text-slate-500 block mb-1">
                          Gradient End
                        </label>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="color"
                            value={activeTile.bgGradientEnd || "#082a35"}
                            onChange={(e) => updateActiveTile({ bgGradientEnd: e.target.value })}
                            className="w-7 h-7 rounded border border-slate-200 cursor-pointer p-0"
                          />
                          <Input
                            size="small"
                            value={activeTile.bgGradientEnd || "#082a35"}
                            onChange={(e) => updateActiveTile({ bgGradientEnd: e.target.value })}
                            className="font-mono text-xs"
                          />
                        </div>
                      </div>
                    )}

                    <div>
                      <label className="text-[11px] font-medium text-slate-500 block mb-1">
                        Text Color
                      </label>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="color"
                          value={activeTile.textColor}
                          onChange={(e) => updateActiveTile({ textColor: e.target.value })}
                          className="w-7 h-7 rounded border border-slate-200 cursor-pointer p-0"
                        />
                        <Input
                          size="small"
                          value={activeTile.textColor}
                          onChange={(e) => updateActiveTile({ textColor: e.target.value })}
                          className="font-mono text-xs"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="text-[11px] font-medium text-slate-500 block mb-1">
                        Accent Color
                      </label>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="color"
                          value={activeTile.accentColor}
                          onChange={(e) => updateActiveTile({ accentColor: e.target.value })}
                          className="w-7 h-7 rounded border border-slate-200 cursor-pointer p-0"
                        />
                        <Input
                          size="small"
                          value={activeTile.accentColor}
                          onChange={(e) => updateActiveTile({ accentColor: e.target.value })}
                          className="font-mono text-xs"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Quick Color Swatches */}
                  <div className="pt-2 border-t border-slate-100">
                    <span className="text-[11px] font-medium text-slate-400 block mb-1.5">
                      1-Click Architectural Color Palettes:
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {COLOR_SWATCH_PRESETS.map((swatch) => (
                        <button
                          key={swatch.label}
                          type="button"
                          onClick={() =>
                            updateActiveTile({
                              bgColor: swatch.bg,
                              bgGradientEnd: swatch.gradientEnd,
                              isGradient: Boolean(swatch.gradientEnd),
                              textColor: swatch.text,
                              accentColor: swatch.accent,
                            })
                          }
                          className="px-2 py-1 rounded-md text-[11px] font-medium border border-slate-200 hover:border-slate-400 flex items-center gap-1 cursor-pointer bg-white"
                        >
                          <span
                            className="w-3 h-3 rounded-full border border-slate-300"
                            style={{
                              background: swatch.gradientEnd
                                ? `linear-gradient(135deg, ${swatch.bg}, ${swatch.gradientEnd})`
                                : swatch.bg,
                            }}
                          />
                          <span>{swatch.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Motion Effects & Sliding Ribbon */}
                <div className="p-3.5 bg-white border border-slate-200 rounded-xl space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1">
                      <FiPlay className="text-teal-600" />
                      Motion Effects &amp; Sliding Ribbon
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-medium text-slate-600 block mb-1">
                        Motion Effect
                      </label>
                      <Select
                        value={activeTile.motionEffect || "float"}
                        onChange={(val: BentoMotionEffect) => updateActiveTile({ motionEffect: val })}
                        className="w-full"
                        options={MOTION_EFFECT_PRESETS.map((m) => ({
                          value: m.id,
                          label: `${m.label} (${m.description})`,
                        }))}
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-xs font-medium text-slate-600">
                          Sliding Ribbon Ticker
                        </label>
                        <Switch
                          size="small"
                          checked={Boolean(activeTile.slidingRibbon?.enabled)}
                          onChange={(checked) =>
                            updateActiveTile((prev) => ({
                              ...prev,
                              slidingRibbon: {
                                enabled: checked,
                                text:
                                  prev.slidingRibbon?.text ||
                                  "⚡ SPECIAL PROMOTION • FREE WHITE-GLOVE DISPATCH",
                                speedSec: prev.slidingRibbon?.speedSec || 16,
                                bgColor: prev.slidingRibbon?.bgColor || prev.accentColor,
                                textColor: prev.slidingRibbon?.textColor || "#ffffff",
                                position: prev.slidingRibbon?.position || "top",
                              },
                            }))
                          }
                        />
                      </div>
                      <Input
                        disabled={!activeTile.slidingRibbon?.enabled}
                        value={activeTile.slidingRibbon?.text || ""}
                        onChange={(e) =>
                          updateActiveTile((prev) => ({
                            ...prev,
                            slidingRibbon: {
                              enabled: true,
                              text: e.target.value,
                              speedSec: prev.slidingRibbon?.speedSec || 16,
                              bgColor: prev.slidingRibbon?.bgColor || prev.accentColor,
                              textColor: prev.slidingRibbon?.textColor || "#ffffff",
                              position: prev.slidingRibbon?.position || "top",
                            },
                          }))
                        }
                        placeholder="e.g. ⚡ FLASH 30% OFF • USE CODE FURNISH30"
                      />
                    </div>
                  </div>

                  {activeTile.slidingRibbon?.enabled && (
                    <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100">
                      <div>
                        <label className="text-[11px] text-slate-500 block mb-1">
                          Scroll Speed ({activeTile.slidingRibbon.speedSec || 16}s)
                        </label>
                        <Slider
                          min={6}
                          max={30}
                          value={activeTile.slidingRibbon.speedSec || 16}
                          onChange={(val) =>
                            updateActiveTile((prev) => ({
                              ...prev,
                              slidingRibbon: {
                                ...prev.slidingRibbon!,
                                speedSec: val,
                              },
                            }))
                          }
                        />
                      </div>

                      <div>
                        <label className="text-[11px] text-slate-500 block mb-1">
                          Ribbon Position
                        </label>
                        <Select
                          size="small"
                          value={activeTile.slidingRibbon.position || "top"}
                          onChange={(val: "top" | "bottom") =>
                            updateActiveTile((prev) => ({
                              ...prev,
                              slidingRibbon: {
                                ...prev.slidingRibbon!,
                                position: val,
                              },
                            }))
                          }
                          className="w-full"
                          options={[
                            { value: "top", label: "Top Edge" },
                            { value: "bottom", label: "Bottom Edge" },
                          ]}
                        />
                      </div>

                      <div>
                        <label className="text-[11px] text-slate-500 block mb-1">
                          Ribbon Colors
                        </label>
                        <div className="flex items-center gap-1">
                          <input
                            type="color"
                            value={activeTile.slidingRibbon.bgColor || "#0e4b5d"}
                            onChange={(e) =>
                              updateActiveTile((prev) => ({
                                ...prev,
                                slidingRibbon: {
                                  ...prev.slidingRibbon!,
                                  bgColor: e.target.value,
                                },
                              }))
                            }
                            className="w-6 h-6 rounded cursor-pointer p-0 border border-slate-200"
                            title="Background"
                          />
                          <input
                            type="color"
                            value={activeTile.slidingRibbon.textColor || "#ffffff"}
                            onChange={(e) =>
                              updateActiveTile((prev) => ({
                                ...prev,
                                slidingRibbon: {
                                  ...prev.slidingRibbon!,
                                  textColor: e.target.value,
                                },
                              }))
                            }
                            className="w-6 h-6 rounded cursor-pointer p-0 border border-slate-200"
                            title="Text"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Image Selection & Upload */}
                <div className="p-3.5 bg-white border border-slate-200 rounded-xl space-y-3">
                  <span className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
                    Product Image &amp; Media Asset
                  </span>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="text-xs font-medium text-slate-600 block mb-1">
                        Preset Showroom Asset
                      </label>
                      <Select
                        placeholder="Choose preset asset"
                        className="w-full"
                        onChange={(val) => updateActiveTile({ imageUrl: val })}
                        options={IMAGE_PRESETS.map((p) => ({
                          value: p.url,
                          label: p.label,
                        }))}
                      />
                    </div>

                    <div>
                      <label className="text-xs font-medium text-slate-600 block mb-1">
                        Upload Image {uploadingImage && <span className="text-teal-600 font-semibold">(Uploading...)</span>}
                      </label>
                      <input
                        type="file"
                        accept="image/*"
                        disabled={uploadingImage}
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) void handleUploadImage(f);
                        }}
                        className="text-xs file:mr-2 file:py-1 file:px-2 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-teal-50 file:text-teal-700 hover:file:bg-teal-100 cursor-pointer disabled:opacity-50"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] font-medium text-slate-500 block mb-1">
                      Direct Image URL
                    </label>
                    <Input
                      size="small"
                      value={activeTile.imageUrl}
                      onChange={(e) => updateActiveTile({ imageUrl: e.target.value })}
                      placeholder="e.g. /assets/furnish/furnish_pedestal_table_1796498689119.jpg"
                    />
                  </div>
                </div>

                {/* Promotional Buttons & Coupon Code */}
                <div className="p-3.5 bg-white border border-slate-200 rounded-xl space-y-3">
                  <span className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
                    Action Buttons &amp; Coupon Codes
                  </span>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-medium text-slate-600 block mb-1">
                        Coupon Code
                      </label>
                      <Input
                        value={activeTile.couponCode || ""}
                        onChange={(e) => updateActiveTile({ couponCode: e.target.value })}
                        placeholder="e.g. FURNISH30"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-medium text-slate-600 block mb-1">
                        Coupon Button Label
                      </label>
                      <Input
                        value={activeTile.couponLabel || "Copy Code"}
                        onChange={(e) => updateActiveTile({ couponLabel: e.target.value })}
                        placeholder="Copy Code"
                      />
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-100">
                    <span className="text-xs font-medium text-slate-600 block mb-2">
                      Primary CTA Button
                    </span>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      <div>
                        <Input
                          size="small"
                          placeholder="Label (e.g. View All)"
                          value={activeTile.buttons[0]?.label || ""}
                          onChange={(e) => {
                            const newBtns = [...activeTile.buttons];
                            if (newBtns[0]) {
                              newBtns[0] = { ...newBtns[0], label: e.target.value };
                            } else {
                              newBtns.push({
                                id: `btn-${Date.now()}`,
                                label: e.target.value,
                                url: "/shop",
                                variant: "primary",
                              });
                            }
                            updateActiveTile({ buttons: newBtns });
                          }}
                        />
                      </div>
                      <div>
                        <Input
                          size="small"
                          placeholder="URL / Route Link"
                          value={activeTile.buttons[0]?.url || ""}
                          onChange={(e) => {
                            const newBtns = [...activeTile.buttons];
                            if (newBtns[0]) {
                              newBtns[0] = { ...newBtns[0], url: e.target.value };
                            }
                            updateActiveTile({ buttons: newBtns });
                          }}
                        />
                      </div>
                      <div>
                        <Select
                          size="small"
                          className="w-full"
                          value={activeTile.buttons[0]?.variant || "primary"}
                          onChange={(val: "primary" | "secondary" | "outline" | "white" | "dark") => {
                            const newBtns = [...activeTile.buttons];
                            if (newBtns[0]) {
                              newBtns[0] = { ...newBtns[0], variant: val };
                            }
                            updateActiveTile({ buttons: newBtns });
                          }}
                          options={[
                            { value: "primary", label: "Primary Teal" },
                            { value: "white", label: "Clean White" },
                            { value: "dark", label: "Dark Slate" },
                            { value: "outline", label: "Outline" },
                          ]}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Column: Live Card Preview (5 cols) */}
              <div className="lg:col-span-5 space-y-3">
                <span className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                  <FiEye className="text-teal-600" />
                  Live Card Preview (Reduced Radius: {config.cornerRadius})
                </span>

                {/* Simulated Live Tile Preview Box */}
                <div
                  className={`p-6 relative overflow-hidden flex flex-col justify-between border border-slate-200/60 transition-all min-h-[360px] ${
                    radiusClasses.container
                  } ${
                    activeTile.motionEffect === "float"
                      ? "bento-motion-float shadow-lg"
                      : activeTile.motionEffect === "pulse"
                      ? "bento-motion-pulse shadow-md"
                      : "shadow-md"
                  }`}
                  style={{
                    background: activeTile.isGradient && activeTile.bgGradientEnd
                      ? `linear-gradient(135deg, ${activeTile.bgColor}, ${activeTile.bgGradientEnd})`
                      : activeTile.bgColor,
                    color: activeTile.textColor,
                  }}
                >
                  {/* Shimmer sweep effect if enabled */}
                  {activeTile.motionEffect === "shimmer" && (
                    <div className="bento-shimmer-beam" />
                  )}

                  {/* Sliding Marquee Ribbon if enabled at top */}
                  {activeTile.slidingRibbon?.enabled &&
                    activeTile.slidingRibbon.position === "top" && (
                      <div
                        className="absolute top-0 left-0 right-0 overflow-hidden py-1 px-2 text-[10px] font-bold tracking-wider z-20 bento-sliding-ribbon-container"
                        style={{
                          background: activeTile.slidingRibbon.bgColor,
                          color: activeTile.slidingRibbon.textColor,
                          "--bento-ribbon-duration": `${activeTile.slidingRibbon.speedSec || 16}s`,
                        } as React.CSSProperties}
                      >
                        <div className="bento-sliding-ribbon-track">
                          <span className="pr-8">{activeTile.slidingRibbon.text}</span>
                          <span className="pr-8">{activeTile.slidingRibbon.text}</span>
                        </div>
                      </div>
                    )}

                  <div className={`relative z-10 ${activeTile.slidingRibbon?.enabled ? "pt-4" : ""}`}>
                    {activeTile.badgeText && (
                      <span
                        className={`inline-block text-[11px] font-bold px-2.5 py-1 mb-3 ${radiusClasses.badge}`}
                        style={{
                          background: activeTile.badgeBgColor || "rgba(255,255,255,0.85)",
                          color: activeTile.badgeTextColor || "#64748b",
                        }}
                      >
                        {activeTile.badgeText}
                      </span>
                    )}

                    <h3 className="text-2xl font-extrabold tracking-tight" style={{ color: activeTile.textColor }}>
                      {activeTile.title}
                    </h3>

                    {activeTile.bulletPoints.length > 0 && (
                      <ul className="mt-3 space-y-1 text-xs font-medium opacity-85">
                        {activeTile.bulletPoints.map((bp, i) => (
                          <li key={i}>{bp}</li>
                        ))}
                      </ul>
                    )}

                    {/* Action buttons preview */}
                    <div className="mt-5 flex flex-wrap items-center gap-2">
                      {activeTile.buttons.map((b) => (
                        <span
                          key={b.id}
                          className={`text-xs font-bold py-1.5 px-3 inline-flex items-center gap-1 cursor-default ${radiusClasses.button} ${
                            b.variant === "white"
                              ? "bg-white text-slate-900 shadow-sm"
                              : b.variant === "dark"
                              ? "bg-slate-900 text-white"
                              : b.variant === "outline"
                              ? "border border-current"
                              : "text-white shadow-sm"
                          }`}
                          style={{
                            background:
                              b.variant === "primary"
                                ? activeTile.accentColor
                                : undefined,
                          }}
                        >
                          {b.label}
                        </span>
                      ))}

                      {activeTile.couponCode && (
                        <div className="flex items-center gap-1.5 ml-auto">
                          <span className="font-mono text-xs font-bold px-2 py-1 rounded bg-black/20 border border-white/20">
                            {activeTile.couponCode}
                          </span>
                          <span className="text-[11px] bg-white text-slate-900 font-bold px-2 py-1 rounded shadow-xs">
                            {activeTile.couponLabel || "Copy"}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Product Image preview */}
                  {activeTile.imageUrl && (
                    <div className="mt-4 max-w-[200px] self-end relative z-10">
                      <img
                        src={activeTile.imageUrl}
                        alt={activeTile.imageAlt || activeTile.title}
                        className={`w-full h-auto object-contain drop-shadow-md ${radiusClasses.image}`}
                      />
                    </div>
                  )}

                  {/* Sliding Marquee Ribbon if enabled at bottom */}
                  {activeTile.slidingRibbon?.enabled &&
                    activeTile.slidingRibbon.position === "bottom" && (
                      <div
                        className="absolute bottom-0 left-0 right-0 overflow-hidden py-1 px-2 text-[10px] font-bold tracking-wider z-20 bento-sliding-ribbon-container"
                        style={{
                          background: activeTile.slidingRibbon.bgColor,
                          color: activeTile.slidingRibbon.textColor,
                          "--bento-ribbon-duration": `${activeTile.slidingRibbon.speedSec || 16}s`,
                        } as React.CSSProperties}
                      >
                        <div className="bento-sliding-ribbon-track">
                          <span className="pr-8">{activeTile.slidingRibbon.text}</span>
                          <span className="pr-8">{activeTile.slidingRibbon.text}</span>
                        </div>
                      </div>
                    )}
                </div>

                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 space-y-1">
                  <div className="font-bold flex items-center gap-1">
                    <FiZap /> Component Radius Note
                  </div>
                  <div>
                    The radius selected (currently <strong>{config.cornerRadius}</strong>) applies across all 4+ cards, inner product photos, promotional badges, and action buttons for a unified, modern aesthetic.
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Section 4: Modal Actions Bar */}
          <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <Popconfirm
              title="Reset all bento tiles to showroom default layout?"
              onConfirm={handleResetDefaults}
              okText="Yes, Reset"
              cancelText="Cancel"
            >
              <Button icon={<FiRefreshCw />} danger disabled={saving}>
                Reset to Defaults
              </Button>
            </Popconfirm>

            <div className="flex items-center gap-2">
              <Button onClick={onClose} disabled={saving}>
                Cancel
              </Button>

              {!isAdmin && (
                <Button
                  onClick={() => handleSave(true)}
                  loading={saving}
                  className="bg-purple-600 text-white hover:bg-purple-700 border-none"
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
        </div>
      </Modal>
    </>
  );
}
