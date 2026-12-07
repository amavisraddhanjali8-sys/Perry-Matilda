import React, { useState, useRef } from "react";
import {
  FiCheck,
  FiPlus,
  FiTrash2,
  FiUploadCloud,
  FiVideo,
  FiX,
  FiBox,
  FiImage,
  FiAlertCircle,
} from "react-icons/fi";
import type { FurnitureProduct, ColorVariant } from "../../data/furnitureCatalog";
import { uploadProductMediaFile, MAX_VIDEO_SIZE_BYTES } from "../../utils/productMediaUpload";

interface ColorVariantManagerModalProps {
  product: FurnitureProduct;
  isOpen: boolean;
  onClose: () => void;
  onSave: (updates: {
    colors: ColorVariant[];
    videoUrl?: string;
    model3dUrl?: string;
  }) => void;
}

export default function ColorVariantManagerModal({
  product,
  isOpen,
  onClose,
  onSave,
}: ColorVariantManagerModalProps) {
  const [colors, setColors] = useState<ColorVariant[]>(() =>
    product.colors.map((c) => ({ ...c }))
  );
  const [videoUrl, setVideoUrl] = useState<string>(product.videoUrl || "");
  const [model3dUrl, setModel3dUrl] = useState<string>(product.model3dUrl || "");

  const [newColorName, setNewColorName] = useState("");
  const [newColorHex, setNewColorHex] = useState("#0e7490");
  const [newColorImage, setNewColorImage] = useState("");

  const [uploadingIdx, setUploadingIdx] = useState<number | null>(null);
  const [uploadingGeneral, setUploadingGeneral] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const fileInputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const model3dInputRef = useRef<HTMLInputElement>(null);
  const newColorFileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleAddColor = () => {
    if (!newColorName.trim()) {
      setErrorMessage("Please enter a name for the color variant.");
      return;
    }
    const newVariant: ColorVariant = {
      name: newColorName.trim(),
      hex: newColorHex,
      previewImage: newColorImage.trim() || undefined,
    };
    setColors((prev) => [...prev, newVariant]);
    setNewColorName("");
    setNewColorHex("#0e7490");
    setNewColorImage("");
    setErrorMessage(null);
  };

  const handleRemoveColor = (index: number) => {
    if (colors.length <= 1) {
      setErrorMessage("A product must have at least one color variant.");
      return;
    }
    setColors((prev) => prev.filter((_, i) => i !== index));
  };

  const handleUploadVariantMedia = async (
    index: number,
    file: File
  ) => {
    setUploadingIdx(index);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const res = await uploadProductMediaFile(file, "product_color_variant");
      setColors((prev) => {
        const next = [...prev];
        next[index] = {
          ...next[index],
          previewImage: res.url,
          mediaType: res.mediaType === "video" ? "video" : "image",
        };
        return next;
      });
      setSuccessMessage(`Uploaded media for "${colors[index].name}"!`);
      setTimeout(() => setSuccessMessage(null), 3000);
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to upload variant media."
      );
    } finally {
      setUploadingIdx(null);
    }
  };

  const handleUploadNewVariantMedia = async (file: File) => {
    setUploadingGeneral("new_variant");
    setErrorMessage(null);

    try {
      const res = await uploadProductMediaFile(file, "product_color_variant");
      setNewColorImage(res.url);
      setSuccessMessage("Variant photo ready! Click 'Add Variant' to add.");
      setTimeout(() => setSuccessMessage(null), 3000);
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to upload image."
      );
    } finally {
      setUploadingGeneral(null);
    }
  };

  const handleUploadVideo = async (file: File) => {
    if (file.size > MAX_VIDEO_SIZE_BYTES) {
      const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
      setErrorMessage(
        `Video exceeds maximum 10MB limit (${sizeMb}MB). Please upload a compressed video under 10MB.`
      );
      if (videoInputRef.current) videoInputRef.current.value = "";
      return;
    }

    setUploadingGeneral("video");
    setErrorMessage(null);

    try {
      const res = await uploadProductMediaFile(file, "product_video");
      setVideoUrl(res.url);
      setSuccessMessage("360 Product Video uploaded successfully (under 10MB)!");
      setTimeout(() => setSuccessMessage(null), 3000);
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to upload video."
      );
    } finally {
      setUploadingGeneral(null);
      if (videoInputRef.current) videoInputRef.current.value = "";
    }
  };

  const handleUpload3DModel = async (file: File) => {
    setUploadingGeneral("3d");
    setErrorMessage(null);

    try {
      const res = await uploadProductMediaFile(file, "product_3d");
      setModel3dUrl(res.url);
      setSuccessMessage("3D Model file (.glb/.obj) uploaded successfully!");
      setTimeout(() => setSuccessMessage(null), 3000);
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to upload 3D model."
      );
    } finally {
      setUploadingGeneral(null);
      if (model3dInputRef.current) model3dInputRef.current.value = "";
    }
  };

  const handleSaveAll = () => {
    onSave({
      colors,
      videoUrl: videoUrl || undefined,
      model3dUrl: model3dUrl || undefined,
    });
    setSuccessMessage("Product variants and media saved successfully!");
    setTimeout(() => {
      onClose();
    }, 900);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh] animate-scaleUp text-slate-900"
      >
        {/* Header */}
        <div className="p-5 sm:p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
          <div>
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-teal-700 block">
              Admin &amp; Product Management Portal
            </span>
            <h3 className="text-lg sm:text-xl font-extrabold text-slate-900 leading-tight">
              Manage Color Variants &amp; 3D Media
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Upload photos/videos for each color variant. When users select a variant, the main product image updates instantly!
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-white border border-slate-200 text-slate-500 hover:text-slate-800 flex items-center justify-center transition-colors cursor-pointer shrink-0"
            aria-label="Close"
          >
            <FiX className="text-lg" />
          </button>
        </div>

        {/* Notices */}
        {errorMessage && (
          <div className="mx-6 mt-4 p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center gap-2 animate-fadeIn">
            <FiAlertCircle className="text-rose-600 text-base shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}
        {successMessage && (
          <div className="mx-6 mt-4 p-3 rounded-2xl bg-teal-50 border border-teal-200 text-teal-800 text-xs font-bold flex items-center gap-2 animate-fadeIn">
            <FiCheck className="text-teal-600 text-base shrink-0" />
            <span>{successMessage}</span>
          </div>
        )}

        {/* Body content */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-6">
          {/* SECTION 1: COLOR VARIANTS LIST */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-extrabold text-slate-800">
                Product Color Variants ({colors.length})
              </h4>
              <span className="text-xs text-slate-400">
                Each color variant has its own image / media
              </span>
            </div>

            <div className="space-y-3">
              {colors.map((c, idx) => (
                <div
                  key={`${c.name}-${idx}`}
                  className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/50 hover:bg-slate-50 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3.5"
                >
                  <div className="flex items-center gap-3">
                    {/* Swatch Preview */}
                    <input
                      type="color"
                      value={c.hex}
                      onChange={(e) => {
                        const val = e.target.value;
                        setColors((prev) => {
                          const next = [...prev];
                          next[idx] = { ...next[idx], hex: val };
                          return next;
                        });
                      }}
                      className="w-8 h-8 rounded-full border border-slate-300 p-0 cursor-pointer overflow-hidden"
                      title="Pick hex color"
                    />

                    <div>
                      <input
                        type="text"
                        value={c.name}
                        onChange={(e) => {
                          const val = e.target.value;
                          setColors((prev) => {
                            const next = [...prev];
                            next[idx] = { ...next[idx], name: val };
                            return next;
                          });
                        }}
                        className="text-xs sm:text-sm font-bold text-slate-900 bg-transparent border-b border-transparent hover:border-slate-300 focus:border-[#0e4b5d] focus:outline-none"
                      />
                      <span className="text-[11px] font-mono text-slate-400 block uppercase">
                        {c.hex}
                      </span>
                    </div>
                  </div>

                  {/* Media Preview & Upload Button */}
                  <div className="flex items-center gap-3">
                    {c.previewImage ? (
                      <div className="relative w-12 h-12 rounded-xl border border-slate-200 bg-white overflow-hidden shadow-xs shrink-0 group">
                        <img
                          src={c.previewImage}
                          alt={c.name}
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            setColors((prev) => {
                              const next = [...prev];
                              next[idx] = { ...next[idx], previewImage: undefined };
                              return next;
                            });
                          }}
                          className="absolute inset-0 bg-black/60 text-white opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity cursor-pointer text-xs"
                          title="Remove media"
                        >
                          ✕
                        </button>
                      </div>
                    ) : (
                      <div className="w-12 h-12 rounded-xl border border-dashed border-slate-300 bg-white flex items-center justify-center text-slate-400 text-xs shrink-0">
                        <FiImage />
                      </div>
                    )}

                    <input
                      type="file"
                      ref={(el) => {
                        fileInputRefs.current[idx] = el;
                      }}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handleUploadVariantMedia(idx, file);
                      }}
                      accept="image/*,video/mp4,video/webm"
                      className="hidden"
                    />

                    <button
                      type="button"
                      disabled={uploadingIdx === idx}
                      onClick={() => fileInputRefs.current[idx]?.click()}
                      className="px-3 py-1.5 rounded-xl border border-slate-200 hover:border-[#0e4b5d] bg-white text-slate-700 hover:text-[#0e4b5d] text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs disabled:opacity-50"
                    >
                      <FiUploadCloud className="text-sm" />
                      <span>{uploadingIdx === idx ? "Uploading..." : "Upload Media"}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleRemoveColor(idx)}
                      className="p-2 text-slate-400 hover:text-rose-600 transition-colors cursor-pointer rounded-lg hover:bg-rose-50"
                      title="Delete color variant"
                      aria-label="Delete color variant"
                    >
                      <FiTrash2 className="text-sm" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* ADD NEW VARIANT ROW */}
            <div className="p-4 rounded-2xl border border-dashed border-slate-300 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 flex-1">
                <input
                  type="color"
                  value={newColorHex}
                  onChange={(e) => setNewColorHex(e.target.value)}
                  className="w-8 h-8 rounded-full border border-slate-300 p-0 cursor-pointer overflow-hidden shrink-0"
                />
                <input
                  type="text"
                  placeholder="New Color Name (e.g. Forest Emerald)"
                  value={newColorName}
                  onChange={(e) => setNewColorName(e.target.value)}
                  className="w-full text-xs sm:text-sm font-semibold px-3 py-1.5 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-1 focus:ring-[#0e4b5d]"
                />
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <input
                  type="file"
                  ref={newColorFileInputRef}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleUploadNewVariantMedia(file);
                  }}
                  accept="image/*"
                  className="hidden"
                />

                <button
                  type="button"
                  onClick={() => newColorFileInputRef.current?.click()}
                  disabled={uploadingGeneral === "new_variant"}
                  className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:border-slate-300 text-slate-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <FiUploadCloud />
                  <span>
                    {newColorImage
                      ? "Photo Selected ✓"
                      : uploadingGeneral === "new_variant"
                      ? "Uploading..."
                      : "Attach Photo"}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleAddColor}
                  className="px-3.5 py-1.5 rounded-xl bg-[#0e4b5d] hover:bg-[#093542] text-white text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer transition-colors shadow-xs"
                >
                  <FiPlus />
                  <span>Add Variant</span>
                </button>
              </div>
            </div>
          </div>

          {/* SECTION 2: 3D MODEL & 360 VIDEO ASSET MANAGEMENT */}
          <div className="pt-4 border-t border-slate-200 space-y-4">
            <h4 className="text-sm font-extrabold text-slate-800">
              Interactive 3D Model &amp; 360 Video Assets
            </h4>

            {/* 3D Model File Upload */}
            <div className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-teal-100/70 text-[#0e4b5d] flex items-center justify-center text-lg shrink-0">
                  <FiBox />
                </div>
                <div>
                  <span className="text-xs font-bold text-slate-900 block">
                    3D Model File (.glb, .gltf, .obj)
                  </span>
                  <span className="text-[11px] text-slate-500">
                    {model3dUrl ? (
                      <span className="text-teal-700 font-semibold truncate max-w-xs block">
                        Active: {model3dUrl.split("/").pop()}
                      </span>
                    ) : (
                      "Using dynamic procedural 3D architectural furniture model"
                    )}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="file"
                  ref={model3dInputRef}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleUpload3DModel(file);
                  }}
                  accept=".glb,.gltf,.obj"
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploadingGeneral === "3d"}
                  onClick={() => model3dInputRef.current?.click()}
                  className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:border-[#0e4b5d] text-slate-700 hover:text-[#0e4b5d] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-xs disabled:opacity-50"
                >
                  <FiUploadCloud />
                  <span>
                    {uploadingGeneral === "3d" ? "Uploading..." : "Upload 3D Model"}
                  </span>
                </button>
                {model3dUrl && (
                  <button
                    type="button"
                    onClick={() => setModel3dUrl("")}
                    className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                    title="Reset to procedural model"
                  >
                    <FiTrash2 className="text-xs" />
                  </button>
                )}
              </div>
            </div>

            {/* 360 Product Video Upload (Max 10MB) */}
            <div className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-cyan-100/70 text-cyan-800 flex items-center justify-center text-lg shrink-0">
                  <FiVideo />
                </div>
                <div>
                  <span className="text-xs font-bold text-slate-900 block">
                    360° Walkthrough Video (Maximum 10MB)
                  </span>
                  <span className="text-[11px] text-slate-500">
                    {videoUrl ? (
                      <span className="text-cyan-700 font-semibold truncate max-w-xs block">
                        Active: {videoUrl.split("/").pop()}
                      </span>
                    ) : (
                      "Default architectural turntable video enabled"
                    )}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="file"
                  ref={videoInputRef}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleUploadVideo(file);
                  }}
                  accept="video/mp4,video/webm,video/quicktime,.mov,.mp4"
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploadingGeneral === "video"}
                  onClick={() => videoInputRef.current?.click()}
                  className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:border-[#0e4b5d] text-slate-700 hover:text-[#0e4b5d] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-xs disabled:opacity-50"
                >
                  <FiUploadCloud />
                  <span>
                    {uploadingGeneral === "video" ? "Uploading..." : "Upload Video (≤10MB)"}
                  </span>
                </button>
                {videoUrl && (
                  <button
                    type="button"
                    onClick={() => setVideoUrl("")}
                    className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                    title="Reset to default video"
                  >
                    <FiTrash2 className="text-xs" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 sm:p-5 border-t border-slate-100 bg-slate-50 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-white text-xs font-bold transition-colors cursor-pointer"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={handleSaveAll}
            className="px-5 py-2.5 rounded-xl bg-[#0e4b5d] hover:bg-[#093542] text-white text-xs font-extrabold flex items-center gap-1.5 shadow-md shadow-[#0e4b5d]/30 transition-all cursor-pointer"
          >
            <FiCheck className="text-sm" />
            <span>Save Variants &amp; Publish Live</span>
          </button>
        </div>
      </div>
    </div>
  );
}
