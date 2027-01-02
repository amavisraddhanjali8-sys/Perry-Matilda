import * as THREE from "three";
import { MeshSurfaceSampler } from "three/addons/math/MeshSurfaceSampler.js";
import type { ChairParticleCloudData } from "./chairParticlePhysics";

type MaterialKind = "leather" | "walnut" | "espresso" | "brass";

interface SampleableChairPart {
  mesh: THREE.Mesh;
  materialKind: MaterialKind;
  areaWeight: number;
}

function hash01(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Builds a pillowed, rounded cushion geometry with natural bolster crown and soft beveled edges.
 */
function createCushionGeometry(
  width: number,
  height: number,
  depth: number,
  crown: number,
  segX = 24,
  segY = 18,
  segZ = 10,
): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(width, height, depth, segX, segY, segZ);
  const pos = geo.attributes.position;
  const hw = width * 0.5;
  const hh = height * 0.5;
  const hd = depth * 0.5;

  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);

    const nx = x / hw;
    const ny = y / hh;
    const nz = z / hd;

    // Superellipsoid pillow rounding for plush upholstered edges
    const r2 = nx * nx + ny * ny;
    const edgePinch = Math.max(0.28, 1 - 0.22 * Math.pow(Math.min(1.4, r2), 1.6));
    const bolsterProfile = Math.cos(Math.min(1, Math.abs(nx)) * Math.PI * 0.5);
    const vertProfile = Math.cos(Math.min(1, Math.abs(ny)) * Math.PI * 0.5);

    const roundedZ = z * edgePinch + Math.sign(z || 1) * crown * bolsterProfile * vertProfile;
    const taperedX = x * (1 - 0.05 * ny * ny - 0.06 * nz * nz);
    const taperedY = y * (1 - 0.04 * nx * nx - 0.06 * nz * nz);

    pos.setXYZ(i, taperedX, taperedY, roundedZ);
  }

  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a curved bent-walnut outer shell hugging the backrest & curving under the seat pan.
 */
function createWalnutShellGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  // Side profile of the bent-plywood lounge shell (in local Y-Z plane, extruded along X then sculpted)
  shape.moveTo(-0.56, -0.34);
  shape.bezierCurveTo(-0.18, -0.44, 0.34, -0.4, 0.58, -0.18);
  shape.bezierCurveTo(0.42, 0.28, 0.24, 0.8, 0.11, 1.24);
  shape.lineTo(0.2, 1.26);
  shape.bezierCurveTo(0.35, 0.8, 0.54, 0.26, 0.69, -0.22);
  shape.bezierCurveTo(0.4, -0.5, -0.2, -0.54, -0.62, -0.41);
  shape.closePath();

  const extrudeGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 1.54,
    bevelEnabled: true,
    bevelThickness: 0.035,
    bevelSize: 0.03,
    bevelSegments: 4,
    curveSegments: 24,
  });

  // Center extrusion on X and rotate so the profile runs along Z (front-to-back) and Y (up)
  extrudeGeo.translate(0, 0, -0.77);
  extrudeGeo.rotateY(Math.PI / 2);

  // Add subtle ergonomic wrap-around curvature along the left/right wing edges
  const pos = extrudeGeo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const sideT = Math.abs(x) / 0.8;
    const wingWrap = sideT * sideT * 0.14;
    const heightTaper = 1 - Math.max(0, y) * 0.065;
    pos.setXYZ(i, x * heightTaper, y, z + wingWrap);
  }

  extrudeGeo.computeVertexNormals();
  return extrudeGeo;
}

/**
 * Builds one sweeping sculpted cantilevered walnut/espresso armrest + side wishbone rail.
 */
function createArmrestTubeGeometry(side: -1 | 1): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(side * 0.72, 1.18, -0.34),
    new THREE.Vector3(side * 0.79, 0.62, -0.18),
    new THREE.Vector3(side * 0.84, 0.24, 0.06),
    new THREE.Vector3(side * 0.86, 0.21, 0.44),
    new THREE.Vector3(side * 0.85, 0.22, 0.72),
  ]);
  const geo = new THREE.TubeGeometry(curve, 36, 0.062, 12, false);
  // Flatten armrest slightly into an architectural paddle profile
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    if (z > 0.1) {
      const flat = Math.min(1, (z - 0.1) / 0.5);
      pos.setY(i, 0.215 + (y - 0.215) * (1 - 0.45 * flat));
      pos.setX(i, side * 0.85 + (x - side * 0.85) * (1 + 0.32 * flat));
    }
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a straight tapered structural timber strut between two 3D points.
 */
function createStrutMesh(
  start: THREE.Vector3,
  end: THREE.Vector3,
  radiusStart: number,
  radiusEnd: number,
): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(end, start);
  const length = dir.length();
  const geo = new THREE.CylinderGeometry(radiusEnd, radiusStart, length, 14, 6);
  const mesh = new THREE.Mesh(geo);
  mesh.position.copy(start).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
  return mesh;
}

/**
 * Constructs a composite 12+ part sculptural mid-century lounge chair matching the
 * dark matte charcoal leather cushions, warm curved walnut outer shell, cantilevered
 * dark espresso wood A-frame legs, and 4 gleaming brushed brass leg tips.
 */
export function buildSculpturalLoungeChairParts(): {
  root: THREE.Group;
  parts: SampleableChairPart[];
  dispose: () => void;
} {
  const root = new THREE.Group();
  const parts: SampleableChairPart[] = [];
  const geometries: THREE.BufferGeometry[] = [];

  const register = (mesh: THREE.Mesh, materialKind: MaterialKind, areaWeight: number) => {
    geometries.push(mesh.geometry);
    parts.push({ mesh, materialKind, areaWeight });
    root.add(mesh);
  };

  // 1. Upper matte charcoal leather backrest bolster cushion
  const upperBackGeo = createCushionGeometry(1.36, 0.68, 0.18, 0.085);
  const upperBack = new THREE.Mesh(upperBackGeo);
  upperBack.position.set(0, 0.96, -0.37);
  upperBack.rotation.x = -0.27;
  register(upperBack, "leather", 2.35);

  // 2. Lower matte charcoal leather lumbar cushion (distinct horizontal seam crease)
  const lowerBackGeo = createCushionGeometry(1.38, 0.64, 0.2, 0.095);
  const lowerBack = new THREE.Mesh(lowerBackGeo);
  lowerBack.position.set(0, 0.31, -0.2);
  lowerBack.rotation.x = -0.25;
  register(lowerBack, "leather", 2.25);

  // 3. Plush contoured matte charcoal leather seat cushion
  const seatGeo = createCushionGeometry(1.44, 0.24, 1.18, 0.085);
  const seat = new THREE.Mesh(seatGeo);
  seat.position.set(0, -0.2, 0.24);
  seat.rotation.x = 0.07;
  register(seat, "leather", 3.0);

  // 4. Sweeping curved warm walnut bent-plywood outer shell
  const walnutShellGeo = createWalnutShellGeometry();
  const walnutShell = new THREE.Mesh(walnutShellGeo);
  walnutShell.position.set(0, 0.02, -0.02);
  register(walnutShell, "walnut", 3.15);

  // 5 & 6. Left & right sculpted cantilevered armrests (walnut-espresso sweep)
  for (const side of [-1, 1] as const) {
    const armGeo = createArmrestTubeGeometry(side);
    const arm = new THREE.Mesh(armGeo);
    register(arm, "walnut", 0.9);
  }

  // 7–14. Sculptural dark espresso A-frame legs, side stretchers, front rail, and 4 brushed brass leg tips
  const legSpecs: Array<{
    top: THREE.Vector3;
    split: THREE.Vector3;
    foot: THREE.Vector3;
  }> = [
    // Front-left leg
    {
      top: new THREE.Vector3(-0.82, 0.2, 0.56),
      split: new THREE.Vector3(-0.87, -0.94, 0.64),
      foot: new THREE.Vector3(-0.89, -1.24, 0.66),
    },
    // Front-right leg
    {
      top: new THREE.Vector3(0.82, 0.2, 0.56),
      split: new THREE.Vector3(0.87, -0.94, 0.64),
      foot: new THREE.Vector3(0.89, -1.24, 0.66),
    },
    // Rear-left leg
    {
      top: new THREE.Vector3(-0.78, 0.16, -0.22),
      split: new THREE.Vector3(-0.85, -0.94, -0.6),
      foot: new THREE.Vector3(-0.87, -1.24, -0.68),
    },
    // Rear-right leg
    {
      top: new THREE.Vector3(0.78, 0.16, -0.22),
      split: new THREE.Vector3(0.85, -0.94, -0.6),
      foot: new THREE.Vector3(0.87, -1.24, -0.68),
    },
  ];

  for (const leg of legSpecs) {
    const woodLeg = createStrutMesh(leg.top, leg.split, 0.056, 0.04);
    register(woodLeg, "espresso", 0.62);

    const brassTip = createStrutMesh(leg.split, leg.foot, 0.041, 0.032);
    register(brassTip, "brass", 0.34);
  }

  // Front cross apron rail & side wishbone stretchers
  register(
    createStrutMesh(new THREE.Vector3(-0.84, -0.46, 0.58), new THREE.Vector3(0.84, -0.46, 0.58), 0.048, 0.048),
    "espresso",
    0.55,
  );
  for (const side of [-1, 1] as const) {
    register(
      createStrutMesh(
        new THREE.Vector3(side * 0.84, -0.48, 0.58),
        new THREE.Vector3(side * 0.83, -0.68, -0.5),
        0.046,
        0.042,
      ),
      "espresso",
      0.48,
    );
  }

  // Signature three-quarter architectural presentation angle (matches uploaded reference chair!)
  root.rotation.set(0.06, -0.52, 0);
  root.updateMatrixWorld(true);

  return {
    root,
    parts,
    dispose: () => {
      for (const geo of geometries) {
        geo.dispose();
      }
    },
  };
}

/**
 * Samples the composite 3D sculptural lounge chair mesh densely via Three.js MeshSurfaceSampler,
 * baking directional studio key-light + rim-light shading onto every sand particle's color
 * (dark matte charcoal leather, warm grain-streaked walnut wood, espresso frame, brushed brass tips).
 */
export function sampleSculpturalChairParticles(
  targetCount = 16500,
  worldHeight = 3.22,
): ChairParticleCloudData {
  const { root, parts, dispose } = buildSculpturalLoungeChairParts();

  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const normalizeScale = worldHeight / Math.max(0.001, size.y);

  const totalWeight = parts.reduce((sum, part) => sum + part.areaWeight, 0);

  const homePositions = new Float32Array(targetCount * 3);
  const positions = new Float32Array(targetCount * 3);
  const velocities = new Float32Array(targetCount * 3);
  const colors = new Float32Array(targetCount * 3);
  const sizes = new Float32Array(targetCount);
  const phases = new Float32Array(targetCount);
  const energies = new Float32Array(targetCount);

  const keyLightDir = new THREE.Vector3(0.45, 0.72, 0.52).normalize();
  const fillLightDir = new THREE.Vector3(-0.65, 0.25, 0.65).normalize();
  const rimLightDir = new THREE.Vector3(0.25, 0.55, -0.8).normalize();
  const viewDir = new THREE.Vector3(0, 0.08, 1).normalize();
  const halfVec = new THREE.Vector3().addVectors(keyLightDir, viewDir).normalize();

  const tempPos = new THREE.Vector3();
  const tempNormal = new THREE.Vector3();
  const normalMatrix = new THREE.Matrix3();

  let writeIndex = 0;

  for (let pIdx = 0; pIdx < parts.length && writeIndex < targetCount; pIdx += 1) {
    const part = parts[pIdx];
    const quota =
      pIdx === parts.length - 1
        ? targetCount - writeIndex
        : Math.max(80, Math.round((part.areaWeight / totalWeight) * targetCount));

    const sampler = new MeshSurfaceSampler(part.mesh).build();
    normalMatrix.getNormalMatrix(part.mesh.matrixWorld);

    for (let s = 0; s < quota && writeIndex < targetCount; s += 1) {
      sampler.sample(tempPos, tempNormal);
      tempPos.applyMatrix4(part.mesh.matrixWorld);
      tempNormal.applyMatrix3(normalMatrix).normalize();

      const wx = (tempPos.x - center.x) * normalizeScale;
      const wy = (tempPos.y - center.y) * normalizeScale;
      const wz = (tempPos.z - center.z) * normalizeScale;

      const keyDiff = Math.max(0, tempNormal.dot(keyLightDir));
      const fillDiff = Math.max(0, tempNormal.dot(fillLightDir));
      const rim = Math.pow(1 - Math.max(0, Math.abs(tempNormal.dot(viewDir))), 2.2);
      const spec = Math.pow(Math.max(0, tempNormal.dot(halfVec)), 18);
      const rimLight = Math.max(0, tempNormal.dot(rimLightDir));

      const grainNoise = (hash01(writeIndex * 3.71) - 0.5) * 0.06;

      let r = 0.25;
      let g = 0.26;
      let b = 0.28;
      let grainSize = 0.92;

      if (part.materialKind === "leather") {
        // Deep architectural midnight slate-blue upholstery with crisp cerulean sheen on cushion crests
        const shade = 0.38 + keyDiff * 0.44 + fillDiff * 0.16 + rim * 0.28 + spec * 0.34 + grainNoise;
        r = 0.14 * shade + spec * 0.14;
        g = 0.42 * shade + rim * 0.14 + spec * 0.18;
        b = 0.66 * shade + rim * 0.24 + spec * 0.22;
        grainSize = 0.9 + hash01(writeIndex * 5.19) * 0.52;
      } else if (part.materialKind === "walnut") {
        // Luminous system teal-blue / cerulean sculpted outer shell & cantilevered arms
        const grainStreak = Math.sin(wy * 14 + wx * 6 + wz * 8) * 0.05;
        const lit = 0.56 + keyDiff * 0.5 + fillDiff * 0.22 + rim * 0.26 + spec * 0.28 + grainStreak;
        r = 0.1 * lit + spec * 0.18;
        g = 0.66 * lit + rim * 0.14;
        b = 0.86 * lit + rim * 0.12;
        grainSize = 0.98 + hash01(writeIndex * 5.19) * 0.56;
      } else if (part.materialKind === "espresso") {
        // Deep ocean sapphire-blue architectural frame & legs
        const lit = 0.46 + keyDiff * 0.48 + fillDiff * 0.2 + rim * 0.28 + rimLight * 0.18 + grainNoise;
        r = 0.12 * lit;
        g = 0.36 * lit;
        b = 0.62 * lit;
        grainSize = 0.92 + hash01(writeIndex * 5.19) * 0.48;
      } else {
        // Bright gleaming ice-blue / sky-cyan metallic leg ferrules
        const brush = Math.sin(wy * 42) * 0.04;
        const metalSpec = Math.pow(Math.max(0, tempNormal.dot(halfVec)), 10);
        const lit = 0.72 + keyDiff * 0.42 + fillDiff * 0.22 + metalSpec * 0.5 + rim * 0.26 + brush;
        r = 0.52 * lit + metalSpec * 0.22;
        g = 0.84 * lit + metalSpec * 0.16;
        b = 0.98 * lit + metalSpec * 0.1;
        grainSize = 1.08 + hash01(writeIndex * 5.19) * 0.54;
      }

      const i3 = writeIndex * 3;
      homePositions[i3] = wx;
      homePositions[i3 + 1] = wy;
      homePositions[i3 + 2] = wz;
      positions[i3] = wx;
      positions[i3 + 1] = wy;
      positions[i3 + 2] = wz;

      colors[i3] = Math.min(1, Math.max(0.05, r));
      colors[i3 + 1] = Math.min(1, Math.max(0.05, g));
      colors[i3 + 2] = Math.min(1, Math.max(0.05, b));

      sizes[writeIndex] = grainSize;
      phases[writeIndex] = hash01(writeIndex * 11.17) * Math.PI * 2;
      energies[writeIndex] = 0;
      writeIndex += 1;
    }
  }

  dispose();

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
