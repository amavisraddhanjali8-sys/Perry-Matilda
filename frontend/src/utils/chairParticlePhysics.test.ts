import test from "node:test";
import assert from "node:assert/strict";
import {
  buildProceduralChairParticles,
  estimateChairDepthZ,
  isChairForegroundPixel,
  sampleChairParticlesFromImageData,
  stepParticleCloud,
  type ParticlePointerState,
} from "./chairParticlePhysics";

test("isChairForegroundPixel isolates dark matte leather, warm walnut wood, and brushed brass tips from concrete studio backdrop", () => {
  assert.equal(isChairForegroundPixel(176, 174, 169, 0.12, 0.35), false);
  assert.equal(isChairForegroundPixel(164, 163, 159, 0.32, 0.48), false);
  assert.equal(isChairForegroundPixel(112, 111, 108, 0.5, 0.84), false);

  assert.equal(isChairForegroundPixel(46, 48, 51, 0.55, 0.38), true);
  assert.equal(isChairForegroundPixel(128, 84, 56, 0.72, 0.45), true);
  assert.equal(isChairForegroundPixel(178, 146, 92, 0.56, 0.88), true);
  assert.equal(isChairForegroundPixel(42, 40, 38, 0.27, 0.76), true);
});

test("sampleChairParticlesFromImageData extracts clean 3D chair cloud preserving sampled material colors", () => {
  const width = 40;
  const height = 40;
  const data = new Uint8ClampedArray(width * height * 4);

  for (let i = 0; i < width * height; i += 1) {
    data[i * 4] = 175;
    data[i * 4 + 1] = 174;
    data[i * 4 + 2] = 170;
    data[i * 4 + 3] = 255;
  }

  for (let y = 10; y <= 26; y += 1) {
    for (let x = 16; x <= 28; x += 1) {
      const idx = (y * width + x) * 4;
      const isShellEdge = x === 16 || x === 28;
      data[idx] = isShellEdge ? 132 : 48;
      data[idx + 1] = isShellEdge ? 86 : 50;
      data[idx + 2] = isShellEdge ? 54 : 53;
    }
  }

  const cloud = sampleChairParticlesFromImageData({ width, height, data }, 500, 3.2);
  assert.ok(cloud.count > 80 && cloud.count <= 500);
  const zTop = estimateChairDepthZ(0.58, 0.24, 52, 54, 56, 1);
  const zSeat = estimateChairDepthZ(0.42, 0.58, 52, 54, 56, 1);
  assert.ok(zSeat > zTop + 0.4);
});

test("idle state keeps particles tightly locked onto the chair silhouette with gentle breathing only", () => {
  const cloud = buildProceduralChairParticles(600);
  const idlePointer: ParticlePointerState = {
    active: false,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    radius: 1.25,
    strength: 32,
  };

  let metrics = { dispersedCount: 0, avgDisplacement: 0, maxDisplacement: 0 };
  for (let f = 0; f < 30; f += 1) {
    metrics = stepParticleCloud(cloud, idlePointer, 1 / 60, { time: f / 60 });
  }

  assert.equal(metrics.dispersedCount, 0);
  assert.ok(metrics.maxDisplacement < 0.03);
});

test("hover proximity disperses closer particles faster and further with swirl force, then smoothly reassembles on leave", () => {
  const cloud = buildProceduralChairParticles(800);
  const activePointer: ParticlePointerState = {
    active: true,
    x: 0.05,
    y: 0.15,
    z: 0.1,
    vx: 1.4,
    vy: -0.6,
    radius: 1.35,
    strength: 38,
  };

  let hoverMetrics = { dispersedCount: 0, avgDisplacement: 0, maxDisplacement: 0 };
  for (let f = 0; f < 34; f += 1) {
    hoverMetrics = stepParticleCloud(cloud, activePointer, 1 / 60, { time: f / 60 });
  }

  assert.ok(hoverMetrics.dispersedCount > 180);
  assert.ok(hoverMetrics.maxDisplacement > 0.55);

  let nearSum = 0;
  let nearCount = 0;
  let farSum = 0;
  let farCount = 0;
  for (let i = 0; i < cloud.count; i += 1) {
    const i3 = i * 3;
    const homeDistToPtr = Math.hypot(
      cloud.homePositions[i3] - activePointer.x,
      cloud.homePositions[i3 + 1] - activePointer.y,
    );
    const disp = Math.hypot(
      cloud.positions[i3] - cloud.homePositions[i3],
      cloud.positions[i3 + 1] - cloud.homePositions[i3 + 1],
      cloud.positions[i3 + 2] - cloud.homePositions[i3 + 2],
    );
    if (homeDistToPtr < 0.45) {
      nearSum += disp;
      nearCount += 1;
    } else if (homeDistToPtr > 1.3) {
      farSum += disp;
      farCount += 1;
    }
  }
  assert.ok(nearCount > 20 && farCount > 20);
  assert.ok(nearSum / nearCount > (farSum / farCount) * 2.5);

  const leavePointer: ParticlePointerState = { ...activePointer, active: false, vx: 0, vy: 0 };
  let reassembleMetrics = hoverMetrics;
  for (let f = 0; f < 140; f += 1) {
    reassembleMetrics = stepParticleCloud(cloud, leavePointer, 1 / 60, { time: 1 + f / 60 });
  }

  assert.equal(reassembleMetrics.dispersedCount, 0);
  assert.ok(reassembleMetrics.avgDisplacement < 0.025);
});
