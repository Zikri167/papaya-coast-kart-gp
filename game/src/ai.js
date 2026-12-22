// AI rivals: each follows the centreline with its own racing line, brakes
// and drifts for the sharp corners, sometimes takes the dirt shortcut,
// uses items after a human-ish delay, and rubber-bands gently so the
// pack stays in the race without ever feeling scripted.

import { N, TANGENT, pointAt, SHORTCUT } from "./track.js";
import { useItem } from "./items.js";

export function makeAi(i) {
  return {
    lateralBase: [-38, 30, -14, 44, -46, 12, 0][i - 1] || 0,
    phase: i * 1.7,
    aggression: 0.9 + (i % 3) * 0.08,
    takesShortcut: i % 2 === 0,
    driftHold: 0,
  };
}

const angleDiff = (a, b) => {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
};

// How sharply the road bends `ahead` samples in front of `idx`.
function curvature(idx, ahead) {
  const a = TANGENT[((Math.round(idx) % N) + N) % N];
  const b = TANGENT[((Math.round(idx + ahead) % N) + N) % N];
  return Math.abs(angleDiff(Math.atan2(b[1], b[0]), Math.atan2(a[1], a[0])));
}

export function aiControl(race, kart, dt) {
  const ai = kart.ai;
  const player = race.karts[0];

  // Gentle rubber-banding around the player, capped so skill still tells.
  const gap = (player.progress - kart.progress) / N; // in laps
  kart.skill = kart.baseSkill * Math.max(0.94, Math.min(1.055, 1 + gap * 0.22));

  // Target point: ahead on the racing line, or up the shortcut chord.
  const lookahead = 26 + Math.abs(kart.speed) * 0.055;
  let target;
  const idx = ((kart.idxFloat % N) + N) % N;
  let toEntry = SHORTCUT.entryIndex - idx;
  if (toEntry < -N / 2) toEntry += N;
  if (ai.takesShortcut && kart.onShortcut) {
    target = { x: SHORTCUT.bx, y: SHORTCUT.by };
  } else if (ai.takesShortcut && toEntry > -6 && toEntry < 55) {
    const t = 0.32;
    target = {
      x: SHORTCUT.ax + (SHORTCUT.bx - SHORTCUT.ax) * t,
      y: SHORTCUT.ay + (SHORTCUT.by - SHORTCUT.ay) * t,
    };
  } else {
    const lateral = ai.lateralBase + Math.sin(race.time * 0.35 + ai.phase) * 20;
    target = pointAt(kart.idxFloat + lookahead, lateral);
  }

  const want = Math.atan2(target.y - kart.y, target.x - kart.x);
  const diff = angleDiff(want, kart.angle);
  const steer = Math.max(-1, Math.min(1, diff * 2.6));

  const bend = curvature(kart.idxFloat, 34);
  let throttle = 1;
  if (bend > 0.85 && kart.speed > 235) throttle = 0.25;
  else if (bend > 0.55 && kart.speed > 285) throttle = 0.6;
  if (Math.abs(diff) > 1.15) throttle = 0.15; // recovering from a spin

  // Drift the sharp ones: hold through the bend, release for the boost.
  let drift = false;
  if (ai.driftHold > 0) {
    ai.driftHold -= dt;
    drift = ai.driftHold > 0 && Math.abs(steer) > 0.25;
  } else if (bend > 0.62 && kart.speed > 215 && Math.abs(steer) > 0.45) {
    ai.driftHold = 0.85 + (ai.phase % 0.5);
    drift = true;
  }

  // Use items after the delay items.js set when the roulette finished.
  if (kart.item && kart.spinT <= 0) {
    kart.itemDelay -= dt * ai.aggression;
    if (kart.itemDelay <= 0) useItem(race, kart);
  }

  return { throttle, steer, drift };
}
