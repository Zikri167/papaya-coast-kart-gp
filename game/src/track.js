// The Papaya Coast circuit: a closed Catmull-Rom loop sampled into a
// centreline, plus the dirt shortcut, boost pads, item-box rows, trees and
// trackside dressing. All geometry is derived here so physics, AI, the
// minimap and the renderer agree about where the road is.

import { TRACK_WIDTH } from "./config.js";

// Control points of the loop, clockwise from the start straight (top).
const CONTROL = [
  [0, -950], [470, -905], [810, -660], [915, -260], [615, 30],
  [925, 385], [660, 705], [255, 855], [-155, 745], [-365, 955],
  [-760, 805], [-960, 455], [-805, 95], [-1010, -305], [-805, -705],
  [-405, -905],
];

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t +
      (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
      (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t +
      (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
      (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

const SAMPLES_PER_SEGMENT = 50;
export const CENTER = [];
for (let i = 0; i < CONTROL.length; i++) {
  const p0 = CONTROL[(i - 1 + CONTROL.length) % CONTROL.length];
  const p1 = CONTROL[i];
  const p2 = CONTROL[(i + 1) % CONTROL.length];
  const p3 = CONTROL[(i + 2) % CONTROL.length];
  for (let s = 0; s < SAMPLES_PER_SEGMENT; s++) {
    CENTER.push(catmull(p0, p1, p2, p3, s / SAMPLES_PER_SEGMENT));
  }
}
export const N = CENTER.length; // 800 samples around the loop

// Tangent and left-normal at every sample.
export const TANGENT = CENTER.map((p, i) => {
  const a = CENTER[(i - 1 + N) % N], b = CENTER[(i + 1) % N];
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const len = Math.hypot(dx, dy) || 1;
  return [dx / len, dy / len];
});
export const normalAt = (i) => [-TANGENT[i][1], TANGENT[i][0]];

export function pointAt(indexFloat, lateral = 0) {
  const i = ((Math.floor(indexFloat) % N) + N) % N;
  const f = indexFloat - Math.floor(indexFloat);
  const j = (i + 1) % N;
  const x = CENTER[i][0] + (CENTER[j][0] - CENTER[i][0]) * f;
  const y = CENTER[i][1] + (CENTER[j][1] - CENTER[i][1]) * f;
  const n = normalAt(i);
  return { x: x + n[0] * lateral, y: y + n[1] * lateral, angle: Math.atan2(TANGENT[i][1], TANGENT[i][0]) };
}

// Nearest centreline sample to (x, y), searching a window around `hint`
// so a kart can never teleport its progress to the far side of the loop.
export function nearestIndex(x, y, hint, window = 60) {
  let best = hint, bestD = Infinity;
  for (let k = -window; k <= window; k++) {
    const i = ((hint + k) % N + N) % N;
    const dx = CENTER[i][0] - x, dy = CENTER[i][1] - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = i; }
  }
  return { index: best, dist: Math.sqrt(bestD) };
}

export function nearestIndexGlobal(x, y) {
  let best = 0, bestD = Infinity;
  for (let i = 0; i < N; i += 2) {
    const dx = CENTER[i][0] - x, dy = CENTER[i][1] - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = i; }
  }
  return best;
}

// --- The shortcut: a dirt chord that cuts the eastern hairpin bulge. ---
// Entry and exit are centreline indices; progress inside the chord is
// interpolated between them, so taking it genuinely gains race distance.
export const SHORTCUT = (() => {
  const entryIndex = nearestIndexGlobal(862, -185);
  const exitIndex = nearestIndexGlobal(902, 335);
  const a = CENTER[entryIndex], b = CENTER[exitIndex];
  return {
    entryIndex, exitIndex,
    ax: a[0], ay: a[1], bx: b[0], by: b[1],
    width: 118,
  };
})();

// If (x, y) is on the shortcut dirt, returns interpolated progress index
// (entry..exit) and distance from the chord; otherwise null.
export function shortcutProgress(x, y) {
  const { ax, ay, bx, by, entryIndex, exitIndex, width } = SHORTCUT;
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy;
  let t = ((x - ax) * dx + (y - ay) * dy) / len2;
  if (t < 0.02 || t > 0.98) return null;
  const px = ax + dx * t, py = ay + dy * t;
  const dist = Math.hypot(x - px, y - py);
  if (dist > width / 2) return null;
  let span = exitIndex - entryIndex;
  if (span < 0) span += N;
  return { indexFloat: entryIndex + span * t, dist, t };
}

// --- Item boxes: glowing rows across the road at four points a lap. ---
export const ITEM_ROWS = [120, 330, 520, 705];
export function freshItemBoxes() {
  const boxes = [];
  for (const idx of ITEM_ROWS) {
    for (const lat of [-52, 0, 52]) {
      const p = pointAt(idx, lat);
      boxes.push({ x: p.x, y: p.y, index: idx, active: true, respawn: 0, phase: (idx + lat) * 0.37 });
    }
  }
  return boxes;
}

// --- Boost pads: chevron strips on the racing line. ---
export const BOOST_PADS = [88, 285, 470, 650].map((idx) => {
  const p = pointAt(idx, 0);
  return { x: p.x, y: p.y, angle: p.angle, index: idx };
});

// --- Scenery: palms and broadleaf trees kept clear of the road, plus
// grandstands and tents near the start straight. Deterministic layout. ---
function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const TREES = (() => {
  const rand = mulberry(20261222);
  const trees = [];
  let guard = 0;
  while (trees.length < 150 && guard++ < 4000) {
    const x = -1250 + rand() * 2500;
    const y = -1200 + rand() * 2400;
    const near = nearestIndex(x, y, nearestIndexGlobal(x, y), 8);
    if (near.dist < TRACK_WIDTH / 2 + 55) continue;
    if (shortcutProgress(x, y)) continue;
    const dx = x - SHORTCUT.ax, dy = y - SHORTCUT.ay;
    trees.push({ x, y, r: 26 + rand() * 26, palm: rand() < 0.55, hue: rand() });
    void dx; void dy;
  }
  return trees;
})();

export const STANDS = [
  { x: -120, y: -1135, w: 520, label: "PAPAYA COAST GP" },
  { x: 420, y: -1120, w: 340, label: "GO GO GO!" },
];
export const TENTS = [
  { x: -620, y: -1080, c: "#ff5a3c" }, { x: -470, y: -1105, c: "#14b8c4" },
  { x: 980, y: 120, c: "#ffb020" }, { x: -1120, y: -80, c: "#e83e8c" },
  { x: 180, y: 1010, c: "#58c93c" },
];

// World bounds for the minimap.
export const BOUNDS = (() => {
  let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
  for (const [x, y] of CENTER) {
    minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    minY = Math.min(minY, y); maxY = Math.max(maxY, y);
  }
  return { minX: minX - 120, minY: minY - 120, maxX: maxX + 120, maxY: maxY + 120 };
})();
