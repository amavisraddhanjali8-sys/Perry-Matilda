import React, { useEffect, useRef, useState } from "react";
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
  FiVideo,
  FiX,
} from "react-icons/fi";
import { MdOutlineArchitecture, MdOutlineStraighten } from "react-icons/md";
import type { UnifiedProduct, UnifiedProductVariant } from "../../../../shared/unifiedProductTypes";

interface UnifiedMediaGalleryProps {
  product: UnifiedProduct;
  selectedVariant?: UnifiedProductVariant;
  onSelectVariantColor?: (variantId: string) => void;
  activeMediaMode?: "photo" | "3d" | "video" | "turntable" | "diagrams";
  onMediaModeChange?: (mode: "photo" | "3d" | "video" | "turntable" | "diagrams") => void;
}

export default function UnifiedMediaGallery({
  product,
  selectedVariant,
  activeMediaMode = "photo",
  onMediaModeChange,
}: UnifiedMediaGalleryProps) {
  const [mode, setMode] = useState<"photo" | "3d" | "video" | "turntable" | "diagrams">(activeMediaMode);
  const [activePhotoIdx, setActivePhotoIdx] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [turntableFrame, setTurntableFrame] = useState(0);
  const [isHoverZooming, setIsHoverZooming] = useState(false);
  const [zoomCoords, setZoomCoords] = useState({ x: 50, y: 50 });

  // 3D Three.js scene refs & states
  const threeMountRef = useRef<HTMLDivElement>(null);
  const [autoRotate, setAutoRotate] = useState(true);
  const [wireframe, setWireframe] = useState(false);
  const [cameraPreset, setCameraPreset] = useState<"front" | "angle" | "side" | "top">("angle");
  const materialRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);

  // Sync mode from prop if provided
  useEffect(() => {
    if (activeMediaMode) setMode(activeMediaMode);
  }, [activeMediaMode]);

  const handleModeSwitch = (newMode: "photo" | "3d" | "video" | "turntable" | "diagrams") => {
    setMode(newMode);
    onMediaModeChange?.(newMode);
  };

  // Compile media items
  const photos = product.mediaGallery.filter((m) => m.type === "photo" || m.type === "lifestyle");
  const diagrams = product.dimensionDiagrams || [];
  const turntableFrames = product.turntableFrames && product.turntableFrames.length > 0
    ? product.turntableFrames
    : photos.map((p) => p.url);

  // When variant changes, find and activate matching photo if available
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

  // Keyboard navigation for gallery & lightbox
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

  // Three.js interactive 3D model initialization
  useEffect(() => {
    if (mode !== "3d" || !threeMountRef.current) return;

    const container = threeMountRef.current;
    const width = container.clientWidth || 640;
    const height = container.clientHeight || 520;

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

    // Studio ground shadow plate
    const shadowGeo = new THREE.PlaneGeometry(12, 12);
    const shadowMat = new THREE.ShadowMaterial({ opacity: 0.14 });
    const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = -0.01;
    shadowPlane.receiveShadow = true;
    scene.add(shadowPlane);

    // Warm Studio Lighting Rig
    const keyLight = new THREE.DirectionalLight(0xfffaed, 2.2);
    keyLight.position.set(5, 7, 5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xe0f2fe, 1.1);
    fillLight.position.set(-5, 4, -4);
    scene.add(fillLight);

    const rimLight = new THREE.PointLight(0x0e4b5d, 1.8, 15);
    rimLight.position.set(0, 5, -5);
    scene.add(rimLight);

    // Dynamic procedural showcase model (Architectural / Furniture piece)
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

    // Sculptural Shell
    const seatGeo = new THREE.CylinderGeometry(0.85, 0.65, 0.45, 32);
    const seatMesh = new THREE.Mesh(seatGeo, seatMaterial);
    seatMesh.position.y = 0.55;
    seatMesh.castShadow = true;
    modelGroup.add(seatMesh);

    // Ergonomic Curved Backrest
    const backGeo = new THREE.TorusGeometry(0.78, 0.22, 24, 48, Math.PI);
    const backMesh = new THREE.Mesh(backGeo, seatMaterial);
    backMesh.rotation.x = Math.PI / 2;
    backMesh.rotation.z = Math.PI;
    backMesh.position.set(0, 1.05, 0.1);
    backMesh.castShadow = true;
    modelGroup.add(backMesh);

    // Swivel / Architectural Column
    const colGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.45, 16);
    const colMesh = new THREE.Mesh(colGeo, metalMaterial);
    colMesh.position.y = 0.24;
    colMesh.castShadow = true;
    modelGroup.add(colMesh);

    // 4-Star Architectural Swivel Base
    for (let i = 0; i < 4; i++) {
      const legGeo = new THREE.BoxGeometry(0.72, 0.04, 0.08);
      const legMesh = new THREE.Mesh(legGeo, metalMaterial);
      legMesh.position.set(0.32, 0.03, 0);
      legMesh.rotation.y = (i * Math.PI) / 2;
      legMesh.castShadow = true;
      modelGroup.add(legMesh);
    }

    scene.add(modelGroup);

    // Orbit Controls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 1.8;
    controls.maxDistance = 7.0;
    controls.maxPolarAngle = Math.PI / 2 - 0.02; // prevent going below floor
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
      const w = container.clientWidth || 640;
      const h = container.clientHeight || 520;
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

  // Sync color changes directly into 3D material
  useEffect(() => {
    if (materialRef.current && selectedVariant?.colorHex) {
      materialRef.current.color.copy(new THREE.Color(selectedVariant.colorHex));
      materialRef.current.needsUpdate = true;
    }
  }, [selectedVariant?.colorHex]);

  // Camera presets handler
  const setCameraView = (view: "front" | "angle" | "side" | "top") => {
    setCameraPreset(view);
    if (!cameraRef.current || !controlsRef.current) return;
    const cam = cameraRef.current;
    if (view === "front") {
      cam.position.set(0, 1.2, 4.2);
    } else if (view === "angle") {
      cam.position.set(3.2, 2.4, 3.6);
    } else if (view === "side") {
      cam.position.set(4.2, 1.2, 0);
    } else if (view === "top") {
      cam.position.set(0, 5.0, 0.1);
    }
    controlsRef.current.target.set(0, 0.7, 0);
    controlsRef.current.update();
  };

  // Hover Zoom handler on main image
  const handleMouseMoveZoom = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setZoomCoords({ x: Math.max(0, Math.min(100, x)), y: Math.max(0, Math.min(100, y)) });
  };

  return (
    <div className="w-full flex flex-col gap-4">
      {/* Media Mode Tabs */}
      <div className="flex items-center gap-1.5 p-1 bg-slate-100/90 rounded-2xl w-fit flex-wrap border border-slate-200/80 shadow-xs">
        <button
          type="button"
          onClick={() => handleModeSwitch("photo")}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl transition-all cursor-pointer whitespace-nowrap shrink-0 ${
            mode === "photo"
              ? "bg-white text-[#0e4b5d] shadow-xs"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <FiCamera className="text-sm" />
          <span>Photo Gallery ({photos.length})</span>
        </button>

        <button
          type="button"
          onClick={() => handleModeSwitch("3d")}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl transition-all cursor-pointer whitespace-nowrap shrink-0 ${
            mode === "3d"
              ? "bg-[#0e4b5d] text-white shadow-xs"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <FiBox className="text-sm" />
          <span>Interactive 3D Studio</span>
        </button>

        {product.videoUrl && (
          <button
            type="button"
            onClick={() => handleModeSwitch("video")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl transition-all cursor-pointer whitespace-nowrap shrink-0 ${
              mode === "video"
                ? "bg-white text-[#0e4b5d] shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <FiVideo className="text-sm" />
            <span>360° Video</span>
          </button>
        )}

        {turntableFrames.length > 1 && (
          <button
            type="button"
            onClick={() => handleModeSwitch("turntable")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl transition-all cursor-pointer whitespace-nowrap shrink-0 ${
              mode === "turntable"
                ? "bg-white text-[#0e4b5d] shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <FiRotateCw className="text-sm" />
            <span>Turntable View</span>
          </button>
        )}

        {diagrams.length > 0 && (
          <button
            type="button"
            onClick={() => handleModeSwitch("diagrams")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl transition-all cursor-pointer whitespace-nowrap shrink-0 ${
              mode === "diagrams"
                ? "bg-white text-[#0e4b5d] shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <MdOutlineStraighten className="text-sm" />
            <span>Dimensions &amp; Diagrams</span>
          </button>
        )}
      </div>

      {/* Main Viewport Container */}
      <div className="relative w-full aspect-4/3 sm:aspect-16/11 lg:aspect-4/3 rounded-3xl overflow-hidden bg-slate-50 border border-slate-200/80 shadow-xs select-none">
        {/* 1. PHOTO GALLERY MODE */}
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
                  ? {
                      transformOrigin: `${zoomCoords.x}% ${zoomCoords.y}%`,
                    }
                  : undefined
              }
              onError={(e) => {
                // Fallback to primary product image
                if (e.currentTarget.src !== product.coverImage) {
                  e.currentTarget.src = product.coverImage;
                }
              }}
            />

            {/* Subtle Gradient Scrim & Caption */}
            {activePhoto.caption && (
              <div className="absolute bottom-0 inset-x-0 p-4 bg-gradient-to-t from-slate-950/70 via-slate-950/20 to-transparent pointer-events-none">
                <p className="text-xs font-medium text-white/95 drop-shadow-xs">
                  {activePhoto.caption}
                </p>
              </div>
            )}

            {/* Fullscreen Expand Affordance */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setLightboxOpen(true);
              }}
              className="absolute top-4 right-4 p-2.5 rounded-xl bg-white/90 hover:bg-white text-slate-800 shadow-md backdrop-blur-xs transition-all cursor-pointer opacity-90 hover:opacity-100"
              aria-label="Expand image fullscreen"
              title="Click to expand"
            >
              <FiMaximize2 className="text-sm" />
            </button>

            {/* Prev / Next Arrows */}
            {photos.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setActivePhotoIdx((prev) => (prev - 1 + photos.length) % photos.length);
                  }}
                  className="absolute left-3 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-white/90 hover:bg-white text-slate-800 shadow-md backdrop-blur-xs transition-all cursor-pointer opacity-0 group-hover:opacity-100"
                  aria-label="Previous photo"
                >
                  <FiChevronLeft className="text-base" />
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setActivePhotoIdx((prev) => (prev + 1) % photos.length);
                  }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-white/90 hover:bg-white text-slate-800 shadow-md backdrop-blur-xs transition-all cursor-pointer opacity-0 group-hover:opacity-100"
                  aria-label="Next photo"
                >
                  <FiChevronRight className="text-base" />
                </button>
              </>
            )}
          </div>
        )}

        {/* 2. INTERACTIVE 3D STUDIO MODE */}
        {mode === "3d" && (
          <div className="relative w-full h-full bg-slate-50 flex flex-col">
            <div ref={threeMountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

            {/* 3D Viewport HUD Overlay */}
            <div className="absolute top-4 left-4 flex flex-wrap items-center gap-2 bg-white/90 backdrop-blur-md px-3 py-1.5 rounded-2xl border border-slate-200/80 shadow-xs">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Preset View:
              </span>
              <button
                type="button"
                onClick={() => setCameraView("front")}
                className={`px-2 py-0.5 text-xs font-bold rounded-lg cursor-pointer transition-colors ${
                  cameraPreset === "front" ? "bg-[#0e4b5d] text-white" : "text-slate-700 hover:bg-slate-100"
                }`}
              >
                Front
              </button>
              <button
                type="button"
                onClick={() => setCameraView("angle")}
                className={`px-2 py-0.5 text-xs font-bold rounded-lg cursor-pointer transition-colors ${
                  cameraPreset === "angle" ? "bg-[#0e4b5d] text-white" : "text-slate-700 hover:bg-slate-100"
                }`}
              >
                45° Angle
              </button>
              <button
                type="button"
                onClick={() => setCameraView("side")}
                className={`px-2 py-0.5 text-xs font-bold rounded-lg cursor-pointer transition-colors ${
                  cameraPreset === "side" ? "bg-[#0e4b5d] text-white" : "text-slate-700 hover:bg-slate-100"
                }`}
              >
                Side Profile
              </button>
              <button
                type="button"
                onClick={() => setCameraView("top")}
                className={`px-2 py-0.5 text-xs font-bold rounded-lg cursor-pointer transition-colors ${
                  cameraPreset === "top" ? "bg-[#0e4b5d] text-white" : "text-slate-700 hover:bg-slate-100"
                }`}
              >
                Top View
              </button>
            </div>

            {/* Bottom Controls Bar */}
            <div className="absolute bottom-4 inset-x-4 flex items-center justify-between gap-3 bg-white/95 backdrop-blur-md px-4 py-2.5 rounded-2xl border border-slate-200/80 shadow-md">
              <div className="flex items-center gap-2 text-xs text-slate-600">
                <FiCompass className="text-slate-400" />
                <span>Drag to orbit · Pinch or scroll to zoom</span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setAutoRotate((prev) => !prev)}
                  className={`inline-flex items-center gap-1 px-3 py-1 text-xs font-bold rounded-xl cursor-pointer transition-colors ${
                    autoRotate ? "bg-teal-50 text-teal-800 border border-teal-200" : "bg-slate-100 text-slate-700"
                  }`}
                  title="Toggle automatic turntable rotation"
                >
                  {autoRotate ? <FiPause className="text-xs" /> : <FiPlay className="text-xs" />}
                  <span>{autoRotate ? "Auto-Spin On" : "Auto-Spin Off"}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setWireframe((prev) => !prev)}
                  className={`inline-flex items-center gap-1 px-3 py-1 text-xs font-bold rounded-xl cursor-pointer transition-colors ${
                    wireframe ? "bg-cyan-50 text-cyan-800 border border-cyan-200" : "bg-slate-100 text-slate-700"
                  }`}
                  title="Toggle architectural wireframe structure"
                >
                  <MdOutlineArchitecture className="text-sm" />
                  <span>Wireframe</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 3. 360° VIDEO MODE */}
        {mode === "video" && product.videoUrl && (
          <div className="relative w-full h-full bg-black flex items-center justify-center">
            <video
              src={product.videoUrl}
              controls
              autoPlay
              loop
              playsInline
              className="w-full h-full object-contain"
            />
          </div>
        )}

        {/* 4. TURNTABLE VIEW MODE */}
        {mode === "turntable" && (
          <div className="relative w-full h-full flex flex-col items-center justify-center bg-slate-50">
            <img
              src={turntableFrames[turntableFrame % turntableFrames.length]}
              alt="Turntable angle"
              className="w-full h-full object-contain"
            />

            <div className="absolute bottom-4 inset-x-8 bg-white/90 backdrop-blur-md p-3 rounded-2xl border border-slate-200 shadow-md flex items-center gap-4">
              <span className="text-xs font-bold text-slate-700 shrink-0">
                Angle: {Math.round((turntableFrame / turntableFrames.length) * 360)}°
              </span>
              <input
                type="range"
                min="0"
                max={turntableFrames.length - 1}
                value={turntableFrame}
                onChange={(e) => setTurntableFrame(Number(e.target.value))}
                className="flex-1 accent-[#0e4b5d] cursor-pointer"
                aria-label="Rotate turntable angle"
              />
            </div>
          </div>
        )}

        {/* 5. DIAGRAMS & DIMENSIONS MODE */}
        {mode === "diagrams" && diagrams.length > 0 && (
          <div className="relative w-full h-full flex flex-col p-6 bg-slate-50 overflow-y-auto">
            <h4 className="text-sm font-bold text-slate-900 mb-2">
              {diagrams[0].title}
            </h4>
            {diagrams[0].notes && (
              <p className="text-xs text-slate-600 mb-4 bg-white p-3 rounded-xl border border-slate-200">
                {diagrams[0].notes}
              </p>
            )}
            <div className="flex-1 w-full flex items-center justify-center bg-white rounded-2xl border border-slate-200 p-4">
              <img
                src={diagrams[0].image}
                alt={diagrams[0].title}
                className="max-h-[360px] object-contain"
              />
            </div>
          </div>
        )}
      </div>

      {/* Thumbnails Carousel */}
      {photos.length > 1 && (
        <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar py-1">
          {photos.map((item, idx) => (
            <button
              key={item.id || idx}
              type="button"
              onClick={() => {
                setActivePhotoIdx(idx);
                if (mode !== "photo") setMode("photo");
              }}
              className={`relative w-20 h-16 sm:w-24 sm:h-20 rounded-xl overflow-hidden shrink-0 border-2 transition-all cursor-pointer ${
                mode === "photo" && activePhotoIdx === idx
                  ? "border-[#0e4b5d] ring-2 ring-[#0e4b5d]/20 scale-102"
                  : "border-slate-200 hover:border-slate-300 opacity-80 hover:opacity-100"
              }`}
            >
              <img
                src={item.url}
                alt={item.altText || `Thumbnail ${idx + 1}`}
                className="w-full h-full object-cover"
                loading="lazy"
              />
              {item.variantId && (
                <span className="absolute bottom-1 right-1 w-2.5 h-2.5 rounded-full bg-[#00A68D] border border-white" />
              )}
            </button>
          ))}
        </div>
      )}

      {/* Fullscreen Lightbox Modal */}
      {lightboxOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setLightboxOpen(false)}
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            className="absolute top-6 right-6 p-3 rounded-full bg-white/10 hover:bg-white/20 text-white cursor-pointer transition-colors"
            aria-label="Close fullscreen view"
          >
            <FiX className="text-xl" />
          </button>

          <div
            className="relative max-w-5xl max-h-[85vh] flex items-center justify-center"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={activePhoto.url}
              alt={activePhoto.altText || product.title}
              className="max-w-full max-h-[80vh] object-contain rounded-2xl shadow-2xl"
            />
            {activePhoto.caption && (
              <p className="absolute -bottom-8 text-sm text-slate-300 text-center w-full">
                {activePhoto.caption}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
