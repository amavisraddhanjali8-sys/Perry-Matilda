import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  computeCursorThrowImpulse,
  computePartAssemblyProgress,
  createInitialPartState,
  MAX_DISPLACEMENT,
  stepPartKinematics,
  type PartKinematicsConfig,
  type PointerField,
} from "./footer3DPhysics.ts";

const samplePart: PartKinematicsConfig = {
  homePos: { x: 0, y: 0.4, z: 0 },
  homeRot: { x: 0, y: 0, z: 0 },
  explodeOffset: { x: 1.4, y: 1.1, z: 0.6 },
  explodeRot: { x: 0.6, y: -0.9, z: 0.45 },
  assemblyDelay: 0.2,
  mass: 1.0,
};

const inactivePointer: PointerField = {
  active: false,
  worldPos: { x: 0, y: 0, z: 0 },
  worldVel: { x: 0, y: 0, z: 0 },
  radius: 2.6,
  strength: 42,
};

describe("footer3DPhysics", () => {
  it("staggers assembly progress monotonically from 0 to 1", () => {
    assert.equal(computePartAssemblyProgress(0, 0.2), 0);
    assert.equal(computePartAssemblyProgress(0.2, 0.2), 0);
    const mid = computePartAssemblyProgress(0.6, 0.2);
    assert.ok(mid > 0.5 && mid < 1, `Expected eased mid progress, got ${mid}`);
    assert.equal(computePartAssemblyProgress(1, 0.2), 1);
  });

  it("converges an exploded part cleanly into its assembled home position", () => {
    const state = createInitialPartState(samplePart, true);
    assert.equal(state.isThrown, true);

    for (let i = 0; i < 180; i++) {
      stepPartKinematics(state, samplePart, inactivePointer, 1 / 60, {
        globalExplode: 0,
        time: i / 60,
        partIndex: 0,
        articleWorldOrigin: { x: 0, y: 0, z: 0 },
      });
    }

    assert.ok(Math.abs(state.pos.x - samplePart.homePos.x) < 0.03);
    assert.ok(Math.abs(state.pos.y - samplePart.homePos.y) < 0.04);
    assert.ok(Math.abs(state.pos.z - samplePart.homePos.z) < 0.03);
    assert.equal(state.isThrown, false);
  });

  it("throws a part outward with velocity and spin when the cursor enters proximity", () => {
    const impulse = computeCursorThrowImpulse(
      { x: 0.4, y: 0.5, z: 0 },
      samplePart.explodeOffset,
      {
        active: true,
        worldPos: { x: 0, y: 0.4, z: 0 },
        worldVel: { x: 4, y: 1, z: 0 },
        radius: 2.6,
        strength: 46,
      },
      samplePart.mass,
    );

    assert.ok(impulse.intensity > 0.5, "Expected strong proximity falloff");
    assert.ok(impulse.linear.x > 10, "Expected outward +X throw force");
    assert.ok(impulse.linear.y > 5, "Expected upward +Y throw lift");
    assert.ok(
      Math.hypot(impulse.angular.x, impulse.angular.y, impulse.angular.z) > 1,
      "Expected angular tumble impulse",
    );
  });

  it("applies zero throw force when the cursor is outside radius or inactive", () => {
    const far = computeCursorThrowImpulse(
      { x: 5, y: 0, z: 0 },
      samplePart.explodeOffset,
      {
        active: true,
        worldPos: { x: 0, y: 0, z: 0 },
        worldVel: { x: 0, y: 0, z: 0 },
        radius: 2.5,
        strength: 46,
      },
      samplePart.mass,
    );
    assert.equal(far.intensity, 0);
    assert.equal(far.linear.x, 0);
    assert.equal(far.linear.y, 0);
  });

  it("scatters on hover and magnetically re-assembles after cursor leaves while clamping displacement", () => {
    const state = createInitialPartState(samplePart, false);
    const activePointer: PointerField = {
      active: true,
      worldPos: { x: -0.2, y: 0.3, z: 0 },
      worldVel: { x: 6, y: 2, z: 0 },
      radius: 2.8,
      strength: 58,
    };

    for (let i = 0; i < 36; i++) {
      stepPartKinematics(state, samplePart, activePointer, 1 / 60, {
        globalExplode: 0,
        time: i / 60,
        partIndex: 0,
        articleWorldOrigin: { x: 0, y: 0, z: 0 },
      });
    }

    const scatteredDist = Math.hypot(
      state.pos.x - samplePart.homePos.x,
      state.pos.y - samplePart.homePos.y,
      state.pos.z - samplePart.homePos.z,
    );
    assert.ok(scatteredDist > 0.5, `Expected part to be thrown outward, got ${scatteredDist}`);
    assert.ok(
      scatteredDist <= MAX_DISPLACEMENT + 0.001,
      `Expected displacement to stay clamped <= ${MAX_DISPLACEMENT}`,
    );
    assert.equal(state.isThrown, true);

    // Cursor leaves — part must smoothly spring back into assembled state
    for (let i = 0; i < 200; i++) {
      stepPartKinematics(state, samplePart, inactivePointer, 1 / 60, {
        globalExplode: 0,
        time: (36 + i) / 60,
        partIndex: 0,
        articleWorldOrigin: { x: 0, y: 0, z: 0 },
      });
    }

    assert.equal(state.isThrown, false);
    assert.ok(Math.abs(state.pos.x - samplePart.homePos.x) < 0.04);
  });
});
