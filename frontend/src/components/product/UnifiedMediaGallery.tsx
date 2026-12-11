import React, { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import {
  FiBox,
  FiCamera,
  FiChevronLeft,
  FiChevronRight,
  FiCompass,
  FiMaximize2,
  FiPause,
  FiPlay,
  FiRotateCw,
  FiShare2,
  FiVideo,
  FiX,
} from "react-icons/fi";
import { MdOutlineArchitecture, MdOutlineStraighten } from "react-icons/md";
import type { UnifiedProduct, UnifiedProductVariant } from "../../../../shared/unifiedProductTypes";

interface UnifiedMediaGalleryProps {
  product: UnifiedProduct;
  selectedVariant?: UnifiedProductVariant;
  activeMediaMode?: "photo" | "3d" | "video" | "turntable" | "diagrams";
  onMediaModeChange?: (mode: "photo" | "3d" | "video" | "turntable" | "diagrams") => void;
  onShareClick?: () => void;
}

export default function UnifiedMediaGallery({
  product,
  selectedVariant,
  activeMediaMode = "photo",
  onMediaModeChange,
  onShareClick,
}: UnifiedMediaGalleryProps) {
  const [mode, setMode] = useState<"photo" | "3d" | "video" | "turntable" | "diagrams">(activeMediaMode);
  const [activePhotoIdx, setActivePhotoIdx] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [turntableFrame, setTurntableFrame] = useState(0);
  const [isHoverZooming, setIsHoverZooming] = useState(false);
  const [zoomCoords, setZoomCoords] = useState({ x: 50, y: 50 });

  const threeMountRef = useRef<HTMLDivElement>(null);
  const [autoRotate, setAutoRotate] = useState(true);
  const [wireframe, setWireframe] = useState(false);
  const [cameraPreset, setCameraPreset] = useState<"front" | "angle" | "side" | "top">("angle");
  const materialRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);

  useEffect(() => {
    if (activeMediaMode) setMode(activeMediaMode);
  }, [activeMediaMode]);

  const handleModeSwitch = (newMode: "photo" | "3d" | "video" | "turntable" | "diagrams") => {
    setMode(newMode);
    onMediaModeChange?.(newMode);
  };

  const photos = useMemo(() => {
    const base = (product.mediaGallery || []).filter(
      (m) => m.type === "photo" || m.type === "lifestyle" || m.type === "diagram"
    );
    if (base.length > 0) return base;
    return [
      {
        id: "cover",
        type: "photo" as const,
        url: product.coverImage,
        altText: product.title,
        caption: product.title,
      },
    ];
  }, [product.mediaGallery, product.coverImage, product.title]);

  const diagrams = product.dimensionDiagrams || [];
  const turntableFrames =
    product.turntableFrames && product.turntableFrames.length > 0
      ? product.turntableFrames
      : photos.map((p) => p.url);

  useEffect(() => {
    if (selectedVariant?.image) {
      const matchIdx = photos.findIndex(
        (p) => p.variantId === selectedVariant.id || p.url === selectedVariant.image
      );
      if (matchIdx >= 0) {
        setActivePhotoIdx(matchIdx);
      }
    }
  }, [selectedVariant, photos]);

  const activePhoto = photos[activePhotoIdx] || photos[0] || {
    id: "cover",
    url: product.coverImage,
    altText: product.title,
    caption: product.title,
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (mode !== "photo") return;
      if (e.key === "ArrowLeft") {
        setActivePhotoIdx((prev) => (prev - 1 + photos.length) % photos.length);
      } else if (e.key === "ArrowRight") {
        setActivePhotoIdx((prev) => (prev + 1) % photos.length);
      } else if (e.key === "Escape" && lightboxOpen) {
        setLightboxOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mode, photos.length, lightboxOpen]);

  // Three.js interactive 3D viewer
  useEffect(() => {
    if (mode !== "3d" || !threeMountRef.current) return;

    const container = threeMountRef.current;
    const width = container.clientWidth || 560;
    const height = container.clientHeight || 460;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf8fafc);
    scene.fog = new THREE.Fog(0xf8fafc, 15, 40);

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.set(3.2, 2.4, 3.6);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance",
      alpha: false,
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const shadowGeo = new THREE.PlaneGeometry(12, 12);
    const shadowMat = new THREE.ShadowMaterial({ opacity: 0.14 });
    const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = -0.01;
    shadowPlane.receiveShadow = true;
    scene.add(shadowPlane);

    const keyLight = new THREE.DirectionalLight(0xfffaed, 2.2);
    keyLight.position.set(5, 7, 5);
    keyLight.castShadow = true;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xe0f2fe, 1.1);
    fillLight.position.set(-5, 4, -4);
    scene.add(fillLight);

    const rimLight = new THREE.PointLight(0x0e4b5d, 1.8, 15);
    rimLight.position.set(0, 5, -5);
    scene.add(rimLight);

    const activeColorHex = selectedVariant?.colorHex || "#c85a32";
    const seatMaterial = new THREE.MeshStandardMaterial({
      color: new THREE.Color(activeColorHex),
      roughness: 0.35,
      metalness: 0.12,
      wireframe,
    });
    materialRef.current = seatMaterial;

    const metalMaterial = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0x334155),
      roughness: 0.22,
      metalness: 0.88,
      wireframe,
    });

    const modelGroup = new THREE.Group();
    const seatMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.65, 0.45, 32), seatMaterial);
    seatMesh.position.y = 0.55;
    seatMesh.castShadow = true;
    modelGroup.add(seatMesh);

    const backMesh = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.22, 24, 48, Math.PI), seatMaterial);
    backMesh.rotation.x = Math.PI / 2;
    backMesh.rotation.z = Math.PI;
    backMesh.position.set(0, 1.05, 0.1);
    backMesh.castShadow = true;
    modelGroup.add(backMesh);

    const colMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.45, 16), metalMaterial);
    colMesh.position.y = 0.24;
    colMesh.castShadow = true;
    modelGroup.add(colMesh);

    for (let i = 0; i < 4; i++) {
      const legMesh = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.04, 0.08), metalMaterial);
      legMesh.position.set(0.32, 0.03, 0);
      legMesh.rotation.y = (i * Math.PI) / 2;
      legMesh.castShadow = true;
      modelGroup.add(legMesh);
    }

    scene.add(modelGroup);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 1.8;
    controls.maxDistance = 7.0;
    controls.maxPolarAngle = Math.PI / 2 - 0.02;
    controls.autoRotate = autoRotate;
    controls.autoRotateSpeed = 1.8;
    controlsRef.current = controls;

    let animId = 0;
    const animate = () => {
      animId = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 560;
      const h = container.clientHeight || 460;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
      cancelAnimationFrame(animId);
      controls.dispose();
      renderer.dispose();
      if (container) container.innerHTML = "";
    };
  }, [mode, autoRotate, wireframe, selectedVariant?.colorHex]);

  useEffect(() => {
    if (materialRef.current && selectedVariant?.colorHex) {
      materialRef.current.color.copy(new THREE.Color(selectedVariant.colorHex));
      materialRef.current.needsUpdate = true;
    }
  }, [selectedVariant?.colorHex]);

  const setCameraView = (view: "front" | "angle" | "side" | "top") => {
    setCameraPreset(view);
    if (!cameraRef.current || !controlsRef.current) return;
    const cam = cameraRef.current;
    if (view === "front") cam.position.set(0, 1.2, 4.2);
    else if (view === "angle") cam.position.set(3.2, 2.4, 3.6);
    else if (view === "side") cam.position.set(4.2, 1.2, 0);
    else cam.position.set(0, 5.0, 0.1);
    controlsRef.current.target.set(0, 0.7, 0);
    controlsRef.current.update();
  };

  const handleMouseMoveZoom = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setZoomCoords({ x: Math.max(0, Math.min(100, x)), y: Math.max(0, Math.min(100, y)) });
  };

  const visibleThumbs = photos.slice(0, 6);
  const overflowCount = Math.max(0, photos.length - 6);

  return (
    <div className="w-full flex flex-col gap-3">
      {/* Compact Mode Switcher Tabs */}
      <div className="flex items-center gap-1.5 flex-wrap text-[11px]">
        <button
          type="button"
          onClick={() => handleModeSwitch("photo")}
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-bold border transition-colors cursor-pointer ${
            mode === "photo"
              ? "bg-[#0e4b5d] text-white border-[#0e4b5d]"
              : "bg-slate-50 text-slate-600 border-slate-200 hover:border-slate-300"
          }`}
        >
          <FiCamera className="text-xs" />
          <span>Photos ({photos.length})</span>
        </button>

        <button
          type="button"
          onClick={() => handleModeSwitch("3d")}
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-bold border transition-colors cursor-pointer ${
            mode === "3d"
              ? "bg-[#0e4b5d] text-white border-[#0e4b5d]"
              : "bg-slate-50 text-slate-600 border-slate-200 hover:border-slate-300"
          }`}
        >
          <FiBox className="text-xs" />
          <span>3D View</span>
        </button>

        {(product.videoUrl || (product.videos && product.videos.length > 0)) && (
          <button
            type="button"
            onClick={() => handleModeSwitch("video")}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-bold border transition-colors cursor-pointer ${
              mode === "video"
                ? "bg-[#0e4b5d] text-white border-[#0e4b5d]"
                : "bg-slate-50 text-slate-600 border-slate-200 hover:border-slate-300"
            }`}
          >
            <FiVideo className="text-xs" />
            <span>Video</span>
          </button>
        )}

        {turntableFrames.length > 1 && (
          <button
            type="button"
            onClick={() => handleModeSwitch("turntable")}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-bold border transition-colors cursor-pointer ${
              mode === "turntable"
                ? "bg-[#0e4b5d] text-white border-[#0e4b5d]"
                : "bg-slate-50 text-slate-600 border-slate-200 hover:border-slate-300"
            }`}
          >
            <FiRotateCw className="text-xs" />
            <span>360° Spin</span>
          </button>
        )}

        {diagrams.length > 0 && (
          <button
            type="button"
            onClick={() => handleModeSwitch("diagrams")}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-bold border transition-colors cursor-pointer ${
              mode === "diagrams"
                ? "bg-[#0e4b5d] text-white border-[#0e4b5d]"
                : "bg-slate-50 text-slate-600 border-slate-200 hover:border-slate-300"
            }`}
          >
            <MdOutlineStraighten className="text-xs" />
            <span>Size Guide</span>
          </button>
        )}
      </div>

      {/* Main Gallery Layout: Left Vertical Thumbnail Strip + Large Viewer */}
      <div className="flex flex-col-reverse sm:flex-row gap-3 items-start">
        {/* Left Vertical Thumbnail Rail (up to 6 thumbs + overflow tile) */}
        {photos.length > 0 && (
          <div className="flex sm:flex-col gap-2 w-full sm:w-14 md:w-16 shrink-0 overflow-x-auto sm:overflow-visible no-scrollbar">
            {visibleThumbs.map((item, idx) => {
              const isSelected = mode === "photo" && activePhotoIdx === idx;
              return (
                <button
                  key={item.id || idx}
                  type="button"
                  onMouseEnter={() => {
                    setActivePhotoIdx(idx);
                    if (mode !== "photo") setMode("photo");
                  }}
                  onClick={() => {
                    setActivePhotoIdx(idx);
                    if (mode !== "photo") setMode("photo");
                  }}
                  className={`relative w-14 h-14 sm:w-full sm:h-14 rounded-lg overflow-hidden shrink-0 border-2 transition-all cursor-pointer bg-slate-50 ${
                    isSelected
                      ? "border-[#0e4b5d] ring-2 ring-[#0e4b5d]/20"
                      : "border-slate-200 hover:border-[#00A88F]"
                  }`}
                >
                  <img
                    src={item.url}
                    alt={item.altText || `View ${idx + 1}`}
                    className="w-full h-full object-cover"
                    loading="lazy"
                    referrerPolicy="no-referrer"
                  />
                </button>
              );
            })}

            {overflowCount > 0 && (
              <button
                type="button"
                onClick={() => setLightboxOpen(true)}
                className="w-14 h-14 sm:w-full sm:h-14 rounded-lg border border-slate-300 bg-slate-100 hover:bg-slate-200 text-[#0e4b5d] font-extrabold text-xs flex items-center justify-center shrink-0 cursor-pointer"
                title="View all photos"
              >
                {overflowCount}+
              </button>
            )}
          </div>
        )}

        {/* Main Stage */}
        <div className="flex-1 w-full">
          <div className="relative w-full aspect-square sm:aspect-[4/3.6] rounded-xl overflow-hidden bg-slate-100/50 border border-slate-200/70 select-none">
            {mode === "photo" && (
              <div
                className="relative w-full h-full flex items-center justify-center cursor-zoom-in group"
                onMouseEnter={() => setIsHoverZooming(true)}
                onMouseLeave={() => setIsHoverZooming(false)}
                onMouseMove={handleMouseMoveZoom}
                onClick={() => setLightboxOpen(true)}
              >
                <img
                  src={activePhoto.url}
                  alt={activePhoto.altText || product.title}
                  referrerPolicy="no-referrer"
                  className={`w-full h-full object-cover transition-transform duration-200 ease-out ${
                    isHoverZooming ? "scale-125" : "scale-100"
                  }`}
                  style={
                    isHoverZooming
                      ? { transformOrigin: `${zoomCoords.x}% ${zoomCoords.y}%` }
                      : undefined
                  }
                  onError={(e) => {
                    if (e.currentTarget.src !== product.coverImage) {
                      e.currentTarget.src = product.coverImage;
                    }
                  }}
                />

                {/* Top Right Share & Fullscreen */}
                <div className="absolute top-3 right-3 flex items-center gap-1.5">
                  {onShareClick && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onShareClick();
                      }}
                      className="p-2 rounded-full bg-white/90 hover:bg-white text-slate-700 shadow-sm border border-slate-200 cursor-pointer"
                      aria-label="Share product"
                      title="Share"
                    >
                      <FiShare2 className="text-xs" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setLightboxOpen(true);
                    }}
                    className="p-2 rounded-full bg-white/90 hover:bg-white text-slate-700 shadow-sm border border-slate-200 cursor-pointer"
                    aria-label="Expand image fullscreen"
                    title="Full view"
                  >
                    <FiMaximize2 className="text-xs" />
                  </button>
                </div>

                {photos.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setActivePhotoIdx((prev) => (prev - 1 + photos.length) % photos.length);
                      }}
                      className="absolute left-2.5 top-1/2 -translate-y-1/2 p-2 rounded-full bg-white/90 hover:bg-white text-slate-800 shadow-sm cursor-pointer opacity-0 group-hover:opacity-100 transition-opacity"
                      aria-label="Previous photo"
                    >
                      <FiChevronLeft className="text-sm" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setActivePhotoIdx((prev) => (prev + 1) % photos.length);
                      }}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-2 rounded-full bg-white/90 hover:bg-white text-slate-800 shadow-sm cursor-pointer opacity-0 group-hover:opacity-100 transition-opacity"
                      aria-label="Next photo"
                    >
                      <FiChevronRight className="text-sm" />
                    </button>
                  </>
                )}
              </div>
            )}

            {mode === "3d" && (
              <div className="relative w-full h-full bg-slate-50 flex flex-col">
                <div ref={threeMountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />
                <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5 bg-white/90 backdrop-blur-sm px-2.5 py-1 rounded-xl border border-slate-200 shadow-xs text-[11px]">
                  {(["front", "angle", "side", "top"] as const).map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setCameraView(preset)}
                      className={`px-2 py-0.5 font-bold rounded capitalize cursor-pointer ${
                        cameraPreset === preset
                          ? "bg-[#0e4b5d] text-white"
                          : "text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
                <div className="absolute bottom-3 inset-x-3 flex items-center justify-between gap-2 bg-white/95 backdrop-blur-sm px-3 py-2 rounded-xl border border-slate-200 text-[11px]">
                  <span className="flex items-center gap-1.5 text-slate-600">
                    <FiCompass />
                    <span>Drag to rotate · Scroll to zoom</span>
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setAutoRotate((prev) => !prev)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 font-bold rounded-lg cursor-pointer ${
                        autoRotate ? "bg-teal-50 text-teal-800 border border-teal-200" : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {autoRotate ? <FiPause /> : <FiPlay />}
                      <span>{autoRotate ? "Pause" : "Spin"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setWireframe((prev) => !prev)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 font-bold rounded-lg cursor-pointer ${
                        wireframe ? "bg-cyan-50 text-cyan-800 border border-cyan-200" : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      <MdOutlineArchitecture />
                      <span>Frame</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {mode === "video" && (product.videoUrl || product.videos?.[0]?.url) && (
              <div className="relative w-full h-full bg-black flex items-center justify-center">
                <video
                  src={product.videoUrl || product.videos?.[0]?.url}
                  controls
                  autoPlay
                  loop
                  playsInline
                  className="w-full h-full object-contain"
                />
              </div>
            )}

            {mode === "turntable" && (
              <div className="relative w-full h-full flex flex-col items-center justify-center bg-slate-50">
                <img
                  src={turntableFrames[turntableFrame % turntableFrames.length]}
                  alt="360 view"
                  className="w-full h-full object-contain"
                />
                <div className="absolute bottom-3 inset-x-4 bg-white/95 p-2.5 rounded-xl border border-slate-200 shadow-sm flex items-center gap-3 text-xs">
                  <span className="font-bold text-slate-700 shrink-0">
                    {Math.round((turntableFrame / turntableFrames.length) * 360)}°
                  </span>
                  <input
                    type="range"
                    min="0"
                    max={turntableFrames.length - 1}
                    value={turntableFrame}
                    onChange={(e) => setTurntableFrame(Number(e.target.value))}
                    className="flex-1 accent-[#0e4b5d] cursor-pointer"
                  />
                </div>
              </div>
            )}

            {mode === "diagrams" && diagrams.length > 0 && (
              <div className="relative w-full h-full flex flex-col p-4 bg-slate-50 overflow-y-auto">
                <h4 className="text-xs font-bold text-slate-900 mb-1.5">{diagrams[0].title}</h4>
                {diagrams[0].notes && (
                  <p className="text-[11px] text-slate-600 mb-3 bg-white p-2 rounded-lg border border-slate-200">
                    {diagrams[0].notes}
                  </p>
                )}
                <div className="flex-1 flex items-center justify-center bg-white rounded-xl border border-slate-200 p-3">
                  <img src={diagrams[0].image} alt={diagrams[0].title} className="max-h-72 object-contain" />
                </div>
              </div>
            )}
          </div>

          {mode === "photo" && (
            <button
              type="button"
              onClick={() => setLightboxOpen(true)}
              className="mt-2 w-full text-center text-xs font-semibold text-[#0e4b5d] hover:underline cursor-pointer bg-transparent border-0"
            >
              Click to see full view
            </button>
          )}
        </div>
      </div>

      {/* Fullscreen Lightbox */}
      {lightboxOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-md flex flex-col items-center justify-center p-4 gap-4"
          onClick={() => setLightboxOpen(false)}
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            className="absolute top-5 right-5 p-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white cursor-pointer"
            aria-label="Close fullscreen view"
          >
            <FiX className="text-xl" />
          </button>

          <div className="max-w-4xl max-h-[75vh] flex items-center justify-center" onClick={(e) => e.stopPropagation()}>
            <img
              src={activePhoto.url}
              alt={activePhoto.altText || product.title}
              className="max-w-full max-h-[75vh] object-contain rounded-xl shadow-2xl"
            />
          </div>

          {photos.length > 1 && (
            <div className="flex items-center gap-2 overflow-x-auto max-w-2xl p-1" onClick={(e) => e.stopPropagation()}>
              {photos.map((p, idx) => (
                <button
                  key={p.id || idx}
                  type="button"
                  onClick={() => setActivePhotoIdx(idx)}
                  className={`w-14 h-14 rounded-lg overflow-hidden border-2 cursor-pointer shrink-0 ${
                    idx === activePhotoIdx ? "border-[#00C4A7]" : "border-white/30 opacity-70 hover:opacity-100"
                  }`}
                >
                  <img src={p.url} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
