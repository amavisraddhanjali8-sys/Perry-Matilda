import { useCallback, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { Maximize2, Pause, Play, RotateCcw } from "lucide-react";
import {
  computePartAssemblyProgress,
  createInitialPartState,
  stepPartKinematics,
  type PartKinematicsConfig,
  type PartKinematicsState,
  type PointerField,
  type Vec3,
} from "../../utils/footer3DPhysics";

interface ArticulatedPart {
  mesh: THREE.Object3D;
  config: PartKinematicsConfig;
  state: PartKinematicsState;
  articleIndex: number;
  partIndex: number;
}

interface ArticleCluster {
  name: string;
  group: THREE.Group;
  origin: Vec3;
  baseYaw: number;
}

function detectSoftwareWebGL(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  try {
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    if (!ext) return false;
    const renderer = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || "");
    return /swiftshader|llvmpipe|softpipe|mesa offscreen|microsoft basic render/i.test(renderer);
  } catch {
    return false;
  }
}

function createWalnutTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 512, 0);
    grad.addColorStop(0, "#3b2416");
    grad.addColorStop(0.35, "#543420");
    grad.addColorStop(0.65, "#422718");
    grad.addColorStop(1, "#2f1b10");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    for (let i = 0; i < 160; i++) {
      const y = (i / 160) * 512;
      ctx.strokeStyle = i % 3 === 0 ? "rgba(24, 12, 6, 0.32)" : "rgba(116, 76, 46, 0.22)";
      ctx.lineWidth = 1 + (i % 4) * 0.7;
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 0; x <= 512; x += 32) {
        const wave = Math.sin(x * 0.015 + i * 0.35) * 4.5 + Math.cos(i * 0.2) * 2.5;
        ctx.lineTo(x, y + wave);
      }
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(4, maxAniso);
  return tex;
}

function createBoucleTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#0e5868";
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 4) {
      for (let x = 0; x < 256; x += 4) {
        const v = ((x * 13 + y * 29) % 31) / 31;
        ctx.fillStyle =
          v > 0.6
            ? "rgba(92, 198, 212, 0.22)"
            : v < 0.3
              ? "rgba(6, 36, 44, 0.32)"
              : "rgba(26, 118, 134, 0.18)";
        ctx.fillRect(x, y, 3, 2);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.anisotropy = Math.min(4, maxAniso);
  return tex;
}

function createBrushedBrassTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 256, 256);
    grad.addColorStop(0, "#d2a96e");
    grad.addColorStop(0.5, "#ebd09c");
    grad.addColorStop(1, "#b4864b");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 2) {
      ctx.fillStyle = y % 4 === 0 ? "rgba(255,244,214,0.16)" : "rgba(90,62,28,0.14)";
      ctx.fillRect(0, y, 256, 1);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(4, maxAniso);
  return tex;
}

function createRoundedRectShape(width: number, height: number, radius: number): THREE.Shape {
  const s = new THREE.Shape();
  const x = -width / 2;
  const y = -height / 2;
  const r = Math.min(radius, width / 2, height / 2);
  s.moveTo(x + r, y);
  s.lineTo(x + width - r, y);
  s.quadraticCurveTo(x + width, y, x + width, y + r);
  s.lineTo(x + width, y + height - r);
  s.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  s.lineTo(x + r, y + height);
  s.quadraticCurveTo(x, y + height, x, y + height - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

export default function Footer3DAssemblyStage() {
  const stageRef = useRef<HTMLDivElement>(null);
  const mountRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const [isPlaying, setIsPlaying] = useState(true);
  const [isExploded, setIsExploded] = useState(false);
  const [webglReady, setWebglReady] = useState(true);

  const isPlayingRef = useRef(true);
  const isExplodedRef = useRef(false);
  const replayTriggerRef = useRef<(() => void) | null>(null);
  const burstTriggerRef = useRef<((strength: number) => void) | null>(null);

  useEffect(() => {
    isPlayingRef.current = isPlaying;
    const vid = videoRef.current;
    if (!vid) return;
    if (isPlaying) {
      vid.play().catch(() => {});
    } else {
      vid.pause();
    }
  }, [isPlaying]);

  useEffect(() => {
    isExplodedRef.current = isExploded;
  }, [isExploded]);

  const handleAssembleClick = useCallback(() => {
    setIsExploded(false);
    isExplodedRef.current = false;
    setIsPlaying(true);
    isPlayingRef.current = true;
    replayTriggerRef.current?.();
  }, []);

  const handleExplodeToggle = useCallback(() => {
    setIsExploded((prev) => {
      const next = !prev;
      isExplodedRef.current = next;
      if (next) {
        burstTriggerRef.current?.(9.5);
      }
      return next;
    });
    setIsPlaying(true);
    isPlayingRef.current = true;
  }, []);

  const handlePlayToggle = useCallback(() => {
    setIsPlaying((prev) => {
      const next = !prev;
      isPlayingRef.current = next;
      return next;
    });
  }, []);

  useEffect(() => {
    const stageEl = stageRef.current;
    const mountEl = mountRef.current;
    if (!stageEl || !mountEl) return;

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReducedMotion) {
      setIsPlaying(false);
      isPlayingRef.current = false;
    }

    let renderer: THREE.WebGLRenderer;
    try {
      // Quick software WebGL check on an initial context
      const testCanvas = document.createElement("canvas");
      const testGl =
        testCanvas.getContext("webgl2", { powerPreference: "high-performance" }) ||
        testCanvas.getContext("webgl", { powerPreference: "high-performance" });
      if (!testGl) {
        setWebglReady(false);
        return;
      }
      const isSoftwareGl = detectSoftwareWebGL(testGl);
      const loseExt = testGl.getExtension("WEBGL_lose_context");
      loseExt?.loseContext();

      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: "high-performance",
      });
      renderer.setClearColor(0x000000, 0);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.18;
      renderer.shadowMap.enabled = !isSoftwareGl;
      if (!isSoftwareGl) {
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      }

      const dpr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);
      renderer.setPixelRatio(dpr);

      const width = Math.max(320, mountEl.clientWidth || 1280);
      const height = Math.max(240, mountEl.clientHeight || 380);
      renderer.setSize(width, height, false);
      renderer.domElement.style.width = "100%";
      renderer.domElement.style.height = "100%";
      renderer.domElement.style.display = "block";
      mountEl.innerHTML = "";
      mountEl.appendChild(renderer.domElement);

      const scene = new THREE.Scene();

      // Environment reflections via RoomEnvironment (all devices for crisp metallic highlights)
      const pmrem = new THREE.PMREMGenerator(renderer);
      const envRoom = new RoomEnvironment();
      const envRenderTarget = pmrem.fromScene(envRoom, 0.04);
      scene.environment = envRenderTarget.texture;
      envRoom.dispose();

      const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 60);
      camera.position.set(0, 1.55, 11.4);
      camera.lookAt(0, 0.05, 0);

      // Three-point gallery lighting
      const hemiLight = new THREE.HemisphereLight(0x88d4e0, 0x1a1511, 0.95);
      scene.add(hemiLight);

      const keyLight = new THREE.DirectionalLight(0xfff1dc, 2.35);
      keyLight.position.set(5.5, 8.2, 6.4);
      if (!isSoftwareGl) {
        keyLight.castShadow = true;
        keyLight.shadow.mapSize.set(1024, 1024);
        keyLight.shadow.bias = -0.0006;
        keyLight.shadow.normalBias = 0.025;
      }
      scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight(0x4fd1e6, 1.45);
      rimLight.position.set(-6.5, 4.0, -4.5);
      scene.add(rimLight);

      const warmAccentLight = new THREE.PointLight(0xeab878, 1.6, 16);
      warmAccentLight.position.set(0, 2.6, 3.2);
      scene.add(warmAccentLight);

      // Shared PBR materials + procedural textures
      const maxAniso = renderer.capabilities.getMaxAnisotropy();
      const walnutTex = createWalnutTexture(maxAniso);
      const boucleTex = createBoucleTexture(maxAniso);
      const brassTex = createBrushedBrassTexture(maxAniso);

      const walnutMat = new THREE.MeshStandardMaterial({
        map: walnutTex,
        roughness: 0.42,
        metalness: 0.08,
      });
      const boucleMat = new THREE.MeshStandardMaterial({
        map: boucleTex,
        roughness: 0.84,
        metalness: 0.04,
      });
      const linenMat = new THREE.MeshStandardMaterial({
        color: 0xded6c8,
        roughness: 0.88,
        metalness: 0.02,
      });
      const brassMat = new THREE.MeshStandardMaterial({
        map: brassTex,
        color: 0xebca8d,
        roughness: 0.24,
        metalness: 0.9,
      });
      const slateMat = new THREE.MeshStandardMaterial({
        color: 0x20272e,
        roughness: 0.36,
        metalness: 0.68,
      });
      const travertineMat = new THREE.MeshStandardMaterial({
        color: 0xc9bfb0,
        roughness: 0.72,
        metalness: 0.05,
      });
      const glassTopMat = new THREE.MeshPhysicalMaterial({
        color: 0x8ccad4,
        roughness: 0.1,
        metalness: 0.12,
        transmission: isSoftwareGl ? 0 : 0.48,
        opacity: isSoftwareGl ? 0.78 : 1,
        transparent: isSoftwareGl,
        thickness: 0.25,
        ior: 1.48,
      });
      const opalLightMat = new THREE.MeshStandardMaterial({
        color: 0xfff5e4,
        emissive: 0xffd194,
        emissiveIntensity: 0.85,
        roughness: 0.25,
        metalness: 0.05,
      });

      const geometries: THREE.BufferGeometry[] = [];
      const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
        geometries.push(g);
        return g;
      };

      const articles: ArticleCluster[] = [];
      const parts: ArticulatedPart[] = [];
      let globalPartCounter = 0;

      const addArticulatedMesh = (
        articleIndex: number,
        group: THREE.Group,
        geometry: THREE.BufferGeometry,
        material: THREE.Material,
        config: PartKinematicsConfig,
      ) => {
        const mesh = new THREE.Mesh(geometry, material);
        mesh.castShadow = !isSoftwareGl;
        mesh.receiveShadow = !isSoftwareGl;
        const state = createInitialPartState(config, !prefersReducedMotion);
        mesh.position.set(state.pos.x, state.pos.y, state.pos.z);
        mesh.rotation.set(state.rot.x, state.rot.y, state.rot.z);
        group.add(mesh);
        parts.push({
          mesh,
          config,
          state,
          articleIndex,
          partIndex: globalPartCounter++,
        });
      };

      // Subtle architectural plinth rings beneath each of the 3 articles
      const plinthGeo = trackGeo(new THREE.RingGeometry(0.95, 0.99, 48));
      const plinthMat = new THREE.MeshBasicMaterial({
        color: 0x3f6d78,
        transparent: true,
        opacity: 0.34,
        side: THREE.DoubleSide,
      });

      const origins: Vec3[] = [
        { x: -3.65, y: -0.22, z: 0 },
        { x: 0, y: -0.22, z: 0.25 },
        { x: 3.65, y: -0.22, z: 0 },
      ];

      origins.forEach((origin) => {
        const ring = new THREE.Mesh(plinthGeo, plinthMat);
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(origin.x, -1.12, origin.z);
        scene.add(ring);
      });

      // =========================================================================
      // ARTICLE 1 (LEFT): SCULPTURAL IRUL LOUNGE CHAIR (8 articulated joinery parts)
      // =========================================================================
      const chairGroup = new THREE.Group();
      chairGroup.position.set(origins[0].x, origins[0].y, origins[0].z);
      chairGroup.rotation.y = 0.36;
      scene.add(chairGroup);
      articles.push({ name: "Irul Lounge Chair", group: chairGroup, origin: origins[0], baseYaw: 0.36 });

      const seatShape = createRoundedRectShape(1.42, 1.24, 0.22);
      const seatGeo = trackGeo(
        new THREE.ExtrudeGeometry(seatShape, {
          depth: 0.22,
          bevelEnabled: true,
          bevelThickness: 0.05,
          bevelSize: 0.05,
          bevelSegments: 3,
        }),
      );
      seatGeo.center();

      addArticulatedMesh(0, chairGroup, seatGeo, boucleMat, {
        homePos: { x: 0, y: -0.1, z: 0.05 },
        homeRot: { x: Math.PI / 2 - 0.08, y: 0, z: 0 },
        explodeOffset: { x: -0.7, y: 0.85, z: 0.9 },
        explodeRot: { x: 0.45, y: -0.5, z: 0.35 },
        assemblyDelay: 0.08,
        mass: 1.15,
      });

      const backShape = createRoundedRectShape(1.38, 1.12, 0.24);
      const backGeo = trackGeo(
        new THREE.ExtrudeGeometry(backShape, {
          depth: 0.14,
          bevelEnabled: true,
          bevelThickness: 0.04,
          bevelSize: 0.04,
          bevelSegments: 3,
        }),
      );
      backGeo.center();

      addArticulatedMesh(0, chairGroup, backGeo, walnutMat, {
        homePos: { x: 0, y: 0.56, z: -0.54 },
        homeRot: { x: -0.22, y: 0, z: 0 },
        explodeOffset: { x: -0.95, y: 1.35, z: -0.85 },
        explodeRot: { x: -0.6, y: 0.7, z: -0.4 },
        assemblyDelay: 0.16,
        mass: 1.1,
      });

      const bolsterGeo = trackGeo(new THREE.CapsuleGeometry(0.16, 0.78, 8, 16));
      addArticulatedMesh(0, chairGroup, bolsterGeo, linenMat, {
        homePos: { x: 0, y: 0.26, z: -0.28 },
        homeRot: { x: 0, y: 0, z: Math.PI / 2 },
        explodeOffset: { x: 0.25, y: 1.45, z: 0.75 },
        explodeRot: { x: 0.7, y: 0.55, z: 0.8 },
        assemblyDelay: 0.28,
        mass: 0.75,
      });

      // Sculpted walnut armrests (Left & Right)
      const armGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.16, 1.18));
      addArticulatedMesh(0, chairGroup, armGeo, walnutMat, {
        homePos: { x: -0.74, y: 0.24, z: -0.02 },
        homeRot: { x: -0.06, y: 0, z: 0.05 },
        explodeOffset: { x: -1.65, y: 0.6, z: 0.4 },
        explodeRot: { x: 0.4, y: -0.85, z: 0.65 },
        assemblyDelay: 0.22,
        mass: 0.85,
      });
      addArticulatedMesh(0, chairGroup, armGeo, walnutMat, {
        homePos: { x: 0.74, y: 0.24, z: -0.02 },
        homeRot: { x: -0.06, y: 0, z: -0.05 },
        explodeOffset: { x: 1.45, y: 0.75, z: 0.5 },
        explodeRot: { x: -0.45, y: 0.85, z: -0.65 },
        assemblyDelay: 0.24,
        mass: 0.85,
      });

      // Brass under-frame stretcher
      const frameRingGeo = trackGeo(new THREE.TorusGeometry(0.54, 0.036, 12, 32));
      addArticulatedMesh(0, chairGroup, frameRingGeo, brassMat, {
        homePos: { x: 0, y: -0.42, z: 0 },
        homeRot: { x: Math.PI / 2, y: 0, z: 0 },
        explodeOffset: { x: 0.1, y: -0.9, z: 0.85 },
        explodeRot: { x: 0.8, y: 0.6, z: 0.9 },
        assemblyDelay: 0.04,
        mass: 0.9,
      });

      // 2 front-back paired splayed tapered timber legs
      const legGeo = trackGeo(new THREE.CylinderGeometry(0.055, 0.032, 0.82, 14));
      const legSpecs: Array<{ pos: Vec3; rot: Vec3; explode: Vec3; delay: number }> = [
        {
          pos: { x: -0.52, y: -0.56, z: 0.42 },
          rot: { x: 0.14, y: 0, z: 0.14 },
          explode: { x: -1.3, y: -0.75, z: 1.0 },
          delay: 0.02,
        },
        {
          pos: { x: 0.52, y: -0.56, z: 0.42 },
          rot: { x: 0.14, y: 0, z: -0.14 },
          explode: { x: 1.1, y: -0.85, z: 0.95 },
          delay: 0.06,
        },
        {
          pos: { x: -0.52, y: -0.56, z: -0.44 },
          rot: { x: -0.18, y: 0, z: 0.12 },
          explode: { x: -1.25, y: -0.7, z: -0.95 },
          delay: 0.1,
        },
        {
          pos: { x: 0.52, y: -0.56, z: -0.44 },
          rot: { x: -0.18, y: 0, z: -0.12 },
          explode: { x: 1.15, y: -0.75, z: -0.9 },
          delay: 0.12,
        },
      ];
      legSpecs.forEach((leg) => {
        addArticulatedMesh(0, chairGroup, legGeo, walnutMat, {
          homePos: leg.pos,
          homeRot: leg.rot,
          explodeOffset: leg.explode,
          explodeRot: { x: 0.7, y: 0.4, z: -0.7 },
          assemblyDelay: leg.delay,
          mass: 0.95,
        });
      });

      // =========================================================================
      // ARTICLE 2 (CENTER HERO): FLUTED PEDESTAL TABLE & HALO PENDANT (8 parts)
      // =========================================================================
      const tableGroup = new THREE.Group();
      tableGroup.position.set(origins[1].x, origins[1].y, origins[1].z);
      scene.add(tableGroup);
      articles.push({ name: "Fluted Pedestal & Pendant", group: tableGroup, origin: origins[1], baseYaw: 0 });

      // Lathe-turned sculpted basalt pedestal base
      const pedestalPoints = [
        new THREE.Vector2(0.56, -0.96),
        new THREE.Vector2(0.52, -0.84),
        new THREE.Vector2(0.32, -0.55),
        new THREE.Vector2(0.24, -0.2),
        new THREE.Vector2(0.3, 0.08),
        new THREE.Vector2(0.46, 0.2),
      ];
      const pedestalGeo = trackGeo(new THREE.LatheGeometry(pedestalPoints, 28));
      addArticulatedMesh(1, tableGroup, pedestalGeo, slateMat, {
        homePos: { x: 0, y: 0, z: 0 },
        homeRot: { x: 0, y: 0, z: 0 },
        explodeOffset: { x: 0, y: -1.1, z: -0.45 },
        explodeRot: { x: 0.35, y: 0.9, z: -0.25 },
        assemblyDelay: 0.04,
        mass: 1.35,
      });

      // Brass plinth base disc
      const basePlinthGeo = trackGeo(new THREE.CylinderGeometry(0.62, 0.66, 0.07, 36));
      addArticulatedMesh(1, tableGroup, basePlinthGeo, brassMat, {
        homePos: { x: 0, y: -0.96, z: 0 },
        homeRot: { x: 0, y: 0, z: 0 },
        explodeOffset: { x: -0.65, y: -1.25, z: 0.7 },
        explodeRot: { x: -0.5, y: 0.7, z: 0.4 },
        assemblyDelay: 0.0,
        mass: 1.2,
      });

      // Precision brass joinery collar
      const collarGeo = trackGeo(new THREE.TorusGeometry(0.34, 0.045, 14, 36));
      addArticulatedMesh(1, tableGroup, collarGeo, brassMat, {
        homePos: { x: 0, y: -0.18, z: 0 },
        homeRot: { x: Math.PI / 2, y: 0, z: 0 },
        explodeOffset: { x: 1.15, y: 0.35, z: 0.85 },
        explodeRot: { x: 0.95, y: -0.8, z: 0.7 },
        assemblyDelay: 0.14,
        mass: 0.75,
      });

      // Walnut tabletop deck
      const tabletopGeo = trackGeo(new THREE.CylinderGeometry(1.06, 1.02, 0.11, 44));
      addArticulatedMesh(1, tableGroup, tabletopGeo, walnutMat, {
        homePos: { x: 0, y: 0.25, z: 0 },
        homeRot: { x: 0, y: 0, z: 0 },
        explodeOffset: { x: -0.9, y: 0.95, z: 0.8 },
        explodeRot: { x: 0.45, y: -0.6, z: 0.35 },
        assemblyDelay: 0.18,
        mass: 1.1,
      });

      // Smoked architectural glass top inlay
      const glassDiscGeo = trackGeo(new THREE.CylinderGeometry(0.86, 0.86, 0.04, 40));
      addArticulatedMesh(1, tableGroup, glassDiscGeo, glassTopMat, {
        homePos: { x: 0, y: 0.32, z: 0 },
        homeRot: { x: 0, y: 0, z: 0 },
        explodeOffset: { x: 1.05, y: 1.2, z: 0.95 },
        explodeRot: { x: -0.55, y: 0.85, z: -0.45 },
        assemblyDelay: 0.25,
        mass: 0.8,
      });

      // Brass rim surround
      const tableRimGeo = trackGeo(new THREE.TorusGeometry(1.06, 0.032, 12, 48));
      addArticulatedMesh(1, tableGroup, tableRimGeo, brassMat, {
        homePos: { x: 0, y: 0.26, z: 0 },
        homeRot: { x: Math.PI / 2, y: 0, z: 0 },
        explodeOffset: { x: 0.8, y: 0.75, z: -0.9 },
        explodeRot: { x: 0.8, y: 0.4, z: -0.9 },
        assemblyDelay: 0.21,
        mass: 0.82,
      });

      // Suspended Architectural Halo Pendant Ring
      const haloGeo = trackGeo(new THREE.TorusGeometry(0.68, 0.038, 16, 48));
      addArticulatedMesh(1, tableGroup, haloGeo, brassMat, {
        homePos: { x: 0, y: 1.06, z: 0 },
        homeRot: { x: Math.PI / 2 + 0.18, y: 0.12, z: 0 },
        explodeOffset: { x: -0.95, y: 0.72, z: 0.55 },
        explodeRot: { x: -0.8, y: 1.0, z: 0.65 },
        assemblyDelay: 0.34,
        mass: 0.72,
      });

      // Glowing Opal Luminaire Sphere inside Halo
      const opalGeo = trackGeo(new THREE.SphereGeometry(0.22, 24, 24));
      addArticulatedMesh(1, tableGroup, opalGeo, opalLightMat, {
        homePos: { x: 0, y: 1.04, z: 0 },
        homeRot: { x: 0, y: 0, z: 0 },
        explodeOffset: { x: 0.72, y: 0.78, z: 0.75 },
        explodeRot: { x: 0.5, y: 0.5, z: 0.5 },
        assemblyDelay: 0.38,
        mass: 0.65,
      });

      // =========================================================================
      // ARTICLE 3 (RIGHT): MODULAR CREDENZA & GALLERY ARCH (8 articulated parts)
      // =========================================================================
      const credenzaGroup = new THREE.Group();
      credenzaGroup.position.set(origins[2].x, origins[2].y, origins[2].z);
      credenzaGroup.rotation.y = -0.34;
      scene.add(credenzaGroup);
      articles.push({ name: "Modular Credenza & Arch", group: credenzaGroup, origin: origins[2], baseYaw: -0.34 });

      const deckShape = createRoundedRectShape(1.88, 0.74, 0.08);
      const deckGeo = trackGeo(
        new THREE.ExtrudeGeometry(deckShape, {
          depth: 0.09,
          bevelEnabled: true,
          bevelThickness: 0.025,
          bevelSize: 0.025,
          bevelSegments: 2,
        }),
      );
      deckGeo.center();

      // Top Walnut Deck
      addArticulatedMesh(2, credenzaGroup, deckGeo, walnutMat, {
        homePos: { x: 0, y: 0.14, z: 0 },
        homeRot: { x: Math.PI / 2, y: 0, z: 0 },
        explodeOffset: { x: 0.65, y: 1.1, z: 0.75 },
        explodeRot: { x: 0.45, y: 0.6, z: -0.35 },
        assemblyDelay: 0.18,
        mass: 1.15,
      });

      // Bottom Walnut Deck
      addArticulatedMesh(2, credenzaGroup, deckGeo, walnutMat, {
        homePos: { x: 0, y: -0.58, z: 0 },
        homeRot: { x: Math.PI / 2, y: 0, z: 0 },
        explodeOffset: { x: -0.55, y: -0.95, z: 0.6 },
        explodeRot: { x: -0.4, y: -0.5, z: 0.45 },
        assemblyDelay: 0.05,
        mass: 1.2,
      });

      // Left & Right Anodized Aluminium Cheek Frames
      const cheekGeo = trackGeo(new THREE.BoxGeometry(0.09, 0.84, 0.72));
      addArticulatedMesh(2, credenzaGroup, cheekGeo, slateMat, {
        homePos: { x: -0.92, y: -0.22, z: 0 },
        homeRot: { x: 0, y: 0, z: 0 },
        explodeOffset: { x: -1.55, y: 0.25, z: 0.5 },
        explodeRot: { x: 0.35, y: -0.8, z: 0.55 },
        assemblyDelay: 0.1,
        mass: 1.0,
      });
      addArticulatedMesh(2, credenzaGroup, cheekGeo, slateMat, {
        homePos: { x: 0.92, y: -0.22, z: 0 },
        homeRot: { x: 0, y: 0, z: 0 },
        explodeOffset: { x: 1.65, y: 0.35, z: -0.45 },
        explodeRot: { x: -0.35, y: 0.8, z: -0.55 },
        assemblyDelay: 0.12,
        mass: 1.0,
      });

      // Twin Teal Architectural Sliding Doors
      const doorGeo = trackGeo(new THREE.BoxGeometry(0.84, 0.62, 0.06));
      addArticulatedMesh(2, credenzaGroup, doorGeo, boucleMat, {
        homePos: { x: -0.44, y: -0.22, z: 0.34 },
        homeRot: { x: 0, y: 0, z: 0 },
        explodeOffset: { x: -1.1, y: 0.3, z: 1.35 },
        explodeRot: { x: 0.55, y: -0.9, z: 0.4 },
        assemblyDelay: 0.24,
        mass: 0.85,
      });
      addArticulatedMesh(2, credenzaGroup, doorGeo, boucleMat, {
        homePos: { x: 0.44, y: -0.22, z: 0.34 },
        homeRot: { x: 0, y: 0, z: 0 },
        explodeOffset: { x: 1.2, y: -0.1, z: 1.4 },
        explodeRot: { x: -0.5, y: 0.9, z: -0.4 },
        assemblyDelay: 0.27,
        mass: 0.85,
      });

      // Brass Architectural Arch Sculpture on Top
      const archGeo = trackGeo(new THREE.TorusGeometry(0.42, 0.048, 14, 32, Math.PI));
      addArticulatedMesh(2, credenzaGroup, archGeo, brassMat, {
        homePos: { x: -0.22, y: 0.24, z: 0.02 },
        homeRot: { x: 0, y: 0.22, z: 0 },
        explodeOffset: { x: -0.75, y: 0.95, z: 0.8 },
        explodeRot: { x: 0.75, y: 1.0, z: 0.65 },
        assemblyDelay: 0.33,
        mass: 0.7,
      });

      // Sculptural Travertine Vessel on Top
      const vesselPoints = [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.18, 0.02),
        new THREE.Vector2(0.24, 0.2),
        new THREE.Vector2(0.17, 0.42),
        new THREE.Vector2(0.11, 0.54),
        new THREE.Vector2(0.14, 0.62),
      ];
      const vesselGeo = trackGeo(new THREE.LatheGeometry(vesselPoints, 24));
      addArticulatedMesh(2, credenzaGroup, vesselGeo, travertineMat, {
        homePos: { x: 0.44, y: 0.2, z: 0.04 },
        homeRot: { x: 0, y: 0, z: 0 },
        explodeOffset: { x: 0.95, y: 1.0, z: 0.75 },
        explodeRot: { x: -0.7, y: 0.8, z: -0.6 },
        assemblyDelay: 0.38,
        mass: 0.68,
      });

      // Pre-allocated interaction scratch objects (zero per-frame allocations)
      const raycaster = new THREE.Raycaster();
      const pointerNdc = new THREE.Vector2();
      const stagePlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
      const hitPoint = new THREE.Vector3();
      const prevCursorWorld = new THREE.Vector3();
      let hasPrevCursor = false;

      const pointerField: PointerField = {
        active: false,
        worldPos: { x: 0, y: 0, z: 0 },
        worldVel: { x: 0, y: 0, z: 0 },
        radius: 3.05,
        strength: 72,
      };

      // Choreography state
      let assemblyClock = prefersReducedMotion ? 1.0 : 0.0;
      let idleCycleClock = 0;
      let pendingBurst = 0;

      replayTriggerRef.current = () => {
        assemblyClock = 0;
        idleCycleClock = 0;
        parts.forEach((p) => {
          const reset = createInitialPartState(p.config, true);
          p.state.pos.x = reset.pos.x;
          p.state.pos.y = reset.pos.y;
          p.state.pos.z = reset.pos.z;
          p.state.rot.x = reset.rot.x;
          p.state.rot.y = reset.rot.y;
          p.state.rot.z = reset.rot.z;
          p.state.vel.x = 0;
          p.state.vel.y = 0;
          p.state.vel.z = 0;
          p.state.angVel.x = 0;
          p.state.angVel.y = 0;
          p.state.angVel.z = 0;
        });
      };

      burstTriggerRef.current = (strength: number) => {
        pendingBurst = strength;
      };

      const updatePointerFromEvent = (clientX: number, clientY: number) => {
        const rect = renderer.domElement.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;
        pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
        pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointerNdc, camera);
        if (raycaster.ray.intersectPlane(stagePlane, hitPoint)) {
          if (hasPrevCursor) {
            pointerField.worldVel.x = (hitPoint.x - prevCursorWorld.x) * 24;
            pointerField.worldVel.y = (hitPoint.y - prevCursorWorld.y) * 24;
            pointerField.worldVel.z = 0;
          } else {
            pointerField.worldVel.x = 0;
            pointerField.worldVel.y = 0;
            pointerField.worldVel.z = 0;
          }
          prevCursorWorld.copy(hitPoint);
          hasPrevCursor = true;
          pointerField.worldPos.x = hitPoint.x;
          pointerField.worldPos.y = hitPoint.y;
          pointerField.worldPos.z = hitPoint.z;
          pointerField.active = true;
          idleCycleClock = 0; // Give direct control to the cursor immediately
        }
      };

      const onPointerMove = (e: PointerEvent) => {
        updatePointerFromEvent(e.clientX, e.clientY);
      };
      const onPointerDown = (e: PointerEvent) => {
        updatePointerFromEvent(e.clientX, e.clientY);
        pendingBurst = 8.5;
      };
      const onPointerLeave = () => {
        pointerField.active = false;
        pointerField.worldVel.x = 0;
        pointerField.worldVel.y = 0;
        pointerField.worldVel.z = 0;
        hasPrevCursor = false;
      };

      stageEl.addEventListener("pointermove", onPointerMove, { passive: true });
      stageEl.addEventListener("pointerdown", onPointerDown, { passive: true });
      stageEl.addEventListener("pointerleave", onPointerLeave, { passive: true });

      const onContextLost = (e: Event) => {
        e.preventDefault();
        setWebglReady(false);
      };
      const onContextRestored = () => {
        setWebglReady(true);
      };
      renderer.domElement.addEventListener("webglcontextlost", onContextLost);
      renderer.domElement.addEventListener("webglcontextrestored", onContextRestored);

      // Resize observer for responsive container fitting
      const resizeObserver = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (!entry) return;
        const w = Math.max(320, Math.floor(entry.contentRect.width));
        const h = Math.max(240, Math.floor(entry.contentRect.height));
        camera.aspect = w / h;
        // Pull camera slightly back on narrower screens so all 3 articles stay framed cleanly
        const targetZ = w < 640 ? 16.5 : w < 1024 ? 13.4 : 11.4;
        camera.position.z = targetZ;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
        renderer.render(scene, camera);
      });
      resizeObserver.observe(mountEl);

      // IntersectionObserver so off-screen footer spends zero CPU/GPU cycles
      let isVisible = true;
      const intersectionObserver = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          isVisible = Boolean(entry?.isIntersecting);
          const vid = videoRef.current;
          if (vid) {
            if (isVisible && isPlayingRef.current) {
              vid.play().catch(() => {});
            } else {
              vid.pause();
            }
          }
          if (isVisible && !rafId && !stopped) {
            lastTime = performance.now();
            scheduleNext();
          }
        },
        { threshold: 0.05 },
      );
      intersectionObserver.observe(stageEl);

      // GPU fence pacing on software WebGL (per threejs/SKILL.md — never setTimeout directly after render)
      const glCtx = renderer.getContext();
      const afterDraw = (fn: () => void) => {
        if (!isSoftwareGl || typeof WebGL2RenderingContext === "undefined" || !(glCtx instanceof WebGL2RenderingContext)) {
          rafId = requestAnimationFrame(fn);
          return;
        }
        const sync = glCtx.fenceSync(glCtx.SYNC_GPU_COMMANDS_COMPLETE, 0);
        if (!sync) {
          rafId = requestAnimationFrame(fn);
          return;
        }
        glCtx.flush();
        const poll = () => {
          if (stopped) {
            glCtx.deleteSync(sync);
            return;
          }
          const status = glCtx.clientWaitSync(sync, 0, 0);
          if (status === glCtx.TIMEOUT_EXPIRED) {
            setTimeout(poll, 16);
          } else {
            glCtx.deleteSync(sync);
            rafId = requestAnimationFrame(fn);
          }
        };
        setTimeout(poll, 16);
      };

      let stopped = false;
      let rafId = 0;
      let elapsed = 0;
      let lastTime = performance.now();

      const scheduleNext = () => {
        if (stopped || !isVisible) {
          rafId = 0;
          return;
        }
        afterDraw(tick);
      };

      // Initial crisp render
      renderer.render(scene, camera);

      const tick = () => {
        rafId = 0;
        if (stopped || !isVisible) return;

        const now = performance.now();
        const frameDt = Math.min(Math.max((now - lastTime) / 1000, 0.001), 0.16);
        lastTime = now;

        // Smooth decay of cursor velocity when pointer rests stationary
        const velDecay = Math.pow(0.84, frameDt * 60);
        pointerField.worldVel.x *= velDecay;
        pointerField.worldVel.y *= velDecay;

        if (isPlayingRef.current) {
          elapsed += frameDt;
          if (assemblyClock < 1) {
            assemblyClock = Math.min(1, assemblyClock + frameDt * 1.05);
          } else if (!pointerField.active && !isExplodedRef.current) {
            idleCycleClock += frameDt;
          }
        }

        // Periodic gentle architectural exploded-to-assembled showcase pulse when idle (every 14s)
        let idleExplodeWave = 0;
        if (!pointerField.active && !isExplodedRef.current && assemblyClock >= 1) {
          const cyclePos = idleCycleClock % 14;
          if (cyclePos > 10.5 && cyclePos < 12.6) {
            const local = (cyclePos - 10.5) / 2.1;
            idleExplodeWave = Math.sin(local * Math.PI) * 0.42;
          }
        }

        // Subtle gallery turntable drift on each furniture cluster
        for (let a = 0; a < articles.length; a++) {
          const cluster = articles[a];
          const cursorInfluenceX = pointerField.active
            ? Math.max(-0.22, Math.min(0.22, (pointerField.worldPos.x - cluster.origin.x) * 0.05))
            : 0;
          cluster.group.rotation.y =
            cluster.baseYaw + Math.sin(elapsed * 0.42 + a * 1.35) * 0.22 + cursorInfluenceX;
        }

        // Sub-step spring physics so assembly & cursor throw-out stay true real-time at any FPS
        const subSteps = Math.max(1, Math.ceil(frameDt / 0.024));
        const subDt = frameDt / subSteps;
        let thrownCount = 0;
        const burst = pendingBurst;
        pendingBurst = 0;

        for (let i = 0; i < parts.length; i++) {
          const item = parts[i];
          const cluster = articles[item.articleIndex];

          const partAssembly = computePartAssemblyProgress(
            assemblyClock,
            item.config.assemblyDelay,
          );
          const partExplode = isExplodedRef.current
            ? 0.85
            : Math.max(1 - partAssembly, idleExplodeWave);

          for (let s = 0; s < subSteps; s++) {
            stepPartKinematics(item.state, item.config, pointerField, subDt, {
              globalExplode: partExplode,
              time: elapsed,
              partIndex: item.partIndex,
              articleWorldOrigin: cluster.origin,
              burstImpulse: s === 0 ? burst : 0,
            });
          }

          item.mesh.position.set(item.state.pos.x, item.state.pos.y, item.state.pos.z);
          item.mesh.rotation.set(item.state.rot.x, item.state.rot.y, item.state.rot.z);

          if (item.state.isThrown) {
            thrownCount++;
          }
        }

        // Subtle camera parallax tied to cursor without distracting tilt
        const camTargetX = pointerField.active ? pointerField.worldPos.x * 0.065 : 0;
        const camTargetY = pointerField.active ? 1.55 + pointerField.worldPos.y * 0.045 : 1.55;
        camera.position.x += (camTargetX - camera.position.x) * Math.min(1, frameDt * 4.5);
        camera.position.y += (camTargetY - camera.position.y) * Math.min(1, frameDt * 4.5);
        camera.lookAt(0, 0.05, 0);

        // Sync lightweight DOM attributes for Playwright & screen-reader inspection (no React re-render)
        stageEl.dataset.thrownParts = String(thrownCount);
        stageEl.dataset.stageMode = isExplodedRef.current
          ? "exploded"
          : pointerField.active && thrownCount > 0
            ? "scattering"
            : "assembled";

        renderer.render(scene, camera);
        scheduleNext();
      };

      scheduleNext();

      return () => {
        stopped = true;
        if (rafId) cancelAnimationFrame(rafId);
        resizeObserver.disconnect();
        intersectionObserver.disconnect();
        stageEl.removeEventListener("pointermove", onPointerMove);
        stageEl.removeEventListener("pointerdown", onPointerDown);
        stageEl.removeEventListener("pointerleave", onPointerLeave);
        renderer.domElement.removeEventListener("webglcontextlost", onContextLost);
        renderer.domElement.removeEventListener("webglcontextrestored", onContextRestored);

        geometries.forEach((g) => g.dispose());
        walnutTex.dispose();
        boucleTex.dispose();
        brassTex.dispose();
        walnutMat.dispose();
        boucleMat.dispose();
        linenMat.dispose();
        brassMat.dispose();
        slateMat.dispose();
        travertineMat.dispose();
        glassTopMat.dispose();
        opalLightMat.dispose();
        plinthMat.dispose();
        envRenderTarget.dispose();
        pmrem.dispose();
        renderer.dispose();
      };
    } catch {
      setWebglReady(false);
    }
  }, []);

  return (
    <div
      ref={stageRef}
      data-testid="footer-3d-assembly-stage"
      data-stage-mode="assembling"
      data-thrown-parts="26"
      className="relative w-full h-[300px] sm:h-[340px] lg:h-[390px] overflow-hidden bg-[#06090c] border-b border-neutral-800/90 select-none cursor-crosshair"
    >
      {/* Layer 0: Bespoke architectural dark atelier studio image backdrop */}
      <img
        src="/assets/furnish/footer_atelier_studio_backdrop.jpg"
        alt="Architectural atelier studio backdrop"
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover opacity-40 pointer-events-none"
      />

      {/* Layer 1: Ambient architectural motion video seamlessly blended */}
      <video
        ref={videoRef}
        src="/assets/homeslider/showcase-architectural.mp4"
        poster="/assets/furnish/footer_atelier_studio_backdrop.jpg"
        autoPlay
        muted
        loop
        playsInline
        preload="metadata"
        aria-hidden="true"
        className="absolute inset-0 w-full h-full object-cover opacity-22 mix-blend-screen pointer-events-none"
      />

      {/* Measured atmospheric vignette scrim so edges melt cleanly into obsidian footer */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none bg-gradient-to-b from-[#06090c]/85 via-transparent to-[#06090c]"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none bg-gradient-to-r from-[#06090c]/80 via-transparent to-[#06090c]/80"
      />

      {/* Layer 2: Dedicated WebGL Three.js Canvas Mount (isolated from React overlays) */}
      <div ref={mountRef} className="absolute inset-0 z-10" />

      {/* Graceful fallback copy only if WebGL is unavailable */}
      {!webglReady && (
        <div className="absolute inset-0 z-10 flex items-center justify-center pointer-events-none">
          <p className="text-xs tracking-[0.22em] uppercase text-neutral-300 m-0">
            Architectural Craft · Showroom Motion Reel
          </p>
        </div>
      )}

      {/* Top Editorial Overlay Header (minimal, zero pills, zero backdrop-blur) */}
      <div className="relative z-20 w-full max-w-[1720px] mx-auto px-4 sm:px-6 md:px-8 lg:px-10 xl:px-12 pt-5 sm:pt-6 pointer-events-none">
        <p className="text-[11px] font-semibold tracking-[0.22em] uppercase text-teal-300/90 m-0">
          Perry Matilda Atelier
        </p>
        <div className="mt-1 flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <h3 className="text-lg sm:text-2xl font-semibold tracking-tight text-white m-0 [text-wrap:balance]">
            Precision Joinery in Motion
          </h3>
          <p className="text-xs text-neutral-400 m-0">
            Hover across pieces to throw apart · release to re-assemble
          </p>
        </div>
      </div>

      {/* Bottom Interactive Strip: Quiet article captions + crisp solid control bar (NO backdrop-blur over WebGL) */}
      <div className="absolute inset-x-0 bottom-0 z-20 w-full max-w-[1720px] mx-auto px-4 sm:px-6 md:px-8 lg:px-10 xl:px-12 pb-4 sm:pb-5 flex flex-wrap items-center justify-between gap-3 pointer-events-none">
        <div className="hidden md:flex items-center gap-4 text-[11px] tracking-[0.14em] uppercase text-neutral-400">
          <span>Irul Lounge Chair</span>
          <span aria-hidden="true" className="text-neutral-600">
            ·
          </span>
          <span>Fluted Pedestal &amp; Halo</span>
          <span aria-hidden="true" className="text-neutral-600">
            ·
          </span>
          <span>Modular Credenza</span>
        </div>

        <div className="flex items-center gap-2 ml-auto pointer-events-auto">
          <button
            type="button"
            onClick={handleAssembleClick}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#0b1015] hover:bg-[#13202a] text-neutral-100 border border-white/15 hover:border-teal-400/60 text-[11px] font-semibold uppercase tracking-[0.14em] transition-colors cursor-pointer whitespace-nowrap shrink-0 rounded-none"
          >
            <RotateCcw className="w-3.5 h-3.5 text-teal-300" aria-hidden="true" />
            Assemble
          </button>

          <button
            type="button"
            onClick={handleExplodeToggle}
            aria-pressed={isExploded}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 border text-[11px] font-semibold uppercase tracking-[0.14em] transition-colors cursor-pointer whitespace-nowrap shrink-0 rounded-none ${
              isExploded
                ? "bg-[#0e4b5d] border-teal-400/80 text-white"
                : "bg-[#0b1015] hover:bg-[#13202a] border-white/15 hover:border-teal-400/60 text-neutral-100"
            }`}
          >
            <Maximize2 className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
            {isExploded ? "Exploded" : "Explode"}
          </button>

          <button
            type="button"
            onClick={handlePlayToggle}
            aria-label={isPlaying ? "Pause 3D motion" : "Play 3D motion"}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#0b1015] hover:bg-[#13202a] text-neutral-100 border border-white/15 hover:border-white/40 text-[11px] font-semibold uppercase tracking-[0.14em] transition-colors cursor-pointer whitespace-nowrap shrink-0 rounded-none"
          >
            {isPlaying ? (
              <>
                <Pause className="w-3.5 h-3.5 text-neutral-300" aria-hidden="true" />
                Pause
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 text-teal-300" aria-hidden="true" />
                Play
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
