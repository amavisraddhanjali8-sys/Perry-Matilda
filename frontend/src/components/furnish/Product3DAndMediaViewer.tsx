import React, { useEffect, useRef, useState, useMemo } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { OBJLoader } from "three/addons/loaders/OBJLoader.js";
import {
  FiBox,
  FiCamera,
  FiCheck,
  FiCompass,
  FiEye,
  FiMaximize2,
  FiMinimize2,
  FiPause,
  FiPlay,
  FiRefreshCw,
  FiRotateCw,
  FiUploadCloud,
  FiVideo,
  FiVolume2,
  FiVolumeX,
} from "react-icons/fi";
import type { FurnitureProduct, ColorVariant } from "../../data/furnitureCatalog";
import { uploadProductMediaFile } from "../../utils/productMediaUpload";

interface Product3DAndMediaViewerProps {
  product: FurnitureProduct;
  selectedColorIndex: number;
  onSelectColorIndex: (idx: number) => void;
  selectedAngleIndex: number;
  onSelectAngleIndex: (idx: number) => void;
  initialMode?: "photo" | "3d" | "video" | "turntable";
  canManageMedia?: boolean;
  onUpdateProductMedia?: (updates: {
    videoUrl?: string;
    model3dUrl?: string;
    colors?: ColorVariant[];
  }) => void;
}

export default function Product3DAndMediaViewer({
  product,
  selectedColorIndex,
  onSelectColorIndex,
  selectedAngleIndex,
  onSelectAngleIndex,
  initialMode = "photo",
  canManageMedia = false,
  onUpdateProductMedia,
}: Product3DAndMediaViewerProps) {
  const [activeTab, setActiveTab] = useState<"photo" | "3d" | "video" | "turntable">(
    initialMode
  );

  // Sync initialMode if changed from outside (e.g., query params ?view=3d)
  useEffect(() => {
    if (initialMode) setActiveTab(initialMode);
  }, [initialMode]);

  const activeColor = product.colors[selectedColorIndex] || product.colors[0];
  const activeAngle = product.angles[selectedAngleIndex] || product.angles[0];

  // The main image responds directly to the selected color variant!
  const currentPhotoUrl =
    activeColor?.previewImage || activeAngle?.image || product.image;

  // -------------------------------------------------------------
  // 1. 3D WEBGL VIEWER (THREE.JS STUDIO)
  // -------------------------------------------------------------
  const threeMountRef = useRef<HTMLDivElement>(null);
  const [orbitAngleDeg, setOrbitAngleDeg] = useState(0);
  const [autoRotate, setAutoRotate] = useState(true);
  const [wireframe, setWireframe] = useState(false);
  const [is3dLoading, setIs3dLoading] = useState(false);
  const [isFullscreen3D, setIsFullscreen3D] = useState(false);
  const [cameraPreset, setCameraPreset] = useState<"front" | "angle" | "side" | "top">("angle");

  // Keep references to Three.js materials so color changes instantly update without rebuilding scene
  const seatMaterialRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const backrestMaterialRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);

  // Dynamic 3D model color update whenever selectedColor changes
  useEffect(() => {
    if (!activeColor?.hex) return;
    const targetColor = new THREE.Color(activeColor.hex);
    if (seatMaterialRef.current) {
      seatMaterialRef.current.color.copy(targetColor);
      seatMaterialRef.current.needsUpdate = true;
    }
    if (backrestMaterialRef.current) {
      backrestMaterialRef.current.color.copy(targetColor);
      backrestMaterialRef.current.needsUpdate = true;
    }
  }, [activeColor]);

  // Wireframe toggle update
  useEffect(() => {
    if (seatMaterialRef.current) seatMaterialRef.current.wireframe = wireframe;
    if (backrestMaterialRef.current) backrestMaterialRef.current.wireframe = wireframe;
  }, [wireframe]);

  // Auto rotate toggle
  useEffect(() => {
    if (controlsRef.current) {
      controlsRef.current.autoRotate = autoRotate;
    }
  }, [autoRotate]);

  // Initialize Three.js scene
  useEffect(() => {
    if (activeTab !== "3d" || !threeMountRef.current) return;

    const container = threeMountRef.current;
    const width = container.clientWidth || 600;
    const height = container.clientHeight || 480;

    // Detect software gl
    const isSoftwareGl = (() => {
      try {
        const gl = document.createElement("canvas").getContext("webgl2");
        if (!gl) return true;
        const ext = gl.getExtension("WEBGL_debug_renderer_info");
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension("WEBGL_lose_context")?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return false;
      }
    })();

    // Scene setup
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf6f8fa);
    scene.fog = new THREE.Fog(0xf6f8fa, 12, 35);

    // Camera setup
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.set(2.8, 2.2, 3.4);
    cameraRef.current = camera;

    // Renderer setup
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: "high-performance",
      alpha: false,
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    // Studio RoomEnvironment lighting
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    // Key Light
    const keyLight = new THREE.DirectionalLight(0xfff7ed, 2.4);
    keyLight.position.set(5, 7, 5);
    keyLight.castShadow = !isSoftwareGl;
    if (keyLight.castShadow) {
      keyLight.shadow.mapSize.width = 1024;
      keyLight.shadow.mapSize.height = 1024;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    // Cool Hemisphere Fill Light
    const hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0x334155, 1.2);
    hemiLight.position.set(0, 10, 0);
    scene.add(hemiLight);

    // Soft Rim Light
    const rimLight = new THREE.DirectionalLight(0x0e7490, 1.2);
    rimLight.position.set(-5, 4, -5);
    scene.add(rimLight);

    // Contact Shadow Ground Plane (anchors object, eliminates floating void)
    const shadowGeo = new THREE.PlaneGeometry(5, 5);
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x0f172a,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
    });
    const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.y = -0.01;
    scene.add(shadowMesh);

    // Subtle Ground Grid
    const gridHelper = new THREE.GridHelper(6, 12, 0xcfd8dc, 0xecf0f1);
    gridHelper.position.y = 0;
    scene.add(gridHelper);

    // OrbitControls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.maxPolarAngle = Math.PI / 2 - 0.02; // prevent going below ground
    controls.minDistance = 1.5;
    controls.maxDistance = 8;
    controls.target.set(0, 0.75, 0);
    controls.autoRotate = autoRotate;
    controls.autoRotateSpeed = 1.8;
    controlsRef.current = controls;

    // Controls change listener to update degree indicator in real time
    controls.addEventListener("change", () => {
      const azimuthRad = controls.getAzimuthalAngle();
      const deg = Math.round(((azimuthRad * 180) / Math.PI + 360) % 360);
      setOrbitAngleDeg(deg);
    });

    // -------------------------------------------------------------
    // Procedural Composite 3D Architectural Chair / Furniture Model
    // -------------------------------------------------------------
    const furnitureGroup = new THREE.Group();
    scene.add(furnitureGroup);

    // Active color for PBR upholstery
    const initColor = new THREE.Color(activeColor?.hex || "#0891b2");

    // Primary Upholstery Material
    const upholsteryMat = new THREE.MeshStandardMaterial({
      color: initColor,
      roughness: 0.65,
      metalness: 0.08,
      wireframe,
    });
    seatMaterialRef.current = upholsteryMat;
    backrestMaterialRef.current = upholsteryMat;

    // Warm Solid Wood Legs Material
    const woodMat = new THREE.MeshStandardMaterial({
      color: 0x8b5a2b,
      roughness: 0.45,
      metalness: 0.05,
    });

    // Brushed Brass Ferrule / Hardware Material
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xd4af37,
      roughness: 0.25,
      metalness: 0.88,
    });

    // Steel Structural Swivel Bracket Material
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.35,
      metalness: 0.75,
    });

    // Custom 3D Model file loader or procedural furniture generator
    let isDisposed = false;

    if (product.model3dUrl) {
      setIs3dLoading(true);
      const url = product.model3dUrl.toLowerCase();
      if (url.endsWith(".glb") || url.endsWith(".gltf")) {
        const loader = new GLTFLoader();
        loader.load(
          product.model3dUrl,
          (gltf) => {
            if (isDisposed) return;
            setIs3dLoading(false);
            gltf.scene.traverse((child) => {
              if ((child as THREE.Mesh).isMesh) {
                child.castShadow = !isSoftwareGl;
                child.receiveShadow = !isSoftwareGl;
              }
            });
            // Center and scale model into bounding box
            const box = new THREE.Box3().setFromObject(gltf.scene);
            const size = box.getSize(new THREE.Vector3());
            const maxDim = Math.max(size.x, size.y, size.z);
            const scale = 1.8 / (maxDim || 1);
            gltf.scene.scale.set(scale, scale, scale);
            gltf.scene.position.y = -box.min.y * scale;
            furnitureGroup.add(gltf.scene);
          },
          undefined,
          () => {
            setIs3dLoading(false);
            buildProceduralModel();
          }
        );
      } else if (url.endsWith(".obj")) {
        const objLoader = new OBJLoader();
        objLoader.load(
          product.model3dUrl,
          (obj) => {
            if (isDisposed) return;
            setIs3dLoading(false);
            obj.traverse((child) => {
              if ((child as THREE.Mesh).isMesh) {
                (child as THREE.Mesh).material = upholsteryMat;
                child.castShadow = !isSoftwareGl;
                child.receiveShadow = !isSoftwareGl;
              }
            });
            furnitureGroup.add(obj);
          },
          undefined,
          () => {
            setIs3dLoading(false);
            buildProceduralModel();
          }
        );
      } else {
        buildProceduralModel();
      }
    } else {
      buildProceduralModel();
    }

    function buildProceduralModel() {
      // 1. Seat Cushion (Rounded bevelled box)
      const seatGeo = new THREE.CylinderGeometry(0.72, 0.68, 0.18, 36);
      const seatMesh = new THREE.Mesh(seatGeo, upholsteryMat);
      seatMesh.position.set(0, 0.68, 0);
      seatMesh.castShadow = true;
      seatMesh.receiveShadow = true;
      furnitureGroup.add(seatMesh);

      // 2. Wrap-around Curved Ergonomic Backrest
      const backCurve = new THREE.CylinderGeometry(0.72, 0.72, 0.64, 36, 1, true, -Math.PI * 0.75, Math.PI * 1.5);
      const backMat = upholsteryMat.clone();
      backMat.side = THREE.DoubleSide;
      backrestMaterialRef.current = backMat;
      const backMesh = new THREE.Mesh(backCurve, backMat);
      backMesh.position.set(0, 1.05, 0.08);
      backMesh.castShadow = true;
      furnitureGroup.add(backMesh);

      // 3. Ergonomic Lumbar Pillow Accent
      const pillowGeo = new THREE.CapsuleGeometry(0.24, 0.44, 8, 16);
      const pillowMat = new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.8,
        metalness: 0.05,
      });
      const pillowMesh = new THREE.Mesh(pillowGeo, pillowMat);
      pillowMesh.rotation.z = Math.PI / 2;
      pillowMesh.position.set(0, 0.88, 0.42);
      furnitureGroup.add(pillowMesh);

      // 4. Central Steel Mounting Plate
      const plateGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.04, 24);
      const plateMesh = new THREE.Mesh(plateGeo, steelMat);
      plateMesh.position.set(0, 0.57, 0);
      furnitureGroup.add(plateMesh);

      // 5. Four Angled Solid Wood Legs with Brass Ferrules
      const legAngles = [Math.PI / 4, (3 * Math.PI) / 4, (5 * Math.PI) / 4, (7 * Math.PI) / 4];
      legAngles.forEach((angle) => {
        const legGroup = new THREE.Group();
        legGroup.position.set(0, 0.57, 0);
        legGroup.rotation.y = angle;

        // Wooden leg strut (angled outward)
        const legGeo = new THREE.CylinderGeometry(0.038, 0.024, 0.64, 16);
        const legMesh = new THREE.Mesh(legGeo, woodMat);
        legMesh.position.set(0.22, -0.28, 0);
        legMesh.rotation.z = -0.32;
        legMesh.castShadow = true;
        legGroup.add(legMesh);

        // Brass end-ferrule cap
        const ferruleGeo = new THREE.CylinderGeometry(0.025, 0.022, 0.08, 16);
        const ferruleMesh = new THREE.Mesh(ferruleGeo, brassMat);
        ferruleMesh.position.set(0.31, -0.54, 0);
        ferruleMesh.rotation.z = -0.32;
        legGroup.add(ferruleMesh);

        furnitureGroup.add(legGroup);
      });
    }

    // Animation & render loop
    let reqId = 0;
    const animate = () => {
      reqId = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    // Resize handler
    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", handleResize);

    return () => {
      isDisposed = true;
      cancelAnimationFrame(reqId);
      window.removeEventListener("resize", handleResize);
      renderer.dispose();
      scene.clear();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [activeTab, product.id, product.model3dUrl]);

  // Camera preset transitions
  const applyCameraPreset = (preset: "front" | "angle" | "side" | "top") => {
    setCameraPreset(preset);
    if (!cameraRef.current || !controlsRef.current) return;
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;

    switch (preset) {
      case "front":
        cam.position.set(0, 1.2, 3.8);
        ctrl.target.set(0, 0.75, 0);
        break;
      case "angle":
        cam.position.set(2.8, 2.2, 3.4);
        ctrl.target.set(0, 0.75, 0);
        break;
      case "side":
        cam.position.set(4.0, 1.2, 0);
        ctrl.target.set(0, 0.75, 0);
        break;
      case "top":
        cam.position.set(0.1, 4.5, 0.1);
        ctrl.target.set(0, 0.75, 0);
        break;
    }
    ctrl.update();
  };

  // -------------------------------------------------------------
  // 2. VIDEO PLAYER CONTROLS (MAX 10MB VIDEO SUPPORT)
  // -------------------------------------------------------------
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isLooping, setIsLooping] = useState(true);

  const activeVideoUrl = product.videoUrl || "/assets/homeslider/showcase-architectural.mp4";

  const togglePlay = () => {
    if (!videoRef.current) return;
    if (isPlaying) {
      videoRef.current.pause();
      setIsPlaying(false);
    } else {
      videoRef.current.play().catch(() => {});
      setIsPlaying(true);
    }
  };

  const toggleMute = () => {
    if (!videoRef.current) return;
    videoRef.current.muted = !isMuted;
    setIsMuted(!isMuted);
  };

  const handleTimeUpdate = () => {
    if (!videoRef.current) return;
    setCurrentTime(videoRef.current.currentTime);
  };

  const handleLoadedMetadata = () => {
    if (!videoRef.current) return;
    setDuration(videoRef.current.duration);
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = Number(e.target.value);
    if (!videoRef.current) return;
    videoRef.current.currentTime = val;
    setCurrentTime(val);
  };

  // -------------------------------------------------------------
  // 3. 360° TURNTABLE DRAG INTERACTION
  // -------------------------------------------------------------
  const [turntableDeg, setTurntableDeg] = useState(0);
  const [isDraggingTurntable, setIsDraggingTurntable] = useState(false);
  const [dragStartX, setDragStartX] = useState(0);
  const [dragStartDeg, setDragStartDeg] = useState(0);

  const handlePointerDownTurntable = (e: React.PointerEvent) => {
    setIsDraggingTurntable(true);
    setDragStartX(e.clientX);
    setDragStartDeg(turntableDeg);
  };

  const handlePointerMoveTurntable = (e: React.PointerEvent) => {
    if (!isDraggingTurntable) return;
    const delta = e.clientX - dragStartX;
    const newAngle = Math.round((dragStartDeg + delta * 0.75 + 360) % 360);
    setTurntableDeg(newAngle);
  };

  const handlePointerUpTurntable = () => {
    setIsDraggingTurntable(false);
  };

  // -------------------------------------------------------------
  // 4. ADMIN QUICK UPLOAD (3D & VIDEO WITH 10MB LIMIT CHECK)
  // -------------------------------------------------------------
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  const fileInputRef3D = useRef<HTMLInputElement>(null);
  const fileInputRefVideo = useRef<HTMLInputElement>(null);

  const handle3DFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploading(true);
    setUploadNotice("Uploading 3D Model file (.glb/.obj)...");
    setUploadError(null);

    try {
      const res = await uploadProductMediaFile(file, "product_3d");
      onUpdateProductMedia?.({ model3dUrl: res.url });
      setUploadNotice("3D model updated successfully!");
      setActiveTab("3d");
      setTimeout(() => setUploadNotice(null), 3000);
    } catch (err: unknown) {
      setUploadError(
        err instanceof Error ? err.message : "Failed to upload 3D file."
      );
    } finally {
      setIsUploading(false);
      if (fileInputRef3D.current) fileInputRef3D.current.value = "";
    }
  };

  const handleVideoFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Strict 10MB check
    if (file.size > 10 * 1024 * 1024) {
      setUploadError(
        `Video file exceeds maximum 10MB limit (${(file.size / (1024 * 1024)).toFixed(1)}MB). Please choose a video under 10MB.`
      );
      if (fileInputRefVideo.current) fileInputRefVideo.current.value = "";
      return;
    }

    setIsUploading(true);
    setUploadNotice("Uploading 360 Product Video (max 10MB)...");
    setUploadError(null);

    try {
      const res = await uploadProductMediaFile(file, "product_video");
      onUpdateProductMedia?.({ videoUrl: res.url });
      setUploadNotice("360 Product Video updated successfully!");
      setActiveTab("video");
      setTimeout(() => setUploadNotice(null), 3000);
    } catch (err: unknown) {
      setUploadError(
        err instanceof Error ? err.message : "Failed to upload video."
      );
    } finally {
      setIsUploading(false);
      if (fileInputRefVideo.current) fileInputRefVideo.current.value = "";
    }
  };

  return (
    <div className="w-full space-y-3.5 select-none">
      {/* Top Media Mode Switcher Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/90 pb-2.5">
        <div className="flex items-center gap-1.5 p-1 bg-slate-100/90 rounded-2xl border border-slate-200">
          <button
            type="button"
            onClick={() => setActiveTab("photo")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === "photo"
                ? "bg-white text-[#0e4b5d] shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <FiCamera className="text-sm" />
            <span>Photo Gallery</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("3d")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === "3d"
                ? "bg-[#0e4b5d] text-white shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <FiBox className="text-sm" />
            <span>Interactive 3D</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("video")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === "video"
                ? "bg-[#0e4b5d] text-white shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <FiVideo className="text-sm" />
            <span>360 Video (10MB)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("turntable")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === "turntable"
                ? "bg-white text-[#0e4b5d] shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <FiRotateCw className="text-sm" />
            <span>Turntable</span>
          </button>
        </div>

        {/* Admin Media Upload Quick Actions */}
        {canManageMedia && (
          <div className="flex items-center gap-2">
            <input
              type="file"
              ref={fileInputRef3D}
              onChange={handle3DFileUpload}
              accept=".glb,.gltf,.obj"
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef3D.current?.click()}
              disabled={isUploading}
              className="px-2.5 py-1.5 rounded-xl bg-slate-50 hover:bg-white text-slate-700 hover:text-[#0e4b5d] border border-slate-200 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
              title="Upload 3D model file (.glb, .gltf, .obj)"
            >
              <FiUploadCloud className="text-xs" />
              <span>+ 3D Model</span>
            </button>

            <input
              type="file"
              ref={fileInputRefVideo}
              onChange={handleVideoFileUpload}
              accept="video/mp4,video/webm,video/quicktime,.mov,.mp4"
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRefVideo.current?.click()}
              disabled={isUploading}
              className="px-2.5 py-1.5 rounded-xl bg-slate-50 hover:bg-white text-slate-700 hover:text-[#0e4b5d] border border-slate-200 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
              title="Upload 360 showcase video (Maximum 10MB)"
            >
              <FiVideo className="text-xs" />
              <span>+ Video (≤10MB)</span>
            </button>
          </div>
        )}
      </div>

      {/* Upload Feedback Notices */}
      {uploadNotice && (
        <div className="p-2.5 rounded-xl bg-teal-50 border border-teal-200 text-teal-900 text-xs font-bold flex items-center gap-2 animate-fadeIn">
          <FiCheck className="text-teal-600 shrink-0" />
          <span>{uploadNotice}</span>
        </div>
      )}
      {uploadError && (
        <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center justify-between gap-2 animate-fadeIn">
          <span>⚠️ {uploadError}</span>
          <button
            type="button"
            onClick={() => setUploadError(null)}
            className="text-rose-500 hover:text-rose-700 text-xs cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* MEDIA STAGE CONTAINER */}
      {/* ------------------------------------------------------------- */}
      <div className="relative aspect-[4/3] w-full rounded-3xl overflow-hidden bg-[#f4f6f8] border border-slate-200 shadow-md flex items-center justify-center">
        {/* ========================================================= */}
        {/* TAB 1: PHOTO GALLERY MODE */}
        {/* ========================================================= */}
        {activeTab === "photo" && (
          <div className="relative w-full h-full flex items-center justify-center p-6 bg-radial from-white to-slate-100">
            <img
              src={currentPhotoUrl}
              alt={product.name}
              className="max-w-full max-h-full object-contain drop-shadow-xl transition-all duration-300"
              referrerPolicy="no-referrer"
            />

            {/* Color Variant Badge in Photo View */}
            <div className="absolute top-4 left-4 flex items-center gap-1.5 bg-white/90 backdrop-blur-md px-3 py-1 rounded-full text-xs font-bold text-slate-700 shadow-xs border border-white">
              <span
                style={{ backgroundColor: activeColor?.hex || "#0891b2" }}
                className="w-3.5 h-3.5 rounded-full border border-slate-300 shrink-0"
              />
              <span>{activeColor?.name || "Standard Finish"}</span>
            </div>

            {/* Quick 3D Switch Pill */}
            <button
              type="button"
              onClick={() => setActiveTab("3d")}
              className="absolute bottom-4 right-4 px-3.5 py-2 rounded-2xl bg-[#0e4b5d] hover:bg-[#093542] text-white text-xs font-extrabold shadow-lg shadow-[#0e4b5d]/30 flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <FiBox className="text-sm" />
              <span>Launch 3D View</span>
            </button>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 2: INTERACTIVE 3D WEBGL (THREE.JS) */}
        {/* ========================================================= */}
        {activeTab === "3d" && (
          <div className="relative w-full h-full flex flex-col justify-between">
            {/* 3D WebGL Canvas Mounting Point */}
            <div
              ref={threeMountRef}
              className="w-full h-full cursor-grab active:cursor-grabbing touch-none select-none"
            />

            {/* Top Indicator & Spec Overlay */}
            <div className="absolute top-3 inset-x-4 flex items-center justify-between pointer-events-none z-10">
              <div className="flex items-center gap-2 bg-white/85 backdrop-blur-md px-3 py-1 rounded-full text-xs font-extrabold text-[#0e4b5d] shadow-xs border border-white">
                <FiCompass className="text-sm animate-spin-slow" />
                <span>360° Studio Model</span>
                {is3dLoading && <span className="text-[10px] text-amber-600">(Loading...)</span>}
              </div>

              {/* Color variant swatch chip in 3D */}
              <div className="flex items-center gap-1.5 bg-white/85 backdrop-blur-md px-2.5 py-1 rounded-full text-xs font-semibold text-slate-700 border border-white shadow-xs">
                <span
                  style={{ backgroundColor: activeColor?.hex || "#0891b2" }}
                  className="w-3 h-3 rounded-full border border-slate-300"
                />
                <span className="text-[11px] font-bold">{activeColor?.name}</span>
              </div>
            </div>

            {/* Collapsible Bottom Control Dock with Zero Viewport Occlusion */}
            <div className="absolute bottom-3 inset-x-3 sm:inset-x-6 z-20 pointer-events-auto">
              <div className="bg-white/95 backdrop-blur-md rounded-2xl p-2 sm:p-2.5 shadow-lg border border-white flex flex-wrap items-center justify-between gap-2">
                {/* Degree Readout */}
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-100 text-[11px] font-extrabold text-slate-700">
                  <FiRotateCw className="text-[#0e4b5d]" />
                  <span>{orbitAngleDeg}°</span>
                </div>

                {/* Camera Angles Presets */}
                <div className="flex items-center gap-1">
                  {(["front", "angle", "side", "top"] as const).map((view) => (
                    <button
                      key={view}
                      type="button"
                      onClick={() => applyCameraPreset(view)}
                      className={`px-2.5 py-1 rounded-xl text-[10px] font-bold capitalize cursor-pointer transition-colors ${
                        cameraPreset === view
                          ? "bg-[#0e4b5d] text-white"
                          : "bg-slate-50 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {view}
                    </button>
                  ))}
                </div>

                {/* Studio Toggles */}
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setAutoRotate(!autoRotate)}
                    className={`px-2.5 py-1 rounded-xl text-[10px] font-bold cursor-pointer transition-colors ${
                      autoRotate
                        ? "bg-teal-50 text-[#0e4b5d] border border-teal-200"
                        : "bg-slate-100 text-slate-500 hover:bg-slate-200"
                    }`}
                    title="Toggle continuous auto-rotation"
                  >
                    Auto-spin
                  </button>

                  <button
                    type="button"
                    onClick={() => setWireframe(!wireframe)}
                    className={`px-2 py-1 rounded-xl text-[10px] font-bold cursor-pointer transition-colors ${
                      wireframe
                        ? "bg-slate-800 text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                    title="Toggle wireframe topology"
                  >
                    Wireframe
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 3: 360 VIDEO DEMONSTRATION (MAX 10MB) */}
        {/* ========================================================= */}
        {activeTab === "video" && (
          <div className="relative w-full h-full bg-slate-950 flex flex-col justify-between">
            <video
              ref={videoRef}
              src={activeVideoUrl}
              autoPlay
              loop={isLooping}
              muted={isMuted}
              playsInline
              onTimeUpdate={handleTimeUpdate}
              onLoadedMetadata={handleLoadedMetadata}
              className="w-full h-full object-contain cursor-pointer"
              onClick={togglePlay}
            />

            {/* Video Header Badge */}
            <div className="absolute top-4 left-4 z-10 flex items-center gap-2 bg-slate-900/80 backdrop-blur-md px-3 py-1 rounded-full text-white text-xs font-bold border border-white/20">
              <FiVideo className="text-teal-400" />
              <span>360 Video Demonstration (Max 10MB)</span>
            </div>

            {/* Floating Video Overlay Play/Pause Button */}
            {!isPlaying && (
              <button
                type="button"
                onClick={togglePlay}
                className="absolute inset-0 m-auto w-14 h-14 rounded-full bg-black/60 backdrop-blur-md text-white flex items-center justify-center hover:scale-110 transition-transform cursor-pointer shadow-xl border border-white/20"
                aria-label="Play video"
              >
                <FiPlay className="text-2xl ml-1 text-teal-400" />
              </button>
            )}

            {/* Bottom Video Controls Bar */}
            <div className="absolute bottom-0 inset-x-0 p-3 sm:p-4 bg-gradient-to-t from-black/90 via-black/50 to-transparent flex flex-col gap-2 z-20 text-white">
              <input
                type="range"
                min={0}
                max={duration || 100}
                step={0.1}
                value={currentTime}
                onChange={handleSeek}
                className="w-full h-1.5 bg-white/30 rounded-lg appearance-none cursor-pointer accent-teal-400"
              />

              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={togglePlay}
                    className="hover:text-teal-400 transition-colors cursor-pointer"
                    aria-label={isPlaying ? "Pause" : "Play"}
                  >
                    {isPlaying ? <FiPause className="text-base" /> : <FiPlay className="text-base" />}
                  </button>

                  <button
                    type="button"
                    onClick={toggleMute}
                    className="hover:text-teal-400 transition-colors cursor-pointer"
                    aria-label={isMuted ? "Unmute" : "Mute"}
                  >
                    {isMuted ? <FiVolumeX className="text-base" /> : <FiVolume2 className="text-base" />}
                  </button>

                  <span className="font-mono text-[11px] text-white/80">
                    {Math.floor(currentTime)}s / {Math.floor(duration || 0)}s
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsLooping(!isLooping)}
                    className={`px-2 py-0.5 rounded text-[11px] font-bold cursor-pointer transition-colors ${
                      isLooping ? "bg-teal-500/30 text-teal-300" : "text-white/60"
                    }`}
                  >
                    Loop
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 4: 360 TURNTABLE ANGLE SCRUB */}
        {/* ========================================================= */}
        {activeTab === "turntable" && (
          <div
            className="relative w-full h-full flex flex-col items-center justify-center p-6 select-none cursor-grab active:cursor-grabbing touch-none"
            onPointerDown={handlePointerDownTurntable}
            onPointerMove={handlePointerMoveTurntable}
            onPointerUp={handlePointerUpTurntable}
            onPointerLeave={handlePointerUpTurntable}
          >
            {/* Turntable Pedestal Base */}
            <div
              aria-hidden="true"
              className="absolute bottom-10 w-64 h-16 rounded-full border-2 border-slate-300/60 bg-white/50 shadow-inner -z-0"
              style={{ transform: "perspective(400px) rotateX(65deg)" }}
            />

            {/* Rotatable Turntable Object */}
            <div
              className="relative z-10 flex items-center justify-center transition-transform duration-75 ease-out"
              style={{
                transform: `perspective(800px) rotateY(${turntableDeg}deg)`,
              }}
            >
              <img
                src={currentPhotoUrl}
                alt={product.name}
                className="w-56 h-56 sm:w-64 sm:h-64 object-contain drop-shadow-2xl"
                referrerPolicy="no-referrer"
              />
            </div>

            {/* Degree Scrub Pill */}
            <div className="absolute bottom-4 flex items-center gap-3 bg-white/95 backdrop-blur-md px-4 py-1.5 rounded-full shadow-md border border-white text-xs font-extrabold text-slate-700">
              <button
                type="button"
                onClick={() => setTurntableDeg((prev) => (prev - 45 + 360) % 360)}
                className="p-1 hover:text-[#0e4b5d] cursor-pointer"
                title="Rotate 45° Left"
              >
                ◀
              </button>
              <div className="flex items-center gap-1.5 text-xs text-[#0e4b5d]">
                <FiRotateCw className="animate-spin-slow" />
                <span>Drag to rotate · {turntableDeg}°</span>
              </div>
              <button
                type="button"
                onClick={() => setTurntableDeg((prev) => (prev + 45) % 360)}
                className="p-1 hover:text-[#0e4b5d] cursor-pointer"
                title="Rotate 45° Right"
              >
                ▶
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Viewing Angle Thumbnails Below Media Stage */}
      {product.angles.length > 1 && (
        <div className="flex items-center gap-3 overflow-x-auto pb-1 no-scrollbar">
          {product.angles.map((ang, idx) => {
            const isSelected = selectedAngleIndex === idx && activeTab === "photo";
            return (
              <button
                key={ang.label}
                type="button"
                onClick={() => {
                  onSelectAngleIndex(idx);
                  setActiveTab("photo");
                }}
                className={`px-3 py-2 rounded-2xl border text-xs font-semibold flex items-center gap-2.5 cursor-pointer transition-all shrink-0 ${
                  isSelected
                    ? "border-[#0e4b5d] bg-cyan-50/70 text-[#0e4b5d] shadow-xs"
                    : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                }`}
              >
                <img
                  src={ang.image}
                  alt={ang.label}
                  className="w-9 h-9 rounded-lg object-contain bg-slate-50"
                  referrerPolicy="no-referrer"
                />
                <div className="text-left">
                  <span className="block font-bold leading-tight">{ang.label}</span>
                  <span className="text-[10px] text-slate-400">{ang.rotationDeg}° angle</span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
