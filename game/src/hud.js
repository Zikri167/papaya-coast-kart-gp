// HUD and screens: lap counter and race clock, big position readout,
// live standings, minimap with every kart plotted, speedometer, the
// item slot, drift-charge meter, clickable DRIFT / ITEM buttons, plus
// the menu, countdown and results screens.

import { VIEW_W, VIEW_H, TOTAL_LAPS, ITEMS, CONTROLS_LINE, RACERS } from "./config.js";
import { CENTER, N, SHORTCUT, BOUNDS } from "./track.js";
import { roundRect } from "./render-track.js";
import { drawItemIcon, drawKart } from "./render-karts.js";

export const START_BTN = { x: VIEW_W / 2 - 190, y: 486, w: 380, h: 76 };
export const AGAIN_BTN = { x: VIEW_W / 2 - 170, y: 588, w: 340, h: 64 };
export const DRIFT_BTN = { x: 972, y: 452, w: 138, h: 60 };
export const ITEM_BTN = { x: 1124, y: 452, w: 138, h: 60 };

export const fmtTime = (t) => {
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, "0")}`;
};
const ordinal = (n) => ["1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th"][n - 1] || `${n}th`;

function panel(ctx, x, y, w, h, alpha = 0.78) {
  ctx.fillStyle = `rgba(6,40,54,${alpha})`;
  roundRect(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = "rgba(255,255,255,0.35)";
  ctx.stroke();
}

function text(ctx, str, x, y, size, color = "#ffffff", align = "left", weight = 900) {
  ctx.font = `${weight} ${size}px "Trebuchet MS", Verdana, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

export function drawMinimap(ctx, race, x, y, w, h, big = false) {
  panel(ctx, x, y, w, h, big ? 0.55 : 0.72);
  const sx = (wx) => x + 14 + (wx - BOUNDS.minX) / (BOUNDS.maxX - BOUNDS.minX) * (w - 28);
  const sy = (wy) => y + 14 + (wy - BOUNDS.minY) / (BOUNDS.maxY - BOUNDS.minY) * (h - 28);
  // Shortcut first, under the road.
  ctx.strokeStyle = "#e0aa5e";
  ctx.lineWidth = big ? 7 : 4;
  ctx.setLineDash([7, 6]);
  ctx.beginPath();
  ctx.moveTo(sx(SHORTCUT.ax), sy(SHORTCUT.ay));
  ctx.lineTo(sx(SHORTCUT.bx), sy(SHORTCUT.by));
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = big ? 13 : 8;
  ctx.lineJoin = "round";
  ctx.beginPath();
  for (let i = 0; i <= N; i += 4) {
    const p = CENTER[i % N];
    if (i === 0) ctx.moveTo(sx(p[0]), sy(p[1])); else ctx.lineTo(sx(p[0]), sy(p[1]));
  }
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = "#3d4457";
  ctx.lineWidth = big ? 8 : 5;
  ctx.stroke();
  // Start line tick.
  ctx.fillStyle = "#ffd23c";
  ctx.beginPath(); ctx.arc(sx(CENTER[0][0]), sy(CENTER[0][1]), big ? 7 : 5, 0, Math.PI * 2); ctx.fill();
  if (race) {
    for (const kart of race.karts) {
      ctx.fillStyle = kart.body;
      ctx.beginPath();
      ctx.arc(sx(kart.x), sy(kart.y), kart.i === 0 ? 8 : 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = kart.i === 0 ? "#ffffff" : "rgba(6,40,54,0.8)";
      ctx.stroke();
    }
  }
  text(ctx, "PAPAYA COAST", x + w / 2, y + h - 13, big ? 17 : 12, "#bdf3ff", "center");
}

export function drawHud(ctx, race, time) {
  const player = race.karts[0];

  // Lap counter + clock, top-left.
  panel(ctx, 18, 16, 252, 96);
  text(ctx, `LAP ${player.lap}/${TOTAL_LAPS}`, 38, 48, 42, "#ffd23c");
  text(ctx, `TIME ${fmtTime(race.time)}`, 38, 88, 22, "#bdf3ff");
  if (player.lap === TOTAL_LAPS && race.state === "race") {
    panel(ctx, VIEW_W / 2 - 110, 16, 220, 44, 0.78);
    text(ctx, "🏁 FINAL LAP!", VIEW_W / 2, 39, 24, "#ff8a2a", "center");
  }

  // Position, top-right, huge.
  panel(ctx, VIEW_W - 218, 16, 200, 96);
  text(ctx, ordinal(player.position), VIEW_W - 118, 52, 56, "#ffffff", "center");
  text(ctx, `of ${race.karts.length} KARTS`, VIEW_W - 118, 92, 19, "#bdf3ff", "center");

  // Live standings under the lap panel.
  panel(ctx, 18, 124, 196, 8 * 27 + 16, 0.62);
  const sorted = [...race.karts].sort((a, b) => a.position - b.position);
  sorted.forEach((kart, i) => {
    const y = 124 + 24 + i * 27;
    ctx.fillStyle = kart.body;
    ctx.beginPath(); ctx.arc(44, y, 9, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = "#ffffff"; ctx.stroke();
    text(ctx, `${kart.position}`, 66, y, 19, "#ffffff", "center");
    text(ctx, kart.name, 84, y, 19, kart.i === 0 ? "#ffd23c" : "#ffffff");
    if (kart.finished) text(ctx, "✓", 192, y, 19, "#58c93c", "center");
  });

  // Minimap, bottom-left.
  drawMinimap(ctx, race, 18, VIEW_H - 212, 252, 196);

  // Clickable mouse buttons.
  for (const [btn, label, sub] of [
    [DRIFT_BTN, "DRIFT", "hold mouse"],
    [ITEM_BTN, "ITEM ▶", "click to use"],
  ]) {
    ctx.fillStyle = "rgba(6,40,54,0.66)";
    roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 14);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "rgba(255,210,60,0.8)";
    ctx.stroke();
    text(ctx, label, btn.x + btn.w / 2, btn.y + 24, 25, "#ffd23c", "center");
    text(ctx, sub, btn.x + btn.w / 2, btn.y + 46, 14, "#bdf3ff", "center", 700);
  }

  // Item slot + speedometer, bottom-right.
  panel(ctx, 972, 524, 290, 178);
  text(ctx, "ITEM", 992, 550, 19, "#bdf3ff");
  ctx.fillStyle = "rgba(255,255,255,0.12)";
  roundRect(ctx, 992, 566, 78, 78, 14);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = player.item ? "#ffd23c" : "rgba(255,255,255,0.3)";
  ctx.stroke();
  if (player.roulette > 0) {
    const kinds = Object.keys(ITEMS);
    drawItemIcon(ctx, kinds[Math.floor(time * 11) % kinds.length], 1031, 605, 58);
    text(ctx, "ROLLING…", 1090, 590, 24, "#ffffff");
  } else if (player.item) {
    drawItemIcon(ctx, player.item, 1031, 605, 60);
    text(ctx, ITEMS[player.item].label, 1086, 588,
      ITEMS[player.item].label.length > 12 ? 21 : 25, "#ffd23c");
    text(ctx, "SPACE / click ITEM", 1086, 618, 17, "#bdf3ff", "left", 700);
  } else {
    text(ctx, "?", 1031, 607, 44, "rgba(255,255,255,0.4)", "center");
    text(ctx, "grab a ? box!", 1086, 590, 22, "#ffffff");
    text(ctx, "boost · shot · peel", 1086, 618, 16, "#bdf3ff", "left", 700);
  }
  const kmh = Math.round(Math.abs(player.speed) * 0.42);
  text(ctx, `${kmh}`, 1246, 676, 38, "#ffffff", "right");
  text(ctx, "km/h", 1246, 700 - 4, 15, "#bdf3ff", "right", 700);
  // Speed bar.
  ctx.fillStyle = "rgba(255,255,255,0.15)";
  roundRect(ctx, 992, 664, 168, 16, 8); ctx.fill();
  ctx.fillStyle = player.boostT > 0 || player.kiteT > 0 ? "#ff8a2a" : "#4dd8ff";
  const frac = Math.min(1, Math.abs(player.speed) / 500);
  if (frac > 0.02) { roundRect(ctx, 992, 664, 168 * frac, 16, 8); ctx.fill(); }

  // Drift charge meter, bottom-centre.
  if (player.drifting || player.driftCharge > 0) {
    const w = 340, x = VIEW_W / 2 - w / 2, y = VIEW_H - 74;
    panel(ctx, x - 14, y - 30, w + 28, 62, 0.7);
    const charge = Math.min(1, player.driftCharge / 1.25);
    ctx.fillStyle = "rgba(255,255,255,0.15)";
    roundRect(ctx, x, y, w, 18, 9); ctx.fill();
    ctx.fillStyle = charge >= 1 ? "#4dd8ff" : charge > 0.52 ? "#ffd23c" : "#ffffff";
    if (charge > 0.02) { roundRect(ctx, x, y, w * charge, 18, 9); ctx.fill(); }
    text(ctx, charge > 0.52 ? "DRIFT BOOST READY — RELEASE!" : "DRIFTING…",
      VIEW_W / 2, y - 14, 21, charge > 0.52 ? "#ffd23c" : "#ffffff", "center");
  } else if ((player.boostT > 0 || player.kiteT > 0) && race.state === "race") {
    text(ctx, player.kiteT > 0 ? "★ GOLDEN KITE ★" : "★ BOOSTING ★",
      VIEW_W / 2, VIEW_H - 52, 30, "#ffd23c", "center");
  }

  // Race banner (FINAL LAP / WRONG WAY / etc).
  if (race.banner && race.bannerT > 0) {
    ctx.globalAlpha = Math.min(1, race.bannerT);
    text(ctx, race.banner, VIEW_W / 2, 150, 54, "#ffd23c", "center");
    ctx.globalAlpha = 1;
  }
}

export function drawCountdown(ctx, race) {
  const t = race.countdownT;
  const label = t > 2.4 ? "3" : t > 1.6 ? "2" : t > 0.8 ? "1" : "GO!";
  const frac = 1 - ((t - 0.8) % 0.8) / 0.8;
  ctx.save();
  ctx.translate(VIEW_W / 2, 238);
  const scale = label === "GO!" ? 1.25 : 1 + frac * 0.35;
  ctx.scale(scale, scale);
  ctx.font = '900 150px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineWidth = 16;
  ctx.strokeStyle = "rgba(6,40,54,0.92)";
  ctx.strokeText(label, 0, 0);
  ctx.fillStyle = label === "GO!" ? "#58c93c" : "#ffd23c";
  ctx.fillText(label, 0, 0);
  ctx.restore();
  panel(ctx, VIEW_W / 2 - 330, 356, 660, 52, 0.72);
  text(ctx, "3 LAPS · 8 KARTS · FIRST ACROSS THE LINE WINS", VIEW_W / 2, 383, 26, "#ffffff", "center");
}

export function drawMenu(ctx, race, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  sky.addColorStop(0, "#19a7ce");
  sky.addColorStop(0.55, "#7fd8e8");
  sky.addColorStop(0.78, "#f7e3a1");
  sky.addColorStop(1, "#3f9e4d");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Sun and clouds.
  ctx.fillStyle = "#ffe95e";
  ctx.beginPath(); ctx.arc(1130, 96, 52, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.92)";
  for (const [cx, cy, s] of [[180, 84, 1], [520, 56, 0.7], [880, 110, 0.85]]) {
    const drift = Math.sin(time * 0.24 + cx) * 16;
    for (const [ox, oy, r] of [[0, 0, 40], [42, 8, 30], [-44, 10, 28]]) {
      ctx.beginPath(); ctx.arc(cx + drift + ox * s, cy + oy * s, r * s, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Title.
  ctx.textAlign = "center";
  ctx.font = '900 92px "Trebuchet MS", Verdana, sans-serif';
  ctx.lineWidth = 14;
  ctx.strokeStyle = "rgba(6,40,54,0.9)";
  ctx.strokeText("PAPAYA COAST", VIEW_W / 2, 128);
  ctx.fillStyle = "#ffd23c";
  ctx.fillText("PAPAYA COAST", VIEW_W / 2, 128);
  ctx.font = '900 76px "Trebuchet MS", Verdana, sans-serif';
  ctx.strokeText("KART GRAND PRIX", VIEW_W / 2, 208);
  ctx.fillStyle = "#ff5a3c";
  ctx.fillText("KART GRAND PRIX", VIEW_W / 2, 208);
  text(ctx, "8 karts · 3 laps · items, drifts and a dirt shortcut — cross the line first!",
    VIEW_W / 2, 258, 25, "#06303f", "center");

  // Track map card, left; how-to card, right.
  drawMinimap(ctx, null, 64, 292, 300, 252, true);
  panel(ctx, 916, 292, 300, 252, 0.8);
  const groups = [
    ["? ITEM BOXES", "chili · coconut · peel · comet"],
    ["DRIFT = BOOST", "hold SHIFT, release for flames"],
    ["SHORTCUT ↓", "dirt chord cuts the hairpin"],
    ["COMEBACK KITE", "trailing? golden tailwind"],
  ];
  groups.forEach(([head, body], i) => {
    const y = 330 + i * 56;
    text(ctx, head, 940, y, 21, "#ffd23c");
    text(ctx, body, 940, y + 26, 17, "#ffffff", "left", 700);
  });

  // The grid of racers, parked across the bottom.
  RACERS.forEach((spec, i) => {
    const ghost = {
      i, name: spec.name, body: spec.body, trim: spec.trim, helmet: spec.helmet,
      x: 190 + i * 128, y: 664 + Math.sin(time * 3 + i) * 3,
      angle: -0.32, boostT: i === 0 ? 1 : 0, kiteT: 0, spinT: 0,
      drifting: false, driftDir: 0, item: null, roulette: 0,
    };
    drawKart(ctx, ghost, { x: 0, y: 0 }, time, 1.25);
  });

  // Start button.
  const pulse = 1 + Math.sin(time * 4) * 0.02;
  ctx.save();
  ctx.translate(VIEW_W / 2, START_BTN.y + START_BTN.h / 2);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = "#ff5a3c";
  roundRect(ctx, -START_BTN.w / 2, -START_BTN.h / 2, START_BTN.w, START_BTN.h, 20);
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = "#ffffff";
  ctx.stroke();
  text(ctx, "🏁 START RACE", 0, 2, 42, "#ffffff", "center");
  ctx.restore();
  text(ctx, CONTROLS_LINE, VIEW_W / 2, 584, 20, "#06303f", "center", 700);
  void race;
}

export function drawResults(ctx, race, time) {
  ctx.fillStyle = "rgba(6,40,54,0.55)";
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, VIEW_W / 2 - 330, 56, 660, 512, 0.9);
  const player = race.karts[0];
  const won = player.position === 1;
  text(ctx, won ? "🏆 YOU WIN!" : `FINISH — ${ordinal(player.position)}`,
    VIEW_W / 2, 112, 56, won ? "#ffd23c" : "#ffffff", "center");
  text(ctx, won ? "Papaya Coast champion!" : "So close — one more race?",
    VIEW_W / 2, 154, 23, "#bdf3ff", "center", 700);
  // Confetti rain.
  const cols = ["#ff5a3c", "#ffd23c", "#14b8c4", "#e83e8c", "#58c93c"];
  for (let i = 0; i < 70; i++) {
    const x = (i * 173 + Math.sin(time * 2 + i) * 22) % VIEW_W;
    const y = (i * 97 + time * 130) % VIEW_H;
    ctx.fillStyle = cols[i % cols.length];
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(time * 3 + i);
    ctx.fillRect(-6, -3, 12, 6);
    ctx.restore();
  }
  const sorted = [...race.karts].sort((a, b) => a.position - b.position);
  sorted.forEach((kart, i) => {
    const y = 204 + i * 42;
    if (kart.i === 0) {
      ctx.fillStyle = "rgba(255,210,60,0.22)";
      roundRect(ctx, VIEW_W / 2 - 300, y - 19, 600, 38, 10);
      ctx.fill();
    }
    text(ctx, ordinal(kart.position), VIEW_W / 2 - 268, y, 26,
      kart.position === 1 ? "#ffd23c" : "#ffffff");
    ctx.fillStyle = kart.body;
    ctx.beginPath(); ctx.arc(VIEW_W / 2 - 176, y, 13, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = "#ffffff"; ctx.stroke();
    text(ctx, kart.name, VIEW_W / 2 - 148, y, 26, kart.i === 0 ? "#ffd23c" : "#ffffff");
    text(ctx, kart.finished ? fmtTime(kart.finishTime) : "racing…",
      VIEW_W / 2 + 268, y, 24, "#bdf3ff", "right");
  });
  ctx.fillStyle = "#ff5a3c";
  roundRect(ctx, AGAIN_BTN.x, AGAIN_BTN.y, AGAIN_BTN.w, AGAIN_BTN.h, 18);
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#ffffff";
  ctx.stroke();
  text(ctx, "↻ RACE AGAIN", VIEW_W / 2, AGAIN_BTN.y + AGAIN_BTN.h / 2 + 1, 34, "#ffffff", "center");
}

export { ordinal };
