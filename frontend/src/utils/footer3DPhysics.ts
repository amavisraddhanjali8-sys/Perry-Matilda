export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface PartKinematicsConfig {
  homePos: Vec3;
  homeRot: Vec3;
  explodeOffset: Vec3;
  explodeRot: Vec3;
  /** Normalized delay (0..0.55) in the staged assembly choreography */
  assemblyDelay: number;
  /** Relative mass factor (0.7..1.4) so light trim pieces fly further than heavy bases */
  mass: number;
}

export interface PartKinematicsState {
  pos: Vec3;
  vel: Vec3;
  rot: Vec3;
  angVel: Vec3;
  throwIntensity: number;
  isThrown: boolean;
}

export interface PointerField {
  active: boolean;
  worldPos: Vec3;
  worldVel: Vec3;
  radius: number;
  strength: number;
}

export interface StepOptions {
  /** Global exploded factor: 0 = fully assembled, 1 = fully exploded */
  globalExplode: number;
  /** Elapsed time (s) for subtle idle breathing when assembled */
  time: number;
  /** Part index for gentle phase offset */
  partIndex: number;
  /** Article world origin offset so cursor proximity checks align with rendered world coordinates */
  articleWorldOrigin: Vec3;
  /** Force immediate burst impulse (e.g. when user clicks Throw / Explode button) */
  burstImpulse?: number;
}

export const DEFAULT_SPRING_STIFFNESS = 28;
export const DEFAULT_SPRING_DAMPING = 6.2;
export const DEFAULT_ROT_STIFFNESS = 24;
export const DEFAULT_ROT_DAMPING = 5.8;
export const MAX_LINEAR_SPEED = 18;
export const MAX_DISPLACEMENT = 4.6;
export const THROWN_DISPLACEMENT_THRESHOLD = 0.24;

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function easeOutCubic(t: number): number {
  const c = clamp(t, 0, 1);
  return 1 - Math.pow(1 - c, 3);
}

/**
 * Computes per-part assembly progress (0 = exploded start, 1 = locked into joinery)
 * from a master choreography timeline progress in [0, 1].
 */
export function computePartAssemblyProgress(
  timelineProgress: number,
  assemblyDelay: number,
): number {
  const delay = clamp(assemblyDelay, 0, 0.65);
  const span = Math.max(0.25, 1 - delay);
  const local = clamp((timelineProgress - delay) / span, 0, 1);
  return easeOutCubic(local);
}

export function createInitialPartState(
  config: PartKinematicsConfig,
  startExploded = true,
): PartKinematicsState {
  const factor = startExploded ? 1 : 0;
  return {
    pos: {
      x: config.homePos.x + config.explodeOffset.x * factor,
      y: config.homePos.y + config.explodeOffset.y * factor,
      z: config.homePos.z + config.explodeOffset.z * factor,
    },
    vel: { x: 0, y: 0, z: 0 },
    rot: {
      x: config.homeRot.x + config.explodeRot.x * factor,
      y: config.homeRot.y + config.explodeRot.y * factor,
      z: config.homeRot.z + config.explodeRot.z * factor,
    },
    angVel: { x: 0, y: 0, z: 0 },
    throwIntensity: 0,
    isThrown: startExploded,
  };
}

export interface ThrowImpulseResult {
  linear: Vec3;
  angular: Vec3;
  intensity: number;
}

/**
 * Computes radial + cursor-sweep throw-out impulse when pointer approaches an article part.
 */
export function computeCursorThrowImpulse(
  partWorldPos: Vec3,
  explodeOffset: Vec3,
  pointer: PointerField,
  mass: number,
): ThrowImpulseResult {
  if (!pointer.active || pointer.radius <= 0 || pointer.strength <= 0) {
    return {
      linear: { x: 0, y: 0, z: 0 },
      angular: { x: 0, y: 0, z: 0 },
      intensity: 0,
    };
  }

  const dx = partWorldPos.x - pointer.worldPos.x;
  const dy = partWorldPos.y - pointer.worldPos.y;
  const dz = (partWorldPos.z - pointer.worldPos.z) * 0.45;
  const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);

  if (dist >= pointer.radius) {
    return {
      linear: { x: 0, y: 0, z: 0 },
      angular: { x: 0, y: 0, z: 0 },
      intensity: 0,
    };
  }

  const normalized = 1 - dist / pointer.radius;
  const falloff = Math.pow(normalized, 1.45);
  const invMass = 1 / clamp(mass, 0.55, 2.0);

  // Outward vector combining pointer-to-part radial direction + part's architectural explode axis
  const radialLen = Math.max(0.08, Math.sqrt(dx * dx + dy * dy + dz * dz));
  const rx = dx / radialLen;
  const ry = dy / radialLen;

  const exLen = Math.max(
    0.001,
    Math.sqrt(
      explodeOffset.x * explodeOffset.x +
        explodeOffset.y * explodeOffset.y +
        explodeOffset.z * explodeOffset.z,
    ),
  );
  const ex = explodeOffset.x / exLen;
  const ey = explodeOffset.y / exLen;
  const ez = explodeOffset.z / exLen;

  const dirX = rx * 0.62 + ex * 0.55;
  const dirY = ry * 0.48 + ey * 0.45 + 0.38; // upward architectural lift when thrown
  const dirZ = ez * 0.55 + 0.32; // slight forward Z pop toward viewer

  const dirNorm = Math.max(0.001, Math.sqrt(dirX * dirX + dirY * dirY + dirZ * dirZ));
  const forceMag = pointer.strength * falloff * invMass;

  // Add cursor sweep momentum so brushing rapidly across an article flings parts along the stroke
  const sweepScale = 0.36 * falloff * invMass;
  const linear: Vec3 = {
    x: (dirX / dirNorm) * forceMag + clamp(pointer.worldVel.x, -12, 12) * sweepScale,
    y: (dirY / dirNorm) * forceMag + clamp(pointer.worldVel.y, -12, 12) * sweepScale,
    z: (dirZ / dirNorm) * forceMag,
  };

  const spinMag = falloff * invMass * 4.4;
  const angular: Vec3 = {
    x: (ey - ry * 0.5) * spinMag + clamp(pointer.worldVel.y, -8, 8) * 0.14,
    y: (rx + ex * 0.6) * spinMag + clamp(pointer.worldVel.x, -8, 8) * 0.18,
    z: (ex * 0.5 - ry * 0.4) * spinMag,
  };

  return {
    linear,
    angular,
    intensity: falloff,
  };
}

/**
 * Advances one furniture component by dt seconds using spring-damper assembly + cursor throw-out.
 * Mutates `state` in place to keep zero per-frame allocations inside the Three.js render loop.
 */
export function stepPartKinematics(
  state: PartKinematicsState,
  config: PartKinematicsConfig,
  pointer: PointerField,
  rawDt: number,
  options: StepOptions,
): PartKinematicsState {
  const dt = clamp(rawDt, 0.0001, 0.05);
  const explode = clamp(options.globalExplode, 0, 1);

  // Subtle architectural breathing when assembled
  const idleWave =
    explode < 0.05
      ? Math.sin(options.time * 1.45 + options.partIndex * 0.72) * 0.014
      : 0;

  const targetX = config.homePos.x + config.explodeOffset.x * explode;
  const targetY = config.homePos.y + config.explodeOffset.y * explode + idleWave;
  const targetZ = config.homePos.z + config.explodeOffset.z * explode;

  const targetRotX = config.homeRot.x + config.explodeRot.x * explode;
  const targetRotY = config.homeRot.y + config.explodeRot.y * explode;
  const targetRotZ = config.homeRot.z + config.explodeRot.z * explode;

  const worldPos: Vec3 = {
    x: options.articleWorldOrigin.x + state.pos.x,
    y: options.articleWorldOrigin.y + state.pos.y,
    z: options.articleWorldOrigin.z + state.pos.z,
  };

  const impulse = computeCursorThrowImpulse(
    worldPos,
    config.explodeOffset,
    pointer,
    config.mass,
  );

  // Optional one-shot burst (e.g. clicking "Scatter")
  if (options.burstImpulse && options.burstImpulse > 0) {
    const invMass = 1 / clamp(config.mass, 0.55, 2.0);
    const exLen = Math.max(
      0.001,
      Math.sqrt(
        config.explodeOffset.x * config.explodeOffset.x +
          config.explodeOffset.y * config.explodeOffset.y +
          config.explodeOffset.z * config.explodeOffset.z,
      ),
    );
    const b = options.burstImpulse * invMass;
    state.vel.x += (config.explodeOffset.x / exLen) * b;
    state.vel.y += (config.explodeOffset.y / exLen + 0.35) * b;
    state.vel.z += (config.explodeOffset.z / exLen + 0.25) * b;
    state.angVel.x += config.explodeRot.x * 2.2 * invMass;
    state.angVel.y += config.explodeRot.y * 2.2 * invMass;
    state.angVel.z += config.explodeRot.z * 2.2 * invMass;
  }

  // Soften return spring while actively repelled by cursor so thrown pieces float outward cleanly
  const springScale = 1 - 0.7 * impulse.intensity;
  const stiffness = DEFAULT_SPRING_STIFFNESS * springScale;
  const damping = DEFAULT_SPRING_DAMPING * (1 - 0.28 * impulse.intensity);

  const ax = (targetX - state.pos.x) * stiffness - state.vel.x * damping + impulse.linear.x;
  const ay = (targetY - state.pos.y) * stiffness - state.vel.y * damping + impulse.linear.y;
  const az = (targetZ - state.pos.z) * stiffness - state.vel.z * damping + impulse.linear.z;

  state.vel.x += ax * dt;
  state.vel.y += ay * dt;
  state.vel.z += az * dt;

  // Clamp velocity magnitude
  const speed = Math.sqrt(
    state.vel.x * state.vel.x + state.vel.y * state.vel.y + state.vel.z * state.vel.z,
  );
  if (speed > MAX_LINEAR_SPEED) {
    const scale = MAX_LINEAR_SPEED / speed;
    state.vel.x *= scale;
    state.vel.y *= scale;
    state.vel.z *= scale;
  }

  state.pos.x += state.vel.x * dt;
  state.pos.y += state.vel.y * dt;
  state.pos.z += state.vel.z * dt;

  // Clamp max radial displacement from homePos so pieces always stay framed on stage
  const offX = state.pos.x - config.homePos.x;
  const offY = state.pos.y - config.homePos.y;
  const offZ = state.pos.z - config.homePos.z;
  const offDist = Math.sqrt(offX * offX + offY * offY + offZ * offZ);
  if (offDist > MAX_DISPLACEMENT) {
    const scale = MAX_DISPLACEMENT / offDist;
    state.pos.x = config.homePos.x + offX * scale;
    state.pos.y = config.homePos.y + offY * scale;
    state.pos.z = config.homePos.z + offZ * scale;
    state.vel.x *= 0.65;
    state.vel.y *= 0.65;
    state.vel.z *= 0.65;
  }

  // Angular spring-damper + throw spin
  const rotStiff = DEFAULT_ROT_STIFFNESS * springScale;
  const rotDamp = DEFAULT_ROT_DAMPING;

  const arx =
    (targetRotX - state.rot.x) * rotStiff - state.angVel.x * rotDamp + impulse.angular.x;
  const ary =
    (targetRotY - state.rot.y) * rotStiff - state.angVel.y * rotDamp + impulse.angular.y;
  const arz =
    (targetRotZ - state.rot.z) * rotStiff - state.angVel.z * rotDamp + impulse.angular.z;

  state.angVel.x = clamp(state.angVel.x + arx * dt, -10, 10);
  state.angVel.y = clamp(state.angVel.y + ary * dt, -10, 10);
  state.angVel.z = clamp(state.angVel.z + arz * dt, -10, 10);

  state.rot.x += state.angVel.x * dt;
  state.rot.y += state.angVel.y * dt;
  state.rot.z += state.angVel.z * dt;

  // Track displacement & active throw state for UI cues / testability
  const finalOffX = state.pos.x - config.homePos.x;
  const finalOffY = state.pos.y - config.homePos.y;
  const finalOffZ = state.pos.z - config.homePos.z;
  const finalDist = Math.sqrt(
    finalOffX * finalOffX + finalOffY * finalOffY + finalOffZ * finalOffZ,
  );

  state.throwIntensity = clamp(
    Math.max(impulse.intensity, finalDist / 1.8),
    0,
    1,
  );
  state.isThrown = finalDist > THROWN_DISPLACEMENT_THRESHOLD;

  return state;
}
