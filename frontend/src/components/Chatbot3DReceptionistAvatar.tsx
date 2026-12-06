import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { computeChatbotCursorTargets } from "../../../shared/chatbotHelpers";

export interface Chatbot3DReceptionistAvatarProps {
  variant?: "launcher" | "concierge";
  isSpeaking?: boolean;
  isHovered?: boolean;
  className?: string;
}

const _tmpV3 = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  if (typeof document === "undefined") return false;
  try {
    const probe = document.createElement("canvas");
    const gl = probe.getContext("webgl2") || probe.getContext("webgl");
    if (!gl) return true;
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || "");
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

/**
 * Generates the white open-loop "ci" emblem texture matching the mascot's chest & laptop lid.
 */
function createOpenLoopLogoTexture(
  renderer: THREE.WebGLRenderer
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    const cx = size * 0.48;
    const cy = size * 0.54;
    const r = size * 0.23;

    // Thick white C-arc leaving gap around -42 deg (upper-right)
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = size * 0.115;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(cx, cy, r, -0.15, Math.PI * 1.62, false);
    ctx.stroke();

    // Floating circular dot at upper-right opening
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(
      cx + Math.cos(-0.68) * (r * 1.18),
      cy + Math.sin(-0.68) * (r * 1.18),
      size * 0.088,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates the luminous cobalt-cyan lower-crescent glossy eye texture.
 */
function createMascotEyeTexture(
  renderer: THREE.WebGLRenderer
): THREE.CanvasTexture {
  const w = 128;
  const h = 192;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    // Deep obsidian navy sclera/iris base
    ctx.fillStyle = "#081228";
    ctx.fillRect(0, 0, w, h);

    // Vibrant electric-cyan lower crescent glow
    const grad = ctx.createRadialGradient(
      w * 0.5,
      h * 0.78,
      6,
      w * 0.5,
      h * 0.72,
      w * 0.52
    );
    grad.addColorStop(0, "#00F0FF");
    grad.addColorStop(0.42, "#007BFF");
    grad.addColorStop(0.85, "#061A44");
    grad.addColorStop(1, "#081228");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(w * 0.5, h * 0.66, w * 0.37, h * 0.25, 0, 0, Math.PI * 2);
    ctx.fill();

    // Dark center pupil occlusion so glow forms a crisp bottom crescent
    ctx.fillStyle = "#071022";
    ctx.beginPath();
    ctx.ellipse(w * 0.5, h * 0.45, w * 0.34, h * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();

    // Glossy white primary catchlight upper-left
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.ellipse(w * 0.34, h * 0.34, w * 0.14, h * 0.12, -0.35, 0, Math.PI * 2);
    ctx.fill();

    // Soft secondary lower-right rim reflection
    ctx.fillStyle = "rgba(190, 244, 255, 0.72)";
    ctx.beginPath();
    ctx.arc(w * 0.68, h * 0.76, w * 0.055, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates dark chiclet keyboard deck texture for the inside of the mascot's laptop.
 */
function createKeyboardTexture(
  renderer: THREE.WebGLRenderer
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 160;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    ctx.fillStyle = "#16223C";
    ctx.fillRect(0, 0, 256, 160);
    ctx.fillStyle = "#0C1324";
    ctx.fillRect(14, 14, 228, 86);

    ctx.fillStyle = "#243456";
    const cols = 10;
    const rows = 4;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        ctx.fillRect(20 + c * 22, 20 + r * 20, 18, 15);
      }
    }
    // Trackpad outline
    ctx.strokeStyle = "#2A3C61";
    ctx.lineWidth = 2;
    ctx.strokeRect(88, 110, 80, 38);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds the plump bulbous teardrop bunny ear via LatheGeometry.
 */
function createTeardropEarGeometry(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [];
  const steps = 22;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps; // 0 = base, 1 = rounded tip
    const y = t * 0.74;
    // Narrow neck near bottom, plump rounded bulb toward 0.65, smoothly closing at 1.0
    let r = 0.085;
    if (t < 0.08) {
      r = 0.075 * Math.sin((t / 0.08) * (Math.PI / 2));
    } else if (t < 0.72) {
      const k = (t - 0.08) / 0.64;
      r = 0.075 + Math.pow(Math.sin(k * (Math.PI / 2)), 0.85) * 0.195;
    } else {
      const k = (t - 0.72) / 0.28;
      r = 0.27 * Math.cos(k * (Math.PI / 2));
    }
    pts.push(new THREE.Vector2(Math.max(0.0005, r), y));
  }
  const geo = new THREE.LatheGeometry(pts, 28);
  geo.computeVertexNormals();
  return geo;
}

export default function Chatbot3DReceptionistAvatar({
  variant = "launcher",
  isSpeaking = false,
  isHovered = false,
  className = "",
}: Chatbot3DReceptionistAvatarProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const speakingRef = useRef(isSpeaking);
  const hoveredRef = useRef(isHovered);
  const variantRef = useRef(variant);
  const pointerRef = useRef<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });
  const hoverSpinRef = useRef(0);
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    speakingRef.current = isSpeaking;
  }, [isSpeaking]);

  useEffect(() => {
    const prev = hoveredRef.current;
    hoveredRef.current = isHovered;
    if (isHovered && !prev) {
      hoverSpinRef.current = 1.0;
    }
  }, [isHovered]);

  useEffect(() => {
    variantRef.current = variant;
  }, [variant]);

  useEffect(() => {
    const container = mountRef.current;
    const wrapper = wrapperRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const fallbackSize = variant === "launcher" ? 116 : 60;
    const width = Math.max(48, container.clientWidth || fallbackSize);
    const height = Math.max(48, container.clientHeight || fallbackSize);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: !isSoftwareGl,
        powerPreference: "high-performance",
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.14;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    renderer.setSize(width, height, false);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.display = "block";

    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    // Studio environment map for rich PBR vinyl & laptop reflections
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 40);
    camera.position.set(0, 0.24, 5.15);
    camera.lookAt(0, 0.1, 0);

    // Bright Sunlit Ocean-Blue 3-Point Studio Lighting + Electric Aqua Rim Highlight
    const hemiLight = new THREE.HemisphereLight(0xd8fbff, 0x0066cc, 1.15);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfffaf2, 2.35);
    keyLight.position.set(3.2, 4.4, 4.2);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(512, 512);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 14;
      keyLight.shadow.camera.left = -2;
      keyLight.shadow.camera.right = 2;
      keyLight.shadow.camera.top = 2;
      keyLight.shadow.camera.bottom = -2;
      keyLight.shadow.bias = -0.0005;
    }
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0x7df9ff, 1.25);
    fillLight.position.set(-3.4, 1.4, 3.0);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0x00f0ff, 1.85);
    rimLight.position.set(-2.0, 2.8, -3.5);
    scene.add(rimLight);

    // Track disposable resources
    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];
    const textures: THREE.Texture[] = [];

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      geometries.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      materials.push(m);
      return m;
    };

    const logoTex = createOpenLoopLogoTexture(renderer);
    const eyeTex = createMascotEyeTexture(renderer);
    const keyboardTex = createKeyboardTexture(renderer);
    textures.push(logoTex, eyeTex, keyboardTex);

    // Bright Radiant Ocean-Blue Vinyl PBR Materials
    const blueBodyMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x008cff,
        emissive: 0x0046a8,
        emissiveIntensity: 0.16,
        roughness: 0.28,
        metalness: 0.04,
        clearcoat: 0.42,
        clearcoatRoughness: 0.24,
        sheen: 0.4,
        sheenColor: new THREE.Color(0x5eead4),
      })
    );

    const earBlueMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x009aff,
        emissive: 0x0052bd,
        emissiveIntensity: 0.14,
        roughness: 0.24,
        metalness: 0.05,
        clearcoat: 0.48,
        clearcoatRoughness: 0.2,
      })
    );

    const faceWhiteMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        roughness: 0.2,
        metalness: 0.02,
        clearcoat: 0.38,
        clearcoatRoughness: 0.18,
      })
    );

    const eyeMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        map: eyeTex,
        roughness: 0.08,
        metalness: 0.05,
        clearcoat: 1.0,
        clearcoatRoughness: 0.06,
      })
    );

    const darkFeatureMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0b152c,
        roughness: 0.42,
        metalness: 0.08,
      })
    );

    const tongueMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x00b4ff,
        emissive: 0x0077dd,
        emissiveIntensity: 0.45,
        roughness: 0.26,
        metalness: 0.05,
      })
    );

    const laptopChassisMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x16223b,
        roughness: 0.3,
        metalness: 0.62,
        clearcoat: 0.46,
        clearcoatRoughness: 0.22,
      })
    );

    const laptopKeybedMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: keyboardTex,
        roughness: 0.55,
        metalness: 0.15,
      })
    );

    const emblemMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: logoTex,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );

    // =========================================================
    // 1. Hierarchical Mascot Group (bottom-center grounded)
    // =========================================================
    const rootPivot = new THREE.Group();
    rootPivot.position.set(0, -0.95, 0);
    scene.add(rootPivot);

    // Contact shadow grounding plane
    const shadowCanvas = document.createElement("canvas");
    shadowCanvas.width = 128;
    shadowCanvas.height = 128;
    const sCtx = shadowCanvas.getContext("2d");
    if (sCtx) {
      const grad = sCtx.createRadialGradient(64, 64, 6, 64, 64, 60);
      grad.addColorStop(0, "rgba(0, 62, 190, 0.36)");
      grad.addColorStop(0.55, "rgba(0, 140, 255, 0.16)");
      grad.addColorStop(1, "rgba(0, 140, 255, 0)");
      sCtx.fillStyle = grad;
      sCtx.fillRect(0, 0, 128, 128);
    }
    const shadowTex = new THREE.CanvasTexture(shadowCanvas);
    shadowTex.colorSpace = THREE.SRGBColorSpace;
    textures.push(shadowTex);
    const contactShadow = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(1.9, 1.35)),
      trackMat(
        new THREE.MeshBasicMaterial({
          map: shadowTex,
          transparent: true,
          depthWrite: false,
        })
      )
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.set(0, 0.02, 0.04);
    rootPivot.add(contactShadow);

    const mascotGroup = new THREE.Group();
    // Slight hero three-quarter angle matching the reference artwork
    mascotGroup.rotation.y = -0.14;
    rootPivot.add(mascotGroup);

    // Feet (2 chubby oval nubs resting cleanly at y = 0.12)
    const footGeo = trackGeo(new THREE.SphereGeometry(0.24, 24, 18));
    const leftFoot = new THREE.Mesh(footGeo, blueBodyMat);
    leftFoot.scale.set(1.12, 0.56, 1.25);
    leftFoot.position.set(-0.37, 0.13, 0.14);
    leftFoot.rotation.y = 0.18;
    leftFoot.castShadow = !isSoftwareGl;
    leftFoot.receiveShadow = true;
    mascotGroup.add(leftFoot);

    const rightFoot = new THREE.Mesh(footGeo, blueBodyMat);
    rightFoot.scale.set(1.12, 0.56, 1.25);
    rightFoot.position.set(0.35, 0.13, 0.08);
    rightFoot.rotation.y = -0.18;
    rightFoot.castShadow = !isSoftwareGl;
    rightFoot.receiveShadow = true;
    mascotGroup.add(rightFoot);

    // Upper body / character pivot for subtle breathing, bounce, and cursor look
    const bodyRig = new THREE.Group();
    bodyRig.position.set(0, 1.0, 0);
    mascotGroup.add(bodyRig);

    // Primary Silhouette: Chubby rounded cobalt-blue body
    const bodyGeo = trackGeo(new THREE.SphereGeometry(0.92, 40, 32));
    const bodyMesh = new THREE.Mesh(bodyGeo, blueBodyMat);
    bodyMesh.scale.set(1.04, 0.98, 0.92);
    bodyMesh.castShadow = !isSoftwareGl;
    bodyMesh.receiveShadow = true;
    bodyRig.add(bodyMesh);

    // Chest white open-loop "ci" emblem
    const chestEmblem = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(0.46, 0.46)),
      emblemMat
    );
    chestEmblem.position.set(0.06, -0.35, 0.845);
    chestEmblem.rotation.x = 0.34;
    bodyRig.add(chestEmblem);

    // Secondary Read: Asymmetric Bunny-Ear Teardrop Crest on Top
    const earGeo = trackGeo(createTeardropEarGeometry());
    const earsGroup = new THREE.Group();
    earsGroup.position.set(0, 0.86, -0.02);
    bodyRig.add(earsGroup);

    const leftEarPivot = new THREE.Group();
    leftEarPivot.position.set(-0.04, 0, 0.02);
    leftEarPivot.rotation.set(0.08, 0, 0.46);
    const leftEar = new THREE.Mesh(earGeo, earBlueMat);
    leftEar.scale.set(1.06, 1.08, 0.95);
    leftEar.castShadow = !isSoftwareGl;
    leftEarPivot.add(leftEar);
    earsGroup.add(leftEarPivot);

    const rightEarPivot = new THREE.Group();
    rightEarPivot.position.set(0.05, -0.02, -0.02);
    rightEarPivot.rotation.set(-0.04, 0, -0.52);
    const rightEar = new THREE.Mesh(earGeo, earBlueMat);
    rightEar.scale.set(0.88, 0.86, 0.85);
    rightEar.castShadow = !isSoftwareGl;
    rightEarPivot.add(rightEar);
    earsGroup.add(rightEarPivot);

    // Recessed White Faceplate Oval
    const faceGroup = new THREE.Group();
    faceGroup.position.set(0, 0.14, 0.25);
    bodyRig.add(faceGroup);

    const faceplateGeo = trackGeo(new THREE.SphereGeometry(0.62, 36, 28));
    const faceplate = new THREE.Mesh(faceplateGeo, faceWhiteMat);
    faceplate.scale.set(1.04, 0.88, 0.82);
    faceplate.position.set(0, 0.02, 0.12);
    faceGroup.add(faceplate);

    // Expressive Face Features Rig (follows cursor slightly more than body)
    const eyesRig = new THREE.Group();
    eyesRig.position.set(0, 0.02, 0.62);
    faceGroup.add(eyesRig);

    const eyeGeo = trackGeo(new THREE.SphereGeometry(0.118, 24, 20));
    const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
    leftEye.scale.set(0.84, 1.15, 0.45);
    leftEye.position.set(-0.22, 0.04, 0.01);
    leftEye.rotation.y = -0.18;
    eyesRig.add(leftEye);

    const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
    rightEye.scale.set(0.84, 1.15, 0.45);
    rightEye.position.set(0.22, 0.04, 0.01);
    rightEye.rotation.y = 0.18;
    eyesRig.add(rightEye);

    // Curved Eyebrows contoured tightly onto faceplate
    const browCurveL = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-0.31, 0.23, -0.045),
      new THREE.Vector3(-0.22, 0.28, -0.025),
      new THREE.Vector3(-0.14, 0.24, -0.032)
    );
    const browL = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(browCurveL, 14, 0.022, 8, false)),
      darkFeatureMat
    );
    eyesRig.add(browL);

    const browCurveR = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(0.14, 0.24, -0.032),
      new THREE.Vector3(0.22, 0.28, -0.025),
      new THREE.Vector3(0.31, 0.23, -0.045)
    );
    const browR = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(browCurveR, 14, 0.022, 8, false)),
      darkFeatureMat
    );
    eyesRig.add(browR);

    // Open Happy Smile Mouth (D-shape cavity + vibrant blue tongue)
    const mouthGroup = new THREE.Group();
    mouthGroup.position.set(0, -0.15, -0.005);
    eyesRig.add(mouthGroup);

    const mouthShape = new THREE.Shape();
    mouthShape.moveTo(-0.14, 0.05);
    mouthShape.quadraticCurveTo(0, 0.02, 0.14, 0.05);
    mouthShape.quadraticCurveTo(0.13, -0.14, 0, -0.14);
    mouthShape.quadraticCurveTo(-0.13, -0.14, -0.14, 0.05);
    const mouthCavity = new THREE.Mesh(
      trackGeo(
        new THREE.ExtrudeGeometry(mouthShape, {
          depth: 0.03,
          bevelEnabled: true,
          bevelThickness: 0.01,
          bevelSize: 0.01,
          bevelSegments: 2,
        })
      ),
      darkFeatureMat
    );
    mouthGroup.add(mouthCavity);

    const tongueShape = new THREE.Shape();
    tongueShape.moveTo(-0.085, -0.06);
    tongueShape.quadraticCurveTo(0, -0.02, 0.085, -0.06);
    tongueShape.quadraticCurveTo(0.065, -0.125, 0, -0.125);
    tongueShape.quadraticCurveTo(-0.065, -0.125, -0.085, -0.06);
    const tongueMesh = new THREE.Mesh(
      trackGeo(
        new THREE.ExtrudeGeometry(tongueShape, {
          depth: 0.025,
          bevelEnabled: false,
        })
      ),
      tongueMat
    );
    tongueMesh.position.z = 0.014;
    mouthGroup.add(tongueMesh);

    // =========================================================
    // 2. Arms & Dark Navy Laptop with "ci" Back Emblem
    // =========================================================
    const laptopRig = new THREE.Group();
    laptopRig.position.set(0.32, -0.34, 0.86);
    laptopRig.rotation.set(0.1, -0.5, 0.05);
    bodyRig.add(laptopRig);

    // Laptop Base Deck
    const baseShape = new THREE.Shape();
    const bw = 0.44;
    const bd = 0.3;
    const br = 0.04;
    baseShape.moveTo(-bw + br, -bd);
    baseShape.lineTo(bw - br, -bd);
    baseShape.quadraticCurveTo(bw, -bd, bw, -bd + br);
    baseShape.lineTo(bw, bd - br);
    baseShape.quadraticCurveTo(bw, bd, bw - br, bd);
    baseShape.lineTo(-bw + br, bd);
    baseShape.quadraticCurveTo(-bw, bd, -bw, bd - br);
    baseShape.lineTo(-bw, -bd + br);
    baseShape.quadraticCurveTo(-bw, -bd, -bw + br, -bd);

    const baseGeo = trackGeo(
      new THREE.ExtrudeGeometry(baseShape, {
        depth: 0.045,
        bevelEnabled: true,
        bevelThickness: 0.015,
        bevelSize: 0.012,
        bevelSegments: 2,
      })
    );
    baseGeo.rotateX(Math.PI / 2);
    const laptopBase = new THREE.Mesh(baseGeo, laptopChassisMat);
    laptopBase.castShadow = !isSoftwareGl;
    laptopRig.add(laptopBase);

    // Keybed plane on top of base
    const keybedMesh = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(0.76, 0.48)),
      laptopKeybedMat
    );
    keybedMesh.rotation.x = -Math.PI / 2;
    keybedMesh.position.set(0, 0.018, 0.01);
    laptopRig.add(keybedMesh);

    // Laptop Lid hinged along the rear/right edge facing back toward character
    const lidPivot = new THREE.Group();
    lidPivot.position.set(0, 0.01, -0.28);
    lidPivot.rotation.x = -0.36; // Open ~110 degrees, showing outer navy lid + white "ci" logo toward viewer
    laptopRig.add(lidPivot);

    const lidShape = new THREE.Shape();
    const lw = 0.44;
    const lh = 0.54;
    const lr = 0.045;
    lidShape.moveTo(-lw + lr, 0);
    lidShape.lineTo(lw - lr, 0);
    lidShape.quadraticCurveTo(lw, 0, lw, lr);
    lidShape.lineTo(lw, lh - lr);
    lidShape.quadraticCurveTo(lw, lh, lw - lr, lh);
    lidShape.lineTo(-lw + lr, lh);
    lidShape.quadraticCurveTo(-lw, lh, -lw, lh - lr);
    lidShape.lineTo(-lw, lr);
    lidShape.quadraticCurveTo(-lw, 0, -lw + lr, 0);

    const lidGeo = trackGeo(
      new THREE.ExtrudeGeometry(lidShape, {
        depth: 0.036,
        bevelEnabled: true,
        bevelThickness: 0.012,
        bevelSize: 0.012,
        bevelSegments: 2,
      })
    );
    const laptopLid = new THREE.Mesh(lidGeo, laptopChassisMat);
    laptopLid.castShadow = !isSoftwareGl;
    lidPivot.add(laptopLid);

    // Crisp White Open-Loop "ci" Emblem centered on back of Laptop Lid
    const lidEmblem = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(0.28, 0.28)),
      emblemMat
    );
    lidEmblem.position.set(0, 0.27, 0.052);
    lidPivot.add(lidEmblem);

    // Left-Viewer Plump Wrapping Arm (cradling left edge of laptop)
    const armCurveL = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.78, -0.08, 0.1),
      new THREE.Vector3(-0.92, -0.28, 0.34),
      new THREE.Vector3(-0.62, -0.38, 0.62),
      new THREE.Vector3(-0.42, -0.36, 0.7),
    ]);
    const armLeft = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(armCurveL, 24, 0.21, 16, false)),
      blueBodyMat
    );
    armLeft.castShadow = !isSoftwareGl;
    bodyRig.add(armLeft);

    const leftHandCap = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.21, 20, 16)),
      blueBodyMat
    );
    leftHandCap.position.set(-0.41, -0.36, 0.71);
    bodyRig.add(leftHandCap);

    // Right-Viewer Small Hand supporting right side of Laptop
    const armRight = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.18, 20, 16)),
      blueBodyMat
    );
    armRight.scale.set(1.15, 0.92, 1.05);
    armRight.position.set(0.84, -0.3, 0.66);
    armRight.castShadow = !isSoftwareGl;
    bodyRig.add(armRight);

    // Pre-compile shaders on real GPU so first frame is instant
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Smooth pointer tracking
    const onPointerMove = (e: PointerEvent) => {
      pointerRef.current.x = e.clientX;
      pointerRef.current.y = e.clientY;
      pointerRef.current.active = true;
    };
    const onPointerLeave = () => {
      pointerRef.current.active = false;
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("blur", onPointerLeave);

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (!entry) return;
        const w = Math.max(44, Math.round(entry.contentRect.width));
        const h = Math.max(44, Math.round(entry.contentRect.height));
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
      });
      resizeObserver.observe(container);
    }

    // Animation state (zero GC in loop)
    let disposed = false;
    let frameId = 0;
    const clock = new THREE.Clock();
    let curBodyYaw = 0;
    let curBodyPitch = 0;
    let curEyeX = 0;
    let curEyeY = 0;
    let curMouthScaleY = 1;
    let curHoverLift = 0;
    let curHoverSpin = 0;
    let nextBlinkAt = 2.6;
    let blinkProgress = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== "function") {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const dt = Math.min(0.08, clock.getDelta());
      const t = clock.elapsedTime;
      const isLaunch = variantRef.current === "launcher";
      const speaking = speakingRef.current;
      const hovered = hoveredRef.current;

      // Cursor targets computed safely using shared helper
      let targetYaw = Math.sin(t * 0.75) * 0.08;
      let targetPitch = Math.cos(t * 0.55) * 0.035;
      let targetEyeX = 0;
      let targetEyeY = 0;

      if (pointerRef.current.active && wrapper) {
        const rect = wrapper.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const targets = computeChatbotCursorTargets(
          pointerRef.current.x,
          pointerRef.current.y,
          cx,
          cy,
          window.innerWidth,
          window.innerHeight
        );
        targetYaw = targets.headYaw * (isLaunch ? 0.65 : 0.45);
        targetPitch = targets.headPitch * 0.45;
        targetEyeX = targets.eyeX * 0.34;
        targetEyeY = targets.eyeY * 0.28;
      }

      // Exponential damping
      curBodyYaw = THREE.MathUtils.damp(curBodyYaw, targetYaw, 6.5, dt);
      curBodyPitch = THREE.MathUtils.damp(curBodyPitch, targetPitch, 6.5, dt);
      curEyeX = THREE.MathUtils.damp(curEyeX, targetEyeX, 11, dt);
      curEyeY = THREE.MathUtils.damp(curEyeY, targetEyeY, 11, dt);

      // Gentle joyful hover turn flourish
      if (hoverSpinRef.current > 0.001) {
        hoverSpinRef.current = THREE.MathUtils.damp(hoverSpinRef.current, 0, 4.2, dt);
        curHoverSpin = (1 - hoverSpinRef.current) * Math.PI * 2;
      } else {
        hoverSpinRef.current = 0;
        curHoverSpin = 0;
      }

      // Periodic blinking
      if (t >= nextBlinkAt) {
        blinkProgress = 1.0;
        nextBlinkAt = t + 3.2 + Math.random() * 2.4;
      }
      let eyeScaleY = 1.15;
      if (blinkProgress > 0.01) {
        blinkProgress = Math.max(0, blinkProgress - dt * 5.2);
        const blinkCurve = Math.sin(blinkProgress * Math.PI);
        eyeScaleY = 1.15 * (1 - blinkCurve * 0.88);
      }
      leftEye.scale.y = eyeScaleY;
      rightEye.scale.y = eyeScaleY;

      // Subtle bounce & hover float
      const targetLift = hovered ? 0.12 : 0;
      curHoverLift = THREE.MathUtils.damp(curHoverLift, targetLift, 7.5, dt);
      const idleFloat = Math.sin(t * 2.2) * (isLaunch ? 0.055 : 0.032);
      const speakHop = speaking ? Math.abs(Math.sin(t * 9.5)) * 0.055 : 0;

      rootPivot.position.y = -0.95 + idleFloat + curHoverLift + speakHop;
      contactShadow.scale.setScalar(1 - (idleFloat + curHoverLift) * 0.35);

      bodyRig.rotation.y = curBodyYaw + curHoverSpin;
      bodyRig.rotation.x = curBodyPitch;

      // Eyes follow cursor across faceplate
      eyesRig.position.x = curEyeX;
      eyesRig.position.y = 0.02 + curEyeY;

      // Bunny ears playfully wiggle when hovered or speaking
      const earWave = Math.sin(t * (speaking ? 10 : hovered ? 5.2 : 2.1));
      leftEarPivot.rotation.z = 0.46 + earWave * (speaking ? 0.09 : 0.04);
      rightEarPivot.rotation.z = -0.52 - earWave * (speaking ? 0.08 : 0.035);

      // Mouth & laptop animation while speaking
      const targetMouthY = speaking ? 0.72 + Math.abs(Math.sin(t * 14)) * 0.58 : 1.0;
      curMouthScaleY = THREE.MathUtils.damp(curMouthScaleY, targetMouthY, 15, dt);
      mouthGroup.scale.y = curMouthScaleY;
      laptopRig.position.y = -0.34 + (speaking ? Math.sin(t * 12) * 0.015 : 0);

      // Camera softly centers on character
      _tmpV3.set(0, 0.14, 0);
      camera.lookAt(_tmpV3);

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    if (isSoftwareGl) {
      // Render initial frame right away, then pace software WebGL via afterDraw
      renderer.render(scene, camera);
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("blur", onPointerLeave);
      resizeObserver?.disconnect();
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((tx) => tx.dispose());
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [variant]);

  const isLauncher = variant === "launcher";

  return (
    <div
      ref={wrapperRef}
      data-testid={`receptionist-3d-${variant}`}
      className={`relative w-full h-full select-none flex items-center justify-center ${className}`}
    >
      {/* Multi-layer bright ocean-blue outer neon aura behind the unclipped 3D character */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute rounded-full transition-all duration-300 ${
          isLauncher
            ? isHovered || isSpeaking
              ? "-inset-1.5 bg-[radial-gradient(circle,rgba(0,224,255,0.78)_0%,rgba(0,145,255,0.56)_54%,transparent_76%)] blur-lg opacity-100 scale-110"
              : "inset-0 bg-[radial-gradient(circle,rgba(0,210,255,0.62)_0%,rgba(0,136,255,0.42)_54%,transparent_76%)] blur-md opacity-95"
            : "inset-0 bg-[radial-gradient(circle,rgba(0,225,255,0.56)_0%,rgba(0,140,255,0.34)_58%,transparent_78%)] blur-sm opacity-95"
        }`}
      />

      {!webglFailed ? (
        <div
          ref={mountRef}
          aria-hidden="true"
          className="relative z-10 w-full h-full overflow-visible"
        />
      ) : (
        /* Graceful fallback SVG matching the exact 3D bright ocean-blue bunny mascot if WebGL is unavailable */
        <svg
          viewBox="0 0 96 96"
          aria-hidden="true"
          className="relative z-10 w-full h-full drop-shadow-[0_0_14px_rgba(0,204,255,0.78)]"
        >
          <defs>
            <linearGradient id="inno3dFallbackBody" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#00A3FF" />
              <stop offset="100%" stopColor="#006EE6" />
            </linearGradient>
          </defs>
          <ellipse cx="40" cy="18" rx="9" ry="12" transform="rotate(-20 40 18)" fill="#0094FF" />
          <ellipse cx="58" cy="21" rx="7.5" ry="10" transform="rotate(24 58 21)" fill="#00A6FF" />
          <circle cx="48" cy="54" r="28" fill="url(#inno3dFallbackBody)" />
          <ellipse cx="48" cy="48" rx="19" ry="15" fill="#FFFFFF" />
          <ellipse cx="40" cy="46" rx="4.2" ry="5.6" fill="#081228" />
          <ellipse cx="56" cy="46" rx="4.2" ry="5.6" fill="#081228" />
          <circle cx="38.5" cy="44" r="1.7" fill="#FFFFFF" />
          <circle cx="54.5" cy="44" r="1.7" fill="#FFFFFF" />
          <circle cx="40" cy="48.5" r="2" fill="#00E1FF" />
          <circle cx="56" cy="48.5" r="2" fill="#00E1FF" />
          <path d="M42 54 Q48 61 54 54 Z" fill="#081228" />
          <rect x="44" y="61" width="32" height="19" rx="3.5" transform="rotate(-10 44 61)" fill="#16223B" />
          <circle cx="60" cy="70" r="4.5" fill="none" stroke="#FFFFFF" strokeWidth="2.2" />
        </svg>
      )}
    </div>
  );
}
