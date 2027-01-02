import { useEffect, useRef } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshSurfaceSampler } from "three/addons/math/MeshSurfaceSampler.js";
import {
  buildProceduralChairParticles,
  sampleChairParticlesFromImageData,
  stepParticleCloud,
  type ChairParticleCloudData,
  type ParticlePointerState,
} from "../../utils/chairParticlePhysics";
import { sampleSculpturalChairParticles } from "../../utils/sculpturalChairMesh";

const TARGET_PARTICLE_COUNT = 18000;
const AMBIENT_DUST_COUNT = 140;

export interface FooterChairParticleStageProps {
  /** Optional path to a GLB chair model (e.g. "/assets/models/chair.glb"). */
  modelUrl?: string;
  /** Optional chair image URL sampled into 3D sand particles when provided. */
  fallbackImageUrl?: string;
  /** Optional className for sizing inside the footer or login panel. */
  className?: string;
  /** Optional data-testid for distinguishing multiple mounted stages. */
  testId?: string;
}

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement("canvas");
    const gl = probeCanvas.getContext("webgl2") || probeCanvas.getContext("webgl");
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

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createRadialGradient(
      size * 0.5,
      size * 0.5,
      size * 0.04,
      size * 0.5,
      size * 0.5,
      size * 0.48,
    );
    grad.addColorStop(0, "rgba(14, 75, 93, 0.48)");
    grad.addColorStop(0.5, "rgba(8, 28, 42, 0.24)");
    grad.addColorStop(1, "rgba(0, 0, 0, 0.0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

async function sampleChairFromImageUrl(
  imageUrl: string,
  maxParticles: number,
): Promise<ChairParticleCloudData> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const element = new Image();
    element.crossOrigin = "anonymous";
    element.onload = () => resolve(element);
    element.onerror = () => reject(new Error(`Unable to load chair image: ${imageUrl}`));
    element.src = imageUrl;
  });

  const sampleWidth = 360;
  const aspect = img.naturalHeight > 0 ? img.naturalHeight / img.naturalWidth : 0.75;
  const sampleHeight = Math.max(120, Math.round(sampleWidth * aspect));

  const offscreen = document.createElement("canvas");
  offscreen.width = sampleWidth;
  offscreen.height = sampleHeight;
  const ctx = offscreen.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    return buildProceduralChairParticles(maxParticles);
  }

  ctx.drawImage(img, 0, 0, sampleWidth, sampleHeight);
  const imageData = ctx.getImageData(0, 0, sampleWidth, sampleHeight);
  return sampleChairParticlesFromImageData(imageData, maxParticles, 3.24);
}

async function sampleChairFromGLB(
  modelUrl: string,
  maxParticles: number,
): Promise<ChairParticleCloudData> {
  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync(modelUrl);
  const root = gltf.scene;
  root.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const maxDim = Math.max(size.x, size.y, size.z, 0.001);
  const normalizeScale = 3.22 / maxDim;

  interface MeshEntry {
    mesh: THREE.Mesh;
    weight: number;
    baseColor: THREE.Color;
  }

  const meshes: MeshEntry[] = [];
  let totalWeight = 0;

  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) || !obj.geometry) return;
    const posAttr = obj.geometry.getAttribute("position");
    if (!posAttr || posAttr.count < 3) return;
    const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
    const baseColor =
      mat && "color" in mat && mat.color instanceof THREE.Color
        ? mat.color.clone()
        : new THREE.Color(0x1f6f8b);
    const weight = Math.max(1, posAttr.count);
    meshes.push({ mesh: obj, weight, baseColor });
    totalWeight += weight;
  });

  if (meshes.length === 0 || totalWeight === 0) {
    throw new Error("GLB model contained no sampleable mesh geometry");
  }

  const homePositions = new Float32Array(maxParticles * 3);
  const positions = new Float32Array(maxParticles * 3);
  const velocities = new Float32Array(maxParticles * 3);
  const colors = new Float32Array(maxParticles * 3);
  const sizes = new Float32Array(maxParticles);
  const phases = new Float32Array(maxParticles);
  const energies = new Float32Array(maxParticles);

  const tempPos = new THREE.Vector3();
  const tempNormal = new THREE.Vector3();
  const tempColor = new THREE.Color();

  let writeIndex = 0;
  for (let m = 0; m < meshes.length && writeIndex < maxParticles; m += 1) {
    const entry = meshes[m];
    const quota =
      m === meshes.length - 1
        ? maxParticles - writeIndex
        : Math.max(1, Math.round((entry.weight / totalWeight) * maxParticles));
    const sampler = new MeshSurfaceSampler(entry.mesh).build();
    const hasVertexColor = Boolean(entry.mesh.geometry.getAttribute("color"));

    for (let s = 0; s < quota && writeIndex < maxParticles; s += 1) {
      sampler.sample(tempPos, tempNormal, hasVertexColor ? tempColor : undefined);
      tempPos.applyMatrix4(entry.mesh.matrixWorld);
      tempPos.sub(center).multiplyScalar(normalizeScale);

      const i3 = writeIndex * 3;
      homePositions[i3] = tempPos.x;
      homePositions[i3 + 1] = tempPos.y;
      homePositions[i3 + 2] = tempPos.z;
      positions[i3] = tempPos.x;
      positions[i3 + 1] = tempPos.y;
      positions[i3 + 2] = tempPos.z;

      // Map luminance into the cohesive system ocean-blue / cyan spectrum
      const c = hasVertexColor ? tempColor : entry.baseColor;
      const lum = 0.299 * c.r + 0.587 * c.g + 0.114 * c.b;
      colors[i3] = Math.min(1, 0.1 + lum * 0.42);
      colors[i3 + 1] = Math.min(1, 0.38 + lum * 0.48);
      colors[i3 + 2] = Math.min(1, 0.62 + lum * 0.36);

      sizes[writeIndex] = 0.9 + ((writeIndex * 73) % 100) * 0.006;
      phases[writeIndex] = ((writeIndex * 37) % 628) * 0.01;
      energies[writeIndex] = 0;
      writeIndex += 1;
    }

    entry.mesh.geometry.dispose();
  }

  return {
    count: writeIndex,
    homePositions: homePositions.subarray(0, writeIndex * 3),
    positions: positions.subarray(0, writeIndex * 3),
    velocities: velocities.subarray(0, writeIndex * 3),
    colors: colors.subarray(0, writeIndex * 3),
    sizes: sizes.subarray(0, writeIndex),
    phases: phases.subarray(0, writeIndex),
    energies: energies.subarray(0, writeIndex),
  };
}

const CHAIR_VERTEX_SHADER = /* glsl */ `
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aEnergy;
  attribute float aPhase;

  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uBaseSize;

  varying vec3 vColor;
  varying float vEnergy;
  varying float vPhase;
  varying float vLightShift;

  void main() {
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    // Gentle overhead studio light sweep so idle architectural blue grains feel subtly alive
    float lightWave = sin(uTime * 0.72 + position.x * 0.95 - position.y * 0.55) * 0.5 + 0.5;
    vLightShift = lightWave;
    vColor = aColor;
    vEnergy = clamp(aEnergy, 0.0, 1.0);
    vPhase = aPhase;

    float depthScale = 6.2 / max(1.8, -mvPosition.z);
    float energyLift = 1.0 + vEnergy * 0.24;
    float computedSize = uBaseSize * uPixelRatio * aSize * depthScale * energyLift;
    gl_PointSize = clamp(computedSize, 1.35, 5.4);
  }
`;

const CHAIR_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;

  varying vec3 vColor;
  varying float vEnergy;
  varying float vPhase;
  varying float vLightShift;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float dist = length(uv);
    if (dist > 0.5) discard;

    // Crisp fine sand grain disc with soft micro-antialiased edge
    float alpha = smoothstep(0.5, 0.16, dist);

    // Subtle studio rim lighting while assembled (preserves deep slate-blue, cerulean & ice-blue tones)
    vec3 assembledColor = vColor * (0.94 + vLightShift * 0.18);

    // Cohesive system blue, electric cerulean & icy cyan sand ribbons when disturbed by cursor
    float sparkle = 0.5 + 0.5 * sin(vPhase * 9.0 + uTime * 7.5);
    float isBrightGrain = smoothstep(0.45, 0.88, fract(vPhase * 3.71));
    vec3 blueDust = mix(vec3(0.11, 0.45, 0.68), vec3(0.24, 0.76, 0.96), isBrightGrain);
    vec3 iceSpark = vec3(0.74, 0.94, 1.0);
    vec3 dispersedColor = mix(blueDust, iceSpark, sparkle * isBrightGrain * 0.68);

    vec3 finalColor = mix(assembledColor, dispersedColor, clamp(vEnergy * 0.72, 0.0, 0.78));

    // Delicate luminous ice-blue pinpoint highlight on fast-moving grains
    float coreHighlight = smoothstep(0.24, 0.0, dist) * vEnergy * isBrightGrain * 0.42;
    finalColor += vec3(0.68, 0.93, 1.0) * coreHighlight;

    float finalAlpha = alpha * mix(0.96, 0.84, vEnergy * 0.45);
    gl_FragColor = vec4(finalColor, finalAlpha);
  }
`;

const DUST_VERTEX_SHADER = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;

  uniform float uTime;
  uniform float uPixelRatio;

  varying float vAlpha;

  void main() {
    vec3 pos = position;
    pos.x += sin(uTime * 0.28 + aPhase) * 0.16;
    pos.y += cos(uTime * 0.22 + aPhase * 1.3) * 0.12;
    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    gl_PointSize = clamp(aSize * uPixelRatio * (4.4 / max(2.0, -mvPosition.z)), 1.0, 4.6);
    vAlpha = 0.14 + 0.14 * (0.5 + 0.5 * sin(uTime * 0.9 + aPhase * 3.0));
  }
`;

const DUST_FRAGMENT_SHADER = /* glsl */ `
  varying float vAlpha;

  void main() {
    float dist = length(gl_PointCoord - vec2(0.5));
    if (dist > 0.5) discard;
    float disc = smoothstep(0.5, 0.08, dist);
    gl_FragColor = vec4(0.32, 0.78, 0.96, disc * vAlpha);
  }
`;

export default function FooterChairParticleStage({
  modelUrl,
  fallbackImageUrl,
  className = "w-full h-[360px] sm:h-[400px] lg:h-[430px]",
  testId = "footer-chair-particle-stage",
}: FooterChairParticleStageProps) {
  const sectionRef = useRef<HTMLDivElement | null>(null);
  const canvasMountRef = useRef<HTMLDivElement | null>(null);

  const pointerRef = useRef<ParticlePointerState>({
    active: false,
    x: 0,
    y: 0,
    z: 0.08,
    vx: 0,
    vy: 0,
    radius: 1.28,
    strength: 38,
  });

  useEffect(() => {
    const sectionEl = sectionRef.current;
    const mountEl = canvasMountRef.current;
    if (!sectionEl || !mountEl) return;

    let disposed = false;
    let frameId = 0;
    let isVisible = true;
    let contextLost = false;
    let elapsed = 0;
    let lastTimestamp = performance.now();

    const isSoftwareGl = detectSoftwareWebGL();
    const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reducedMotion = reducedMotionQuery.matches;
    const onMotionChange = (e: MediaQueryListEvent) => {
      reducedMotion = e.matches;
    };
    reducedMotionQuery.addEventListener("change", onMotionChange);

    const scene = new THREE.Scene();

    const initialWidth = Math.max(260, mountEl.clientWidth || 460);
    const initialHeight = Math.max(300, mountEl.clientHeight || 400);

    const camera = new THREE.PerspectiveCamera(36, initialWidth / initialHeight, 0.1, 40);
    const applyCameraFraming = (width: number, height: number) => {
      const aspect = width / Math.max(1, height);
      camera.aspect = aspect;
      // Fit the entire 3D chair generously inside both wide and square/tall right-side footer panels
      const zDistance = aspect < 0.95 ? 7.6 : aspect < 1.25 ? 6.65 : 6.15;
      camera.position.set(0, 0.04, zDistance);
      camera.lookAt(0, -0.04, 0);
      camera.updateProjectionMatrix();
      pointerRef.current.radius = width < 440 ? 1.12 : 1.28;
    };
    applyCameraFraming(initialWidth, initialHeight);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: "high-performance",
    });
    const pixelRatio = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(initialWidth, initialHeight, false);
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.display = "block";
    mountEl.appendChild(renderer.domElement);

    // Subtle deep-ocean contact glow beneath the chair legs
    const shadowTexture = createContactShadowTexture();
    const shadowGeo = new THREE.PlaneGeometry(3.3, 1.3);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTexture,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    });
    const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.set(0, -1.66, 0.02);
    scene.add(shadowMesh);

    // Subtle system-blue ambient dust motes around the sculpture
    const dustGeo = new THREE.BufferGeometry();
    const dustPositions = new Float32Array(AMBIENT_DUST_COUNT * 3);
    const dustSizes = new Float32Array(AMBIENT_DUST_COUNT);
    const dustPhases = new Float32Array(AMBIENT_DUST_COUNT);
    for (let i = 0; i < AMBIENT_DUST_COUNT; i += 1) {
      const a = Math.sin(i * 19.31 + 1.1) * 43758.5453;
      const b = Math.sin(i * 37.17 + 2.7) * 43758.5453;
      const c = Math.sin(i * 53.89 + 4.3) * 43758.5453;
      const u = a - Math.floor(a);
      const v = b - Math.floor(b);
      const w = c - Math.floor(c);
      dustPositions[i * 3] = (u - 0.5) * 5.2;
      dustPositions[i * 3 + 1] = (v - 0.5) * 4.2;
      dustPositions[i * 3 + 2] = (w - 0.5) * 2.8 - 0.4;
      dustSizes[i] = 1.1 + u * 1.8;
      dustPhases[i] = v * Math.PI * 2;
    }
    dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPositions, 3));
    dustGeo.setAttribute("aSize", new THREE.BufferAttribute(dustSizes, 1));
    dustGeo.setAttribute("aPhase", new THREE.BufferAttribute(dustPhases, 1));
    const dustMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: pixelRatio },
      },
      vertexShader: DUST_VERTEX_SHADER,
      fragmentShader: DUST_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const dustPoints = new THREE.Points(dustGeo, dustMat);
    dustPoints.frustumCulled = false;
    scene.add(dustPoints);

    let cloud: ChairParticleCloudData | null = null;
    let chairGeo: THREE.BufferGeometry | null = null;
    let chairMat: THREE.ShaderMaterial | null = null;
    let chairPoints: THREE.Points | null = null;
    let positionAttr: THREE.BufferAttribute | null = null;
    let energyAttr: THREE.BufferAttribute | null = null;

    const mountChairCloud = (
      nextCloud: ChairParticleCloudData,
      sourceLabel: "glb-sampler" | "image-sampler" | "procedural",
    ) => {
      if (disposed) return;

      if (chairPoints) {
        scene.remove(chairPoints);
        chairGeo?.dispose();
        chairMat?.dispose();
      }

      cloud = nextCloud;
      chairGeo = new THREE.BufferGeometry();
      positionAttr = new THREE.BufferAttribute(nextCloud.positions, 3);
      positionAttr.setUsage(THREE.DynamicDrawUsage);
      energyAttr = new THREE.BufferAttribute(nextCloud.energies, 1);
      energyAttr.setUsage(THREE.DynamicDrawUsage);

      chairGeo.setAttribute("position", positionAttr);
      chairGeo.setAttribute("aColor", new THREE.BufferAttribute(nextCloud.colors, 3));
      chairGeo.setAttribute("aSize", new THREE.BufferAttribute(nextCloud.sizes, 1));
      chairGeo.setAttribute("aPhase", new THREE.BufferAttribute(nextCloud.phases, 1));
      chairGeo.setAttribute("aEnergy", energyAttr);

      const baseSize = initialWidth < 440 ? 2.05 : 2.45;
      chairMat = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uPixelRatio: { value: pixelRatio },
          uBaseSize: { value: baseSize },
        },
        vertexShader: CHAIR_VERTEX_SHADER,
        fragmentShader: CHAIR_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
      });

      chairPoints = new THREE.Points(chairGeo, chairMat);
      chairPoints.frustumCulled = false;
      scene.add(chairPoints);

      sectionEl.setAttribute("data-particle-count", String(nextCloud.count));
      sectionEl.setAttribute("data-dispersed-particles", "0");
      sectionEl.setAttribute("data-stage-mode", "idle");
      sectionEl.setAttribute("data-asset-source", sourceLabel);

      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }
      renderer.render(scene, camera);
    };

    const loadChairParticles = async () => {
      if (modelUrl) {
        try {
          const glbCloud = await sampleChairFromGLB(modelUrl, TARGET_PARTICLE_COUNT);
          mountChairCloud(glbCloud, "glb-sampler");
          return;
        } catch {
          // Fall through cleanly if optional GLB is unavailable
        }
      }

      if (fallbackImageUrl) {
        try {
          const imgCloud = await sampleChairFromImageUrl(fallbackImageUrl, TARGET_PARTICLE_COUNT);
          mountChairCloud(imgCloud, "image-sampler");
          return;
        } catch {
          // Fall through cleanly to our sculpted 3D mesh sampler
        }
      }

      mountChairCloud(sampleSculpturalChairParticles(TARGET_PARTICLE_COUNT, 3.22), "procedural");
    };
    void loadChairParticles();

    // Zero-allocation ray-plane projection helpers for cursor/touch interaction
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    const interactionPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -0.08);
    const hitPoint = new THREE.Vector3();
    let lastPointerTime = 0;

    const projectClientPoint = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return false;

      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);

      if (!raycaster.ray.intersectPlane(interactionPlane, hitPoint)) return false;

      const now = performance.now();
      const dt = Math.max(0.012, (now - lastPointerTime) / 1000);
      if (pointerRef.current.active && dt < 0.25) {
        pointerRef.current.vx = (hitPoint.x - pointerRef.current.x) / dt;
        pointerRef.current.vy = (hitPoint.y - pointerRef.current.y) / dt;
      } else {
        pointerRef.current.vx = 0;
        pointerRef.current.vy = 0;
      }
      lastPointerTime = now;

      pointerRef.current.x = hitPoint.x;
      pointerRef.current.y = hitPoint.y;
      pointerRef.current.z = 0.08;
      pointerRef.current.active = true;
      return true;
    };

    const deactivatePointer = () => {
      pointerRef.current.active = false;
      pointerRef.current.vx = 0;
      pointerRef.current.vy = 0;
      pointerRef.current.strength = 38;
    };

    const onWindowPointerMove = (e: PointerEvent) => {
      if (e.pointerType === "touch" && e.buttons === 0) return;
      const rect = renderer.domElement.getBoundingClientRect();
      const inside =
        rect.width > 0 &&
        rect.height > 0 &&
        e.clientX >= rect.left &&
        e.clientX <= rect.right &&
        e.clientY >= rect.top &&
        e.clientY <= rect.bottom;
      if (!inside) {
        if (pointerRef.current.active) deactivatePointer();
        return;
      }
      projectClientPoint(e.clientX, e.clientY);
    };

    const onPointerDown = (e: PointerEvent) => {
      if (projectClientPoint(e.clientX, e.clientY)) {
        pointerRef.current.strength = 52;
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      pointerRef.current.strength = 38;
      if (e.pointerType === "touch") {
        deactivatePointer();
      }
    };

    const domEl = renderer.domElement;
    window.addEventListener("pointermove", onWindowPointerMove, { passive: true });
    window.addEventListener("blur", deactivatePointer);
    document.addEventListener("pointerleave", deactivatePointer);
    domEl.addEventListener("pointerdown", onPointerDown, { passive: true });
    domEl.addEventListener("pointerup", onPointerUp, { passive: true });
    domEl.addEventListener("pointercancel", deactivatePointer, { passive: true });
    domEl.addEventListener("pointerleave", deactivatePointer, { passive: true });

    const onContextLost = (event: Event) => {
      event.preventDefault();
      contextLost = true;
    };
    const onContextRestored = () => {
      contextLost = false;
      scheduleNextFrame();
    };
    domEl.addEventListener("webglcontextlost", onContextLost);
    domEl.addEventListener("webglcontextrestored", onContextRestored);

    const resizeObserver = new ResizeObserver(() => {
      if (disposed) return;
      const w = Math.max(260, mountEl.clientWidth || 460);
      const h = Math.max(300, mountEl.clientHeight || 400);
      applyCameraFraming(w, h);
      renderer.setSize(w, h, false);
      if (chairMat) {
        chairMat.uniforms.uBaseSize.value = w < 440 ? 2.05 : 2.45;
      }
      renderer.render(scene, camera);
    });
    resizeObserver.observe(mountEl);

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        const nextVisible = Boolean(entry?.isIntersecting);
        if (nextVisible && !isVisible) {
          isVisible = true;
          lastTimestamp = performance.now();
          renderer.render(scene, camera);
          scheduleNextFrame();
        } else if (!nextVisible) {
          isVisible = false;
          deactivatePointer();
        }
      },
      { threshold: 0.05 },
    );
    intersectionObserver.observe(sectionEl);

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (gl && typeof gl.fenceSync === "function") {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    };

    const scheduleNextFrame = () => {
      if (disposed || !isVisible || contextLost) return;
      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = window.requestAnimationFrame(tick);
      }
    };

    let lastDomSync = 0;

    const tick = () => {
      if (disposed || !isVisible || contextLost) return;

      const now = performance.now();
      const rawDt = Math.min(0.16, Math.max(0.001, (now - lastTimestamp) / 1000));
      lastTimestamp = now;

      elapsed += rawDt;

      pointerRef.current.vx *= Math.exp(-9 * rawDt);
      pointerRef.current.vy *= Math.exp(-9 * rawDt);

      if (cloud && positionAttr && energyAttr && chairMat) {
        const metrics = stepParticleCloud(cloud, pointerRef.current, rawDt, {
          time: elapsed,
          reducedMotion,
        });

        positionAttr.needsUpdate = true;
        energyAttr.needsUpdate = true;
        chairMat.uniforms.uTime.value = elapsed;

        const shadowTargetOpacity = Math.max(
          0.14,
          0.62 - Math.min(0.46, metrics.avgDisplacement * 0.42),
        );
        shadowMat.opacity += (shadowTargetOpacity - shadowMat.opacity) * Math.min(1, rawDt * 6);

        if (now - lastDomSync > 90) {
          lastDomSync = now;
          const mode =
            pointerRef.current.active || metrics.dispersedCount > 24 ? "dispersing" : "idle";
          sectionEl.setAttribute("data-stage-mode", mode);
          sectionEl.setAttribute("data-dispersed-particles", String(metrics.dispersedCount));
        }
      }

      dustMat.uniforms.uTime.value = elapsed;

      renderer.render(scene, camera);
      scheduleNextFrame();
    };

    renderer.render(scene, camera);
    scheduleNextFrame();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      reducedMotionQuery.removeEventListener("change", onMotionChange);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      window.removeEventListener("pointermove", onWindowPointerMove);
      window.removeEventListener("blur", deactivatePointer);
      document.removeEventListener("pointerleave", deactivatePointer);
      domEl.removeEventListener("pointerdown", onPointerDown);
      domEl.removeEventListener("pointerup", onPointerUp);
      domEl.removeEventListener("pointercancel", deactivatePointer);
      domEl.removeEventListener("pointerleave", deactivatePointer);
      domEl.removeEventListener("webglcontextlost", onContextLost);
      domEl.removeEventListener("webglcontextrestored", onContextRestored);

      chairGeo?.dispose();
      chairMat?.dispose();
      dustGeo.dispose();
      dustMat.dispose();
      shadowGeo.dispose();
      shadowMat.dispose();
      shadowTexture.dispose();
      renderer.dispose();

      if (domEl.parentNode === mountEl) {
        mountEl.removeChild(domEl);
      }
    };
  }, [modelUrl, fallbackImageUrl]);

  return (
    <div
      ref={sectionRef}
      data-testid={testId}
      data-stage-mode="idle"
      data-particle-count="0"
      data-dispersed-particles="0"
      aria-label="Interactive 3D blue chair particle sculpture"
      className={`relative overflow-hidden select-none ${className}`}
      style={{
        background:
          "radial-gradient(ellipse 68% 64% at 50% 48%, rgba(14, 75, 93, 0.34) 0%, rgba(10, 32, 48, 0.16) 46%, rgba(7, 10, 14, 0) 78%)",
      }}
    >
      {/* Dedicated isolated WebGL canvas mount — pan-y preserves smooth vertical page scrolling */}
      <div
        ref={canvasMountRef}
        className="absolute inset-0 z-10 cursor-crosshair"
        style={{ touchAction: "pan-y" }}
      />
    </div>
  );
}
