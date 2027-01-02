export interface ChairParticleCloudData {
  count: number;
  homePositions: Float32Array;
  positions: Float32Array;
  velocities: Float32Array;
  colors: Float32Array;
  sizes: Float32Array;
  phases: Float32Array;
  energies: Float32Array;
}

export interface ParticlePointerState {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  radius: number;
  strength: number;
}

export interface ParticleStepOptions {
  time: number;
  reducedMotion?: boolean;
  vortexStrength?: number;
  vortexAngle?: number;
  returnStiffness?: number;
  returnCurl?: number;
  damping?: number;
  dispersedThreshold?: number;
}

export interface ParticleStepMetrics {
  dispersedCount: number;
  avgDisplacement: number;
  maxDisplacement: number;
}

const MAX_FRAME_DT = 0.16;
const MAX_SUBSTEP_DT = 0.024;

function hash01(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Classifies whether a pixel from the studio lounge chair photograph belongs
 * to the chair (dark matte leather, warm walnut wood shell, espresso wood frame,
 * or brushed brass leg tips) versus the neutral gray concrete studio backdrop
 * and floor contact shadow.
 */
export function isChairForegroundPixel(
  r: number,
  g: number,
  b: number,
  nx: number,
  ny: number,
): boolean {
  if (nx < 0.2 || nx > 0.8 || ny < 0.18 || ny > 0.93) {
    return false;
  }

  const luma = 0.299 * r + 0.587 * g + 0.114 * b;
  const warmSpread = r - b;
  const goldSpread = g - b;

  // Brushed brass leg tips near bottom legs: distinctly warm metallic gold.
  if (ny >= 0.68) {
    const isBrassTip = warmSpread >= 20 && goldSpread >= 9 && r >= 82 && luma <= 205;
    if (isBrassTip) return true;
    return luma < 80;
  }

  // Warm curved walnut shell & armrest undersides (clearly warmer chroma than neutral concrete).
  if (warmSpread >= 15 && r >= g - 2 && luma < 178) {
    return true;
  }

  // Upper backrest interior specular leather highlight (bounded strictly inside backrest silhouette).
  if (nx >= 0.45 && nx <= 0.74 && ny >= 0.21 && ny <= 0.61) {
    if (luma < 138) return true;
  }

  // Front seat cushion top specular leather highlight (bounded strictly inside seat pan).
  if (nx >= 0.27 && nx <= 0.58 && ny >= 0.52 && ny <= 0.66) {
    if (luma < 132) return true;
  }

  // General dark matte leather cushions & espresso timber frame (leaving concrete cutouts clean).
  if (ny >= 0.56) {
    return luma < 104;
  }
  return luma < 114;
}

/**
 * Estimates a sculpted 3D depth coordinate (Z) for a sampled pixel of the lounge chair
 * so the particle cloud forms a genuine 3D sculptural volume instead of a flat card.
 */
export function estimateChairDepthZ(
  nx: number,
  ny: number,
  r: number,
  _g: number,
  b: number,
  seed: number,
): number {
  const jitter = (hash01(seed) - 0.5) * 0.045;
  const warmSpread = r - b;

  if (ny < 0.52 && nx > 0.38) {
    const heightT = Math.max(0, Math.min(1, (0.52 - ny) / 0.33));
    const bolsterCurve = Math.cos(((nx - 0.58) / 0.18) * Math.PI * 0.5) * 0.14;
    const shellWrap = warmSpread >= 15 ? -0.05 : 0.04;
    return -0.14 - heightT * 0.52 + bolsterCurve + shellWrap + jitter;
  }

  if (ny >= 0.4 && ny <= 0.56 && (nx <= 0.42 || nx >= 0.56)) {
    return 0.26 + (nx < 0.42 ? 0.12 : 0.18) + jitter;
  }

  if (ny >= 0.5 && ny <= 0.7 && nx >= 0.25 && nx <= 0.64) {
    const frontT = Math.max(0, Math.min(1, (0.64 - nx) / 0.36));
    const crown = Math.sin(((ny - 0.5) / 0.2) * Math.PI) * 0.1;
    return 0.14 + frontT * 0.32 + crown + jitter;
  }

  if (ny > 0.68) {
    if (nx < 0.34) return 0.34 + jitter;
    if (nx > 0.51 && nx < 0.63) return 0.44 + jitter;
    if (nx >= 0.41 && nx <= 0.51) return -0.34 + jitter;
    return -0.38 + jitter;
  }

  return 0.04 + jitter;
}

/**
 * Samples pixel positions & true material colors (dark matte leather, warm walnut,
 * brushed brass) from ImageData into a centered 3D particle cloud.
 */
export function sampleChairParticlesFromImageData(
  imageData: { width: number; height: number; data: Uint8ClampedArray },
  maxParticles: number,
  worldHeight = 3.25,
): ChairParticleCloudData {
  const { width, height, data } = imageData;
  const mask = new Uint8Array(width * height);

  for (let y = 0; y < height; y += 1) {
    const ny = y / height;
    for (let x = 0; x < width; x += 1) {
      const idx = (y * width + x) * 4;
      const a = data[idx + 3];
      if (a < 128) continue;
      if (isChairForegroundPixel(data[idx], data[idx + 1], data[idx + 2], x / width, ny)) {
        mask[y * width + x] = 1;
      }
    }
  }

  const candidateIndices: number[] = [];
  let minX = width;
  let maxX = 0;
  let minY = height;
  let maxY = 0;

  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      const p = y * width + x;
      if (!mask[p]) continue;
      const neighbors =
        mask[p - 1] + mask[p + 1] + mask[p - width] + mask[p + width];
      if (neighbors < 2) continue;
      candidateIndices.push(p);
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }

  if (candidateIndices.length === 0) {
    return buildProceduralChairParticles(Math.min(maxParticles, 8000), worldHeight);
  }

  const targetCount = Math.min(maxParticles, candidateIndices.length);
  const stride = candidateIndices.length / targetCount;

  const spanY = Math.max(1, maxY - minY);
  const centerX = (minX + maxX) * 0.5;
  const centerY = (minY + maxY) * 0.5;
  const pixelScale = worldHeight / spanY;

  const homePositions = new Float32Array(targetCount * 3);
  const positions = new Float32Array(targetCount * 3);
  const velocities = new Float32Array(targetCount * 3);
  const colors = new Float32Array(targetCount * 3);
  const sizes = new Float32Array(targetCount);
  const phases = new Float32Array(targetCount);
  const energies = new Float32Array(targetCount);

  for (let i = 0; i < targetCount; i += 1) {
    const jitteredIdx = Math.min(
      candidateIndices.length - 1,
      Math.floor((i + hash01(i * 1.37 + 0.5) * 0.85) * stride),
    );
    const p = candidateIndices[jitteredIdx];
    const px = p % width;
    const py = Math.floor(p / width);
    const rgbaIdx = p * 4;

    const r = data[rgbaIdx];
    const g = data[rgbaIdx + 1];
    const b = data[rgbaIdx + 2];

    const nx = px / width;
    const ny = py / height;

    const microX = (hash01(i * 3.11) - 0.5) * pixelScale * 1.15;
    const microY = (hash01(i * 5.73) - 0.5) * pixelScale * 1.15;

    const wx = (px - centerX) * pixelScale + microX;
    const wy = (centerY - py) * pixelScale + microY;
    const wz = estimateChairDepthZ(nx, ny, r, g, b, i * 2.19);

    const i3 = i * 3;
    homePositions[i3] = wx;
    homePositions[i3 + 1] = wy;
    homePositions[i3 + 2] = wz;

    positions[i3] = wx;
    positions[i3 + 1] = wy;
    positions[i3 + 2] = wz;

    // Preserve authentic matte charcoal leather, warm walnut wood & brushed brass with subtle clarity lift
    const luma = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    const warmSpread = (r - b) / 255;
    const lift = luma < 0.28 ? 0.11 + (0.28 - luma) * 0.42 : 0.04;
    const warmBoost = warmSpread > 0.06 ? 1.15 : 1.0;

    colors[i3] = Math.min(1, (r / 255) * warmBoost + lift * 1.02);
    colors[i3 + 1] = Math.min(1, (g / 255) * warmBoost + lift * 1.0);
    colors[i3 + 2] = Math.min(1, (b / 255) + lift * 0.96);

    const isBrassOrHighlight = warmSpread > 0.1 || luma > 0.46;
    sizes[i] = (isBrassOrHighlight ? 1.04 : 0.86) + hash01(i * 7.41) * 0.58;
    phases[i] = hash01(i * 11.17) * Math.PI * 2;
    energies[i] = 0;
  }

  return {
    count: targetCount,
    homePositions,
    positions,
    velocities,
    colors,
    sizes,
    phases,
    energies,
  };
}

/**
 * Fallback procedural 3D sculptural lounge chair particle cloud matching the same
 * dark matte leather, warm walnut shell, espresso frame, and brushed brass leg tips.
 */
export function buildProceduralChairParticles(
  count = 9000,
  worldHeight = 3.25,
): ChairParticleCloudData {
  const scale = worldHeight / 3.25;
  const homePositions = new Float32Array(count * 3);
  const positions = new Float32Array(count * 3);
  const velocities = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const phases = new Float32Array(count);
  const energies = new Float32Array(count);

  for (let i = 0; i < count; i += 1) {
    const u = hash01(i * 1.91 + 0.13);
    const v = hash01(i * 3.73 + 0.47);
    const w = hash01(i * 5.29 + 0.81);
    const section = hash01(i * 7.13 + 0.21);

    let x = 0;
    let y = 0;
    let z = 0;
    let cr = 0.24;
    let cg = 0.25;
    let cb = 0.27;

    if (section < 0.36) {
      const lx = (u - 0.5) * 1.48;
      const ly = v * 1.38;
      const pinch = 1 - Math.abs(v - 0.5) * 0.14;
      x = lx * pinch;
      y = 0.1 + ly;
      z = -0.22 - ly * 0.34 + Math.cos(lx * 1.3) * 0.14 + (w - 0.5) * 0.14;
      const shade = 0.22 + (1 - Math.abs(lx)) * 0.12 + v * 0.08;
      cr = shade;
      cg = shade * 1.01;
      cb = shade * 1.04;
    } else if (section < 0.62) {
      const sx = (u - 0.5) * 1.56;
      const sz = (v - 0.5) * 1.24;
      x = sx;
      y = -0.18 + Math.cos(sx * 1.1) * 0.08 + Math.cos(sz * 1.4) * 0.09 + (w - 0.5) * 0.12;
      z = 0.18 + sz * 0.55;
      const shade = 0.24 + (1 - v) * 0.1;
      cr = shade;
      cg = shade * 1.01;
      cb = shade * 1.04;
    } else if (section < 0.8) {
      const side = u < 0.5 ? -1 : 1;
      const t = v;
      x = side * (0.76 + Math.sin(t * Math.PI) * 0.18) + (w - 0.5) * 0.08;
      y = -0.28 + t * 1.65;
      z = 0.28 - t * 0.84 + (w - 0.5) * 0.1;
      cr = 0.58 + (w - 0.5) * 0.08;
      cg = 0.36 + (w - 0.5) * 0.05;
      cb = 0.21 + (w - 0.5) * 0.03;
    } else if (section < 0.94) {
      const legIdx = Math.floor(u * 4);
      const sx = legIdx % 2 === 0 ? -1 : 1;
      const sz = legIdx < 2 ? 1 : -1;
      const t = v;
      x = sx * (0.74 + (1 - t) * 0.14) + (w - 0.5) * 0.07;
      y = -1.32 + t * 1.18;
      z = sz * (0.48 + (1 - t) * 0.12) + (w - 0.5) * 0.07;
      cr = 0.19;
      cg = 0.18;
      cb = 0.17;
    } else {
      const legIdx = Math.floor(u * 4);
      const sx = legIdx % 2 === 0 ? -1 : 1;
      const sz = legIdx < 2 ? 1 : -1;
      const t = v;
      x = sx * 0.88 + (w - 0.5) * 0.065;
      y = -1.52 + t * 0.22;
      z = sz * 0.6 + (w - 0.5) * 0.065;
      cr = 0.82;
      cg = 0.67;
      cb = 0.38;
    }

    const angle = -0.34;
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const rx = (x * cosA + z * sinA) * scale;
    const ry = y * scale;
    const rz = (-x * sinA + z * cosA) * scale;

    const i3 = i * 3;
    homePositions[i3] = rx;
    homePositions[i3 + 1] = ry;
    homePositions[i3 + 2] = rz;
    positions[i3] = rx;
    positions[i3 + 1] = ry;
    positions[i3 + 2] = rz;
    colors[i3] = cr;
    colors[i3 + 1] = cg;
    colors[i3 + 2] = cb;
    sizes[i] = 0.88 + hash01(i * 9.31) * 0.55;
    phases[i] = hash01(i * 13.71) * Math.PI * 2;
    energies[i] = 0;
  }

  return {
    count,
    homePositions,
    positions,
    velocities,
    colors,
    sizes,
    phases,
    energies,
  };
}

/**
 * Advances the sand-particle physics simulation in-place with zero allocations:
 * - Idle state: locks sharply onto original coordinates with microscopic organic breathing.
 * - Hover / touch state: smooth Gaussian radial repulsion + multi-frequency wind curl vortex
 *   (no rigid donut pile-ups; particles closer to the cursor disperse faster and further).
 * - Reassembly: smooth spring return with curving arc back into the chair silhouette.
 */
export function stepParticleCloud(
  cloud: ChairParticleCloudData,
  pointer: ParticlePointerState,
  rawDt: number,
  options: ParticleStepOptions,
): ParticleStepMetrics {
  const {
    time,
    reducedMotion = false,
    vortexStrength = 0,
    vortexAngle = 0,
    returnStiffness = 21.5,
    returnCurl = 2.3,
    damping = 6.5,
    dispersedThreshold = 0.14,
  } = options;

  const { count, homePositions, positions, velocities, phases, energies } = cloud;

  if (reducedMotion) {
    for (let i = 0; i < count; i += 1) {
      const i3 = i * 3;
      positions[i3] = homePositions[i3];
      positions[i3 + 1] = homePositions[i3 + 1];
      positions[i3 + 2] = homePositions[i3 + 2];
      velocities[i3] = 0;
      velocities[i3 + 1] = 0;
      velocities[i3 + 2] = 0;
      energies[i] = 0;
    }
    return { dispersedCount: 0, avgDisplacement: 0, maxDisplacement: 0 };
  }

  const clampedDt = Math.min(Math.max(rawDt, 0.001), MAX_FRAME_DT);
  const substeps = Math.max(1, Math.ceil(clampedDt / MAX_SUBSTEP_DT));
  const dt = clampedDt / substeps;
  const dampingFactor = Math.exp(-damping * dt);

  const ptrActive = pointer.active;
  const ptrX = pointer.x;
  const ptrY = pointer.y;
  const ptrZ = pointer.z;
  const ptrR = Math.max(0.25, pointer.radius);
  const ptrStrength = pointer.strength;
  const ptrVx = Math.max(-7, Math.min(7, pointer.vx));
  const ptrVy = Math.max(-7, Math.min(7, pointer.vy));

  const hasVortex = vortexStrength > 0.001;
  const vortexCos = Math.cos(vortexAngle);
  const vortexSin = Math.sin(vortexAngle);

  for (let step = 0; step < substeps; step += 1) {
    const t = time + step * dt;

    for (let i = 0; i < count; i += 1) {
      const i3 = i * 3;
      const hx = homePositions[i3];
      const hy = homePositions[i3 + 1];
      const hz = homePositions[i3 + 2];

      let px = positions[i3];
      let py = positions[i3 + 1];
      let pz = positions[i3 + 2];

      let vx = velocities[i3];
      let vy = velocities[i3 + 1];
      let vz = velocities[i3 + 2];

      const phase = phases[i];
      const phaseNorm = phase * 0.15915494;

      // Calm idle breathing micro-motion (keeps chair razor-sharp when undisturbed).
      const breatheY = Math.sin(t * 1.1 + phase * 0.4 + hx * 0.7) * 0.006;
      const breatheZ = Math.cos(t * 0.9 + phase * 0.5 + hy * 0.6) * 0.005;

      const targetX = hx;
      const targetY = hy + breatheY;
      const targetZ = hz + breatheZ;

      const toHomeX = targetX - px;
      const toHomeY = targetY - py;
      const toHomeZ = targetZ - pz;

      // Smooth spring return force
      let ax = toHomeX * returnStiffness;
      let ay = toHomeY * returnStiffness;
      let az = toHomeZ * returnStiffness;

      // Curving spiral arc during reassembly so particles drift back gracefully along curved trails
      const distHomeSq = toHomeX * toHomeX + toHomeY * toHomeY + toHomeZ * toHomeZ;
      if (distHomeSq > 0.0036) {
        const distHome = Math.sqrt(distHomeSq);
        const curveScale = Math.min(distHome, 1.8) * returnCurl;
        const spinSign = phaseNorm > 0.5 ? 1 : -1;
        ax += (-toHomeY / (distHome + 0.2)) * curveScale * spinSign;
        ay += (toHomeX / (distHome + 0.2)) * curveScale * spinSign;
        az += Math.sin(phase + t * 2.2) * curveScale * 0.22;
      }

      // Hover / touch cursor: smooth Gaussian radial repulsion + organic curl-wind turbulence
      if (ptrActive) {
        const dx = px - ptrX;
        const dy = py - ptrY;
        const dz = (pz - ptrZ) * 0.5;
        const distSq = dx * dx + dy * dy + dz * dz;

        const grainSigma = ptrR * (0.48 + phaseNorm * 0.52);
        const maxReach = grainSigma * 2.35;

        if (distSq < maxReach * maxReach) {
          const dist = Math.sqrt(distSq) + 0.0001;
          const gaussian = Math.exp(-distSq / (2 * grainSigma * grainSigma));
          const nxDir = dx / dist;
          const nyDir = dy / dist;

          const windX =
            Math.sin(py * 2.7 + t * 2.8 + phase * 0.35) * 0.7 +
            Math.cos(px * 1.9 - py * 2.1 + t * 1.9) * 0.45;
          const windY =
            Math.cos(px * 2.5 - t * 2.4 + phase * 0.35) * 0.7 +
            Math.sin(py * 2.2 + px * 1.7 + t * 2.1) * 0.45;
          const windZ = Math.sin(px * 2.4 + py * 2.1 + phase + t * 3.1);

          const grainWeight = 0.55 + phaseNorm * 0.95;
          const radialForce = ptrStrength * (0.42 + 1.35 * gaussian) * gaussian * grainWeight;
          const swirlForce = ptrStrength * (0.72 + 0.95 * gaussian) * gaussian * grainWeight;

          ax +=
            nxDir * radialForce -
            nyDir * swirlForce +
            windX * ptrStrength * 0.52 * gaussian +
            ptrVx * 3.4 * gaussian * grainWeight;
          ay +=
            nyDir * radialForce +
            nxDir * swirlForce +
            windY * ptrStrength * 0.52 * gaussian +
            ptrVy * 3.4 * gaussian * grainWeight;
          az +=
            (windZ * ptrStrength * 0.68 * gaussian + (pz - ptrZ) * 4.5 * gaussian) * grainWeight;
        }
      }

      // Optional cinematic full-chair sand vortex burst
      if (hasVortex) {
        const rx = px;
        const ry = py + 0.05;
        const rDist = Math.sqrt(rx * rx + ry * ry) + 0.08;
        const radialBand = 0.55 + Math.min(1.6, rDist);
        const swirlDirX = (-ry / rDist) * vortexCos - (rx / rDist) * vortexSin * 0.34;
        const swirlDirY = (rx / rDist) * vortexCos - (ry / rDist) * vortexSin * 0.34;
        const ribbonWave = Math.sin(rDist * 3.4 - t * 4.6 + phase * 0.8);
        const grainVariance = 0.6 + phaseNorm * 0.9;

        ax +=
          ((rx / rDist) * 23.0 * radialBand + swirlDirX * 46.0 + ribbonWave * 9.5) *
          vortexStrength *
          grainVariance;
        ay +=
          ((ry / rDist) * 19.0 * radialBand + swirlDirY * 46.0 + Math.cos(phase + t * 4.1) * 8.5) *
          vortexStrength *
          grainVariance;
        az +=
          (Math.cos(phase * 2.1 + t * 3.8) * 22.0 + (rDist - 0.5) * 8.0) *
          vortexStrength *
          grainVariance;
      }

      vx = (vx + ax * dt) * dampingFactor;
      vy = (vy + ay * dt) * dampingFactor;
      vz = (vz + az * dt) * dampingFactor;

      px += vx * dt;
      py += vy * dt;
      pz += vz * dt;

      const maxRadius = 4.6;
      const posSq = px * px + py * py + pz * pz;
      if (posSq > maxRadius * maxRadius) {
        const inv = maxRadius / Math.sqrt(posSq);
        px *= inv;
        py *= inv;
        pz *= inv;
        vx *= 0.4;
        vy *= 0.4;
        vz *= 0.4;
      }

      positions[i3] = px;
      positions[i3 + 1] = py;
      positions[i3 + 2] = pz;
      velocities[i3] = vx;
      velocities[i3 + 1] = vy;
      velocities[i3 + 2] = vz;
    }
  }

  let dispersedCount = 0;
  let totalDisplacement = 0;
  let maxDisplacement = 0;

  for (let i = 0; i < count; i += 1) {
    const i3 = i * 3;
    const dx = positions[i3] - homePositions[i3];
    const dy = positions[i3 + 1] - homePositions[i3 + 1];
    const dz = positions[i3 + 2] - homePositions[i3 + 2];
    const disp = Math.sqrt(dx * dx + dy * dy + dz * dz);

    const vx = velocities[i3];
    const vy = velocities[i3 + 1];
    const vz = velocities[i3 + 2];
    const speed = Math.sqrt(vx * vx + vy * vy + vz * vz);

    if (disp > dispersedThreshold) {
      dispersedCount += 1;
    }
    totalDisplacement += disp;
    if (disp > maxDisplacement) {
      maxDisplacement = disp;
    }

    const targetEnergy = Math.min(1, disp * 0.85 + speed * 0.16);
    energies[i] = energies[i] + (targetEnergy - energies[i]) * Math.min(1, clampedDt * 12);
  }

  return {
    dispersedCount,
    avgDisplacement: count > 0 ? totalDisplacement / count : 0,
    maxDisplacement,
  };
}
