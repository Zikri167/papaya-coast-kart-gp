// Rendering the circuit and its dressing: lagoon and beach, mown grass,
// red-white kerbs, asphalt with edge lines, the checkered start/finish,
// grid slots, boost pads, glowing item boxes, the dirt shortcut with its
// sign, palms, grandstands full of crowd dots, tents and banners.

import { TRACK_WIDTH, VIEW_W, VIEW_H } from "./config.js";
import {
  CENTER, N, TANGENT, normalAt, pointAt, SHORTCUT, BOOST_PADS,
  TREES, STANDS, TENTS,
} from "./track.js";

const onScreen = (cam, x, y, pad = 160) =>
  x > cam.x - pad && x < cam.x + VIEW_W + pad && y > cam.y - pad && y < cam.y + VIEW_H + pad;

function traceCenterline(ctx, cam, lateral = 0) {
  ctx.beginPath();
  for (let i = 0; i <= N; i += 2) {
    const idx = i % N;
    const n = normalAt(idx);
    const x = CENTER[idx][0] + n[0] * lateral - cam.x;
    const y = CENTER[idx][1] + n[1] * lateral - cam.y;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function strokeRoad(ctx, cam, width, style, dash = null, dashOffset = 0) {
  traceCenterline(ctx, cam);
  ctx.lineWidth = width;
  ctx.strokeStyle = style;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.setLineDash(dash || []);
  ctx.lineDashOffset = dashOffset;
  ctx.stroke();
  ctx.setLineDash([]);
}

const LAGOONS = [
  { x: -1080, y: -1080, rx: 430, ry: 250 },
  { x: 1320, y: -980, rx: 320, ry: 250 },
  { x: 1050, y: 980, rx: 460, ry: 270 },
  { x: -1150, y: 900, rx: 400, ry: 300 },
  { x: 0, y: 60, rx: 300, ry: 210 },
];

export function drawWorld(ctx, race, cam, time) {
  // Grass with mowing stripes that scroll with the world.
  ctx.fillStyle = "#3f9e4d";
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, VIEW_W, VIEW_H); ctx.clip();
  ctx.translate(-(cam.x % 180), 0);
  ctx.fillStyle = "rgba(255,255,255,0.055)";
  for (let x = -180; x < VIEW_W + 180; x += 180) ctx.fillRect(x, 0, 90, VIEW_H);
  ctx.restore();

  // Lagoons with sandy rims.
  for (const lag of LAGOONS) {
    if (!onScreen(cam, lag.x, lag.y, 560)) continue;
    ctx.fillStyle = "#ecd9a0";
    ctx.beginPath();
    ctx.ellipse(lag.x - cam.x, lag.y - cam.y, lag.rx + 26, lag.ry + 22, 0.3, 0, Math.PI * 2);
    ctx.fill();
    const grad = ctx.createRadialGradient(
      lag.x - cam.x - 60, lag.y - cam.y - 40, 40, lag.x - cam.x, lag.y - cam.y, lag.rx);
    grad.addColorStop(0, "#5fd4e8");
    grad.addColorStop(1, "#1287b8");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(lag.x - cam.x, lag.y - cam.y, lag.rx, lag.ry, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.5)";
    ctx.lineWidth = 3;
    for (let w = 0; w < 3; w++) {
      const wy = lag.y - cam.y - lag.ry * 0.4 + w * 46 + Math.sin(time * 1.6 + w) * 5;
      ctx.beginPath();
      ctx.moveTo(lag.x - cam.x - lag.rx * 0.55, wy);
      ctx.quadraticCurveTo(lag.x - cam.x, wy - 14, lag.x - cam.x + lag.rx * 0.55, wy);
      ctx.stroke();
    }
  }

  // Sand apron under the whole circuit, then the shortcut dirt.
  strokeRoad(ctx, cam, TRACK_WIDTH + 74, "#e6cf96");
  ctx.lineCap = "round";
  ctx.strokeStyle = "#c99e63";
  ctx.lineWidth = SHORTCUT.width + 22;
  ctx.beginPath();
  ctx.moveTo(SHORTCUT.ax - cam.x, SHORTCUT.ay - cam.y);
  ctx.lineTo(SHORTCUT.bx - cam.x, SHORTCUT.by - cam.y);
  ctx.stroke();
  ctx.strokeStyle = "#b98a4e";
  ctx.lineWidth = SHORTCUT.width;
  ctx.beginPath();
  ctx.moveTo(SHORTCUT.ax - cam.x, SHORTCUT.ay - cam.y);
  ctx.lineTo(SHORTCUT.bx - cam.x, SHORTCUT.by - cam.y);
  ctx.stroke();
  // Tyre tracks down the dirt.
  ctx.strokeStyle = "rgba(90,60,30,0.35)";
  ctx.lineWidth = 7;
  ctx.setLineDash([16, 14]);
  for (const off of [-26, 26]) {
    const dx = SHORTCUT.bx - SHORTCUT.ax, dy = SHORTCUT.by - SHORTCUT.ay;
    const len = Math.hypot(dx, dy);
    const nx = -dy / len * off, ny = dx / len * off;
    ctx.beginPath();
    ctx.moveTo(SHORTCUT.ax + nx - cam.x, SHORTCUT.ay + ny - cam.y);
    ctx.lineTo(SHORTCUT.bx + nx - cam.x, SHORTCUT.by + ny - cam.y);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Kerbs: red band with white dashes, then asphalt, edge lines, centre dashes.
  strokeRoad(ctx, cam, TRACK_WIDTH + 26, "#d93b3b");
  strokeRoad(ctx, cam, TRACK_WIDTH + 26, "#f7f7f7", [30, 30]);
  strokeRoad(ctx, cam, TRACK_WIDTH, "#3d4457");
  strokeRoad(ctx, cam, TRACK_WIDTH - 14, "#454e63");
  for (const side of [-1, 1]) {
    traceCenterline(ctx, cam, side * (TRACK_WIDTH / 2 - 7));
    ctx.lineWidth = 5;
    ctx.strokeStyle = "rgba(255,255,255,0.85)";
    ctx.stroke();
  }
  strokeRoad(ctx, cam, 4, "rgba(255,235,160,0.55)", [26, 34]);

  drawStartFinish(ctx, cam);
  drawGridSlots(ctx, cam);
  drawBoostPads(ctx, cam, time);
  drawItemBoxes(ctx, race, cam, time);
  drawShortcutSign(ctx, cam, time);
  drawTrees(ctx, cam);
  drawStandsAndTents(ctx, cam, time);
  drawPeelsAndProjectiles(ctx, race, cam, time);
}

function drawStartFinish(ctx, cam) {
  const p = pointAt(0, 0);
  if (!onScreen(cam, p.x, p.y, 260)) return;
  ctx.save();
  ctx.translate(p.x - cam.x, p.y - cam.y);
  ctx.rotate(p.angle);
  const cols = 8, rows = 3, cw = TRACK_WIDTH / cols, ch = 15;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 ? "#14181f" : "#ffffff";
      ctx.fillRect(-ch * rows / 2 + r * ch, -TRACK_WIDTH / 2 + c * cw, ch, cw);
    }
  }
  ctx.restore();
  // Start gantry banner.
  const a = pointAt(0, -TRACK_WIDTH / 2 - 34);
  const b = pointAt(0, TRACK_WIDTH / 2 + 34);
  ctx.strokeStyle = "#22303f";
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(a.x - cam.x, a.y - cam.y);
  ctx.lineTo(b.x - cam.x, b.y - cam.y);
  ctx.stroke();
  const mid = pointAt(0, 0);
  ctx.save();
  ctx.translate(mid.x - cam.x, mid.y - cam.y);
  ctx.rotate(mid.angle + Math.PI / 2);
  ctx.fillStyle = "#ff5a3c";
  roundRect(ctx, -150, -21, 300, 42, 9);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.font = '900 27px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("★ START · FINISH ★", 0, 2);
  ctx.restore();
}

function drawGridSlots(ctx, cam) {
  ctx.strokeStyle = "rgba(255,255,255,0.75)";
  ctx.lineWidth = 4;
  for (let i = 0; i < 8; i++) {
    const row = Math.floor(i / 2);
    const col = i % 2 === 0 ? -42 : 42;
    const p = pointAt(N - (26 + row * 17), col);
    if (!onScreen(cam, p.x, p.y)) continue;
    ctx.save();
    ctx.translate(p.x - cam.x, p.y - cam.y);
    ctx.rotate(p.angle);
    ctx.strokeRect(-30, -24, 60, 48);
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.font = '900 20px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = "center";
    ctx.fillText(String(i + 1), 0, -32);
    ctx.restore();
  }
}

function drawBoostPads(ctx, cam, time) {
  for (const pad of BOOST_PADS) {
    if (!onScreen(cam, pad.x, pad.y)) continue;
    ctx.save();
    ctx.translate(pad.x - cam.x, pad.y - cam.y);
    ctx.rotate(pad.angle);
    const pulse = 0.75 + Math.sin(time * 6) * 0.25;
    ctx.fillStyle = `rgba(20,60,90,${0.55 * pulse})`;
    roundRect(ctx, -34, -58, 68, 116, 10);
    ctx.fill();
    ctx.strokeStyle = "#4dd8ff";
    ctx.lineWidth = 6;
    ctx.lineCap = "round";
    for (let k = -1; k <= 1; k++) {
      ctx.beginPath();
      ctx.moveTo(-16 + k * 18, -38);
      ctx.lineTo(8 + k * 18, 0);
      ctx.lineTo(-16 + k * 18, 38);
      ctx.stroke();
    }
    ctx.fillStyle = "#bdf3ff";
    ctx.font = '900 17px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = "center";
    ctx.fillText("BOOST", 0, 76);
    ctx.restore();
  }
}

function drawItemBoxes(ctx, race, cam, time) {
  for (const box of race.boxes) {
    if (!box.active || !onScreen(cam, box.x, box.y)) continue;
    const bob = Math.sin(time * 3.2 + box.phase) * 5;
    const x = box.x - cam.x, y = box.y - cam.y + bob;
    const glow = ctx.createRadialGradient(x, y, 4, x, y, 46);
    glow.addColorStop(0, "rgba(255,210,60,0.75)");
    glow.addColorStop(1, "rgba(255,210,60,0)");
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(x, y, 46, 0, Math.PI * 2); ctx.fill();
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(time * 2.4 + box.phase) * 0.22);
    const grad = ctx.createLinearGradient(-21, -21, 21, 21);
    grad.addColorStop(0, "#ffe95e");
    grad.addColorStop(0.55, "#ffb020");
    grad.addColorStop(1, "#ff7a1a");
    ctx.fillStyle = grad;
    roundRect(ctx, -22, -22, 44, 44, 10);
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#ffffff";
    ctx.stroke();
    ctx.fillStyle = "#7a3b00";
    ctx.font = '900 32px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("?", 0, 2);
    ctx.restore();
    ctx.fillStyle = "rgba(6,40,54,0.85)";
    ctx.font = '900 13px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = "center";
    ctx.fillText("ITEM", x, y + 38);
  }
}

function drawShortcutSign(ctx, cam, time) {
  const x = SHORTCUT.ax + 238, y = SHORTCUT.ay - 96;
  if (!onScreen(cam, x, y, 240)) return;
  ctx.save();
  ctx.translate(x - cam.x, y - cam.y);
  ctx.fillStyle = "#6b4a26";
  ctx.fillRect(-5, 8, 10, 52);
  ctx.rotate(Math.sin(time * 2) * 0.03);
  ctx.fillStyle = "#ffb020";
  roundRect(ctx, -104, -34, 208, 48, 10);
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#7a3b00";
  ctx.stroke();
  ctx.fillStyle = "#4a2400";
  ctx.font = '900 27px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("SHORTCUT ↓", 0, -9);
  ctx.restore();
  // Cones marking the dirt entry.
  for (let i = 0; i < 4; i++) {
    const cx = SHORTCUT.ax - 40 + i * 28, cy = SHORTCUT.ay + 66;
    if (!onScreen(cam, cx, cy)) continue;
    ctx.fillStyle = "#ff6a1a";
    ctx.beginPath();
    ctx.moveTo(cx - cam.x, cy - cam.y - 16);
    ctx.lineTo(cx - cam.x - 10, cy - cam.y + 10);
    ctx.lineTo(cx - cam.x + 10, cy - cam.y + 10);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(cx - cam.x - 6, cy - cam.y - 2, 12, 5);
  }
}

function drawStandsAndTents(ctx, cam, time) {
  for (const stand of STANDS) {
    if (!onScreen(cam, stand.x, stand.y, 420)) continue;
    const x = stand.x - cam.x, y = stand.y - cam.y;
    ctx.fillStyle = "rgba(0,0,0,0.18)";
    roundRect(ctx, x - stand.w / 2 + 8, y - 44, stand.w, 104, 12); ctx.fill();
    ctx.fillStyle = "#e8eef4";
    roundRect(ctx, x - stand.w / 2, y - 52, stand.w, 104, 12); ctx.fill();
    // Crowd: rows of coloured dots that bounce.
    const cols = ["#ff5a3c", "#ffd23c", "#14b8c4", "#e83e8c", "#58c93c", "#ffffff"];
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < stand.w / 22; c++) {
        const bounce = Math.abs(Math.sin(time * 4 + c * 0.9 + r)) * 4;
        ctx.fillStyle = cols[(c + r * 2) % cols.length];
        ctx.beginPath();
        ctx.arc(x - stand.w / 2 + 16 + c * 22, y - 30 + r * 19 - bounce, 7, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.fillStyle = "#0b3b4d";
    roundRect(ctx, x - stand.w / 2, y - 86, stand.w, 36, 8); ctx.fill();
    ctx.fillStyle = "#ffd23c";
    ctx.font = '900 24px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(stand.label, x, y - 67);
  }
  for (const tent of TENTS) {
    if (!onScreen(cam, tent.x, tent.y, 220)) continue;
    const x = tent.x - cam.x, y = tent.y - cam.y;
    ctx.fillStyle = "rgba(0,0,0,0.16)";
    ctx.beginPath(); ctx.ellipse(x + 8, y + 34, 66, 16, 0, 0, Math.PI * 2); ctx.fill();
    for (let s = 0; s < 6; s++) {
      ctx.fillStyle = s % 2 ? "#ffffff" : tent.c;
      ctx.beginPath();
      ctx.moveTo(x, y - 58);
      ctx.lineTo(x - 66 + s * 22, y + 32);
      ctx.lineTo(x - 44 + s * 22, y + 32);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = tent.c;
    ctx.beginPath(); ctx.arc(x, y - 62, 8, 0, Math.PI * 2); ctx.fill();
  }
}

function drawTrees(ctx, cam) {
  for (const tree of TREES) {
    if (!onScreen(cam, tree.x, tree.y, 120)) continue;
    const x = tree.x - cam.x, y = tree.y - cam.y;
    ctx.fillStyle = "rgba(0,0,0,0.20)";
    ctx.beginPath();
    ctx.ellipse(x + tree.r * 0.45, y + tree.r * 0.5, tree.r * 0.95, tree.r * 0.5, 0.4, 0, Math.PI * 2);
    ctx.fill();
    if (tree.palm) {
      ctx.strokeStyle = "#8a5a33";
      ctx.lineWidth = 8;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x, y + tree.r * 0.7);
      ctx.quadraticCurveTo(x + 6, y, x + 14, y - tree.r * 0.55);
      ctx.stroke();
      ctx.strokeStyle = tree.hue < 0.5 ? "#1f8a3d" : "#27a34a";
      ctx.lineWidth = 7;
      for (let f = 0; f < 7; f++) {
        const a = (f / 7) * Math.PI * 2 + tree.hue * 3;
        ctx.beginPath();
        ctx.moveTo(x + 14, y - tree.r * 0.55);
        ctx.quadraticCurveTo(
          x + 14 + Math.cos(a) * tree.r * 0.75, y - tree.r * 0.55 + Math.sin(a) * tree.r * 0.4 - 12,
          x + 14 + Math.cos(a) * tree.r * 1.15, y - tree.r * 0.55 + Math.sin(a) * tree.r * 0.62 + 10);
        ctx.stroke();
      }
      ctx.fillStyle = "#6b4a26";
      ctx.beginPath(); ctx.arc(x + 8, y - tree.r * 0.45, 6, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x + 20, y - tree.r * 0.45, 6, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = "#6b4a26";
      ctx.fillRect(x - 5, y, 10, tree.r * 0.55);
      const greens = ["#1f8a3d", "#27a34a", "#35b558"];
      for (let c = 0; c < 4; c++) {
        ctx.fillStyle = greens[c % greens.length];
        ctx.beginPath();
        ctx.arc(x + Math.cos(c * 1.9 + tree.hue * 4) * tree.r * 0.42,
          y - tree.r * 0.35 + Math.sin(c * 1.9) * tree.r * 0.3,
          tree.r * (0.55 + (c % 2) * 0.18), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = "rgba(255,210,60,0.8)";
      for (let f = 0; f < 4; f++) {
        ctx.beginPath();
        ctx.arc(x + Math.cos(f * 2.4 + tree.hue * 9) * tree.r * 0.55,
          y - tree.r * 0.35 + Math.sin(f * 2.4) * tree.r * 0.45, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function drawPeelsAndProjectiles(ctx, race, cam, time) {
  for (const peel of race.peels) {
    if (!onScreen(cam, peel.x, peel.y)) continue;
    const x = peel.x - cam.x, y = peel.y - cam.y;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(time * 3 + peel.x) * 0.4);
    ctx.fillStyle = "#ffe95e";
    for (let s = -1; s <= 1; s++) {
      ctx.beginPath();
      ctx.ellipse(s * 11, 4, 8, 17, s * 0.65, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#ff9e2c";
    ctx.beginPath(); ctx.arc(0, -6, 8, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  for (const p of race.projectiles) {
    if (!onScreen(cam, p.x, p.y)) continue;
    const x = p.x - cam.x, y = p.y - cam.y;
    if (p.kind === "comet") {
      const glow = ctx.createRadialGradient(x, y, 2, x, y, 40);
      glow.addColorStop(0, "rgba(255,220,120,0.95)");
      glow.addColorStop(1, "rgba(255,122,26,0)");
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(x, y, 40, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffb020";
      ctx.beginPath(); ctx.arc(x, y, 15, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ff7a1a";
      ctx.beginPath(); ctx.arc(x - 4, y - 4, 8, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#1f8a3d";
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(x + 8, y - 10); ctx.quadraticCurveTo(x + 20, y - 22, x + 28, y - 18); ctx.stroke();
    } else {
      ctx.fillStyle = "rgba(0,0,0,0.2)";
      ctx.beginPath(); ctx.ellipse(x + 5, y + 10, 14, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#7a4a26";
      ctx.beginPath(); ctx.arc(x, y, 15, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#9a6536";
      ctx.beginPath(); ctx.arc(x - 5, y - 5, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#4a2c14";
      for (const [ox, oy] of [[-4, -3], [5, -5], [1, 5]]) {
        ctx.beginPath(); ctx.arc(x + ox, y + oy, 2.6, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
