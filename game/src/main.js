// Papaya Coast Kart GP — entry point and race director.
// States: menu -> countdown -> race -> results, with pause. Owns the
// camera, player controls (keyboard + mouse buttons), lap/finish
// bookkeeping, banners, and the deterministic screenshot poses
// (?shot=cover|grid|item|finish), which are real renders of this code.

import { VIEW_W, VIEW_H, TOTAL_LAPS } from "./config.js";
import { N, pointAt, freshItemBoxes, SHORTCUT } from "./track.js";
import { makeKart, driveKart, collideKarts, rankKarts } from "./karts.js";
import { updateBoxes, updateProjectiles, updateBoostPads, useItem } from "./items.js";
import { makeAi, aiControl } from "./ai.js";
import { drawWorld } from "./render-track.js";
import { drawKart } from "./render-karts.js";
import { drawHud, drawCountdown, drawMenu, drawResults, START_BTN, AGAIN_BTN, DRIFT_BTN, ITEM_BTN } from "./hud.js";
import { updateEffects, burst, floater, drawEffects } from "./effects.js";
import { attachInput, consumeClick, keyDown, pressedOnce, pointer } from "./input.js";
import { ensureAudio, setEngine, sfx, updateMusic } from "./audio.js";

const canvas = document.getElementById("game");
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext("2d");
const status = document.getElementById("status");

attachInput(canvas, (e) => {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - rect.left) / rect.width * VIEW_W,
    y: (e.clientY - rect.top) / rect.height * VIEW_H,
  };
});
window.addEventListener("pointerdown", ensureAudio);
window.addEventListener("keydown", ensureAudio);

function freshRace() {
  const karts = [];
  for (let i = 0; i < 8; i++) {
    const kart = makeKart(i);
    kart.baseSkill = kart.skill;
    if (i > 0) kart.ai = makeAi(i);
    karts.push(kart);
  }
  return {
    state: "menu", karts, boxes: freshItemBoxes(),
    projectiles: [], peels: [], particles: [], floaters: [],
    time: 0, countdownT: 0, banner: "", bannerT: 0,
    cam: { x: 0, y: 0 }, finishDelay: 0, lastCountBeep: 9,
    playerLapSeen: 1, paused: false,
  };
}

let race = freshRace();
const params = new URLSearchParams(location.search);
const shot = params.get("shot");

function setBanner(text, seconds = 2.2) {
  race.banner = text;
  race.bannerT = seconds;
}

function startCountdown() {
  const keepCam = race.cam;
  race = freshRace();
  race.cam = keepCam;
  race.state = "countdown";
  race.countdownT = 3.2;
  race.lastCountBeep = 9;
  status.textContent = "Race starting. Three laps, eight karts.";
}

function playerControl() {
  let throttle = 0, steer = 0;
  if (keyDown("ArrowUp", "KeyW")) throttle = 1;
  if (keyDown("ArrowDown", "KeyS")) throttle = -1;
  if (keyDown("ArrowLeft", "KeyA")) steer = -1;
  if (keyDown("ArrowRight", "KeyD")) steer = 1;
  let drift = keyDown("ShiftLeft", "ShiftRight");
  // Mouse driving: hold to accelerate, steer by which side you hold;
  // the on-screen DRIFT button drifts instead of steering.
  if (pointer.down) {
    if (inRect(pointer, DRIFT_BTN)) { drift = true; throttle = 1; }
    else if (!inRect(pointer, ITEM_BTN)) {
      throttle = 1;
      if (pointer.x < VIEW_W * 0.38) steer = -1;
      else if (pointer.x > VIEW_W * 0.62) steer = 1;
    }
  }
  return { throttle, steer, drift };
}

const inRect = (p, r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;

function stepRace(dt) {
  const player = race.karts[0];
  race.time += dt;

  for (const kart of race.karts) {
    let control;
    if (kart.i === 0 && race.state === "race") control = playerControl();
    else {
      if (!kart.ai) kart.ai = makeAi(1);
      control = aiControl(race, kart, dt);
    }
    driveKart(race, kart, control, dt);
  }
  collideKarts(race);
  updateBoxes(race, dt);
  updateProjectiles(race, dt);
  updateBoostPads(race);
  rankKarts(race);
  updateEffects(race, dt);
  if (race.bannerT > 0) race.bannerT -= dt;

  // Lap announcements and wrong-way warning for the player.
  if (player.lap > race.playerLapSeen && race.state === "race") {
    race.playerLapSeen = player.lap;
    setBanner(player.lap === TOTAL_LAPS ? "🏁 FINAL LAP!" : `LAP ${player.lap}`);
    sfx.lap();
  }
  const tangent = pointAt(player.idxFloat, 0).angle;
  const headingDot = Math.cos(player.angle - tangent);
  if (race.state === "race" && headingDot < -0.55 && player.speed > 90 && race.bannerT <= 0) {
    setBanner("⚠ WRONG WAY!", 1.1);
  }

  // Finishes.
  for (const kart of race.karts) {
    if (!kart.finished && kart.progress >= TOTAL_LAPS * N) {
      kart.finished = true;
      kart.finishTime = race.time;
      burst(race, kart.x, kart.y, ["#ff5a3c", "#ffd23c", "#14b8c4", "#58c93c"], 42, 300, 7);
      if (kart.i === 0 && race.state === "race") {
        setBanner(kart.position === 1 ? "🏆 FINISH — 1st!" : "🏁 FINISH!", 2.6);
        sfx.fanfare();
        race.finishDelay = 2.0;
      }
    }
  }
  if (race.finishDelay > 0) {
    race.finishDelay -= dt;
    if (race.finishDelay <= 0) {
      race.state = "results";
      status.textContent = `Finished ${player.position} of 8.`;
    }
  }
}

function updateCamera(dt) {
  const player = race.karts[0];
  let tx, ty;
  if (race.state === "countdown") {
    const p = pointAt(N - 46, 0);
    tx = p.x; ty = p.y;
  } else {
    tx = player.x + player.vx * 0.34;
    ty = player.y + player.vy * 0.34;
  }
  const k = Math.min(1, dt * 4.2);
  race.cam.x += (tx - VIEW_W / 2 - race.cam.x) * k;
  race.cam.y += (ty - VIEW_H / 2 - race.cam.y) * k;
}

function handleClicks() {
  const click = consumeClick();
  if (!click) return;
  ensureAudio();
  if (race.state === "menu" && inRect(click, START_BTN)) {
    sfx.click();
    startCountdown();
  } else if (race.state === "results" && inRect(click, AGAIN_BTN)) {
    sfx.click();
    startCountdown();
  } else if (race.state === "race" && inRect(click, ITEM_BTN)) {
    useItem(race, race.karts[0]);
  }
}

let last = performance.now();
let simTime = 0;
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  simTime += dt;
  const time = shot ? 12.3 : simTime;

  handleClicks();
  if (pressedOnce("Enter") && race.state === "menu") startCountdown();
  if (pressedOnce("Enter") && race.state === "results") startCountdown();
  if ((pressedOnce("KeyP") || pressedOnce("Escape")) &&
      (race.state === "race" || race.state === "countdown")) {
    race.paused = !race.paused;
  }
  if (race.state === "race" && !race.paused &&
      (pressedOnce("Space") || pressedOnce("KeyE"))) {
    useItem(race, race.karts[0]);
  }

  if (!shot && !race.paused) {
    if (race.state === "countdown") {
      race.countdownT -= dt;
      const beep = Math.ceil(race.countdownT - 0.8);
      if (beep !== race.lastCountBeep && beep >= 0 && beep <= 3) {
        race.lastCountBeep = beep;
        sfx.countdown(beep === 0);
      }
      updateEffects(race, dt);
      if (race.countdownT <= 0) {
        race.state = "race";
        setBanner("GO!", 1.0);
        status.textContent = "Go! Lap 1 of 3.";
      }
    } else if (race.state === "race" || race.state === "results") {
      const steps = 2;
      for (let s = 0; s < steps; s++) stepRace(dt / steps);
    }
    updateCamera(dt);
    updateMusic(dt, race.state !== "menu");
    const player = race.karts[0];
    setEngine(Math.min(1, Math.abs(player.speed) / 460),
      race.state === "race" || race.state === "countdown");
  }

  render(time);
}

function render(time) {
  if (race.state === "menu") {
    drawMenu(ctx, race, time);
    return;
  }
  drawWorld(ctx, race, race.cam, time);
  const sorted = [...race.karts].sort((a, b) => a.y - b.y);
  for (const kart of sorted) drawKart(ctx, kart, race.cam, time);
  drawEffects(ctx, race, race.cam);
  drawHud(ctx, race, time);
  if (race.state === "countdown") drawCountdown(ctx, race);
  if (race.state === "results") drawResults(ctx, race, time);
  if (race.paused) {
    ctx.fillStyle = "rgba(6,40,54,0.55)";
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.font = '900 64px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffffff";
    ctx.fillText("PAUSED", VIEW_W / 2, VIEW_H / 2 - 10);
    ctx.font = '700 24px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText("press P to keep racing", VIEW_W / 2, VIEW_H / 2 + 40);
  }
}

// --- Deterministic screenshot poses: real game state, real rendering. ---
function place(kart, idxFloat, lateral, lapBase, speed = 300) {
  const p = pointAt(idxFloat, lateral);
  kart.x = p.x; kart.y = p.y; kart.angle = p.angle;
  kart.vx = Math.cos(p.angle) * speed;
  kart.vy = Math.sin(p.angle) * speed;
  kart.speed = speed;
  kart.idxFloat = ((idxFloat % N) + N) % N;
  kart.progress = lapBase * N + kart.idxFloat;
  kart.lap = Math.min(TOTAL_LAPS, lapBase + 1);
}

function setupShot(name) {
  race = freshRace();
  const ks = race.karts;
  if (name === "grid") {
    race.state = "countdown";
    race.countdownT = 2.0;
    race.time = 0;
    const p = pointAt(N - 46, 0);
    race.cam = { x: p.x - VIEW_W / 2, y: p.y - VIEW_H / 2 };
  } else if (name === "cover") {
    race.state = "race";
    race.time = 41.27;
    // Mid-pack battle on lap 2 down the start straight: boost pad at
    // index 88 under the leaders, item boxes waiting ahead at index 120.
    place(ks[1], 94, -34, 1, 322);            // MANGO leads
    place(ks[2], 87, 38, 1, 318);             // LAGOON second
    place(ks[0], 79, -8, 1, 336);             // YOU third, boosting
    place(ks[3], 72, 46, 1, 310);
    place(ks[4], 65, -50, 1, 306);
    place(ks[5], 58, 16, 1, 300);
    place(ks[6], 51, -28, 1, 296);
    place(ks[7], 44, 52, 1, 290);
    ks[0].boostT = 1.2;
    ks[0].item = "chili";
    ks[1].item = "peel";
    ks[3].roulette = 0.5;
    race.peels.push({ owner: 2, armT: 0, x: ks[2].x - 70, y: ks[2].y + 46 });
    const cp = pointAt(90, 8);
    race.projectiles.push({ kind: "coconut", owner: 4, t: 0.4, x: cp.x, y: cp.y, vx: 300, vy: 40 });
    floater(race, ks[0].x - 30, ks[0].y - 118, "DRIFT BOOST!", "#ffd23c", 36);
    race.floaters[race.floaters.length - 1].life = 0.4;
    for (let i = 0; i < 26; i++) {
      race.particles.push({
        x: ks[0].x - Math.cos(ks[0].angle) * (26 + i * 3) + (Math.random() - 0.5) * 22,
        y: ks[0].y - Math.sin(ks[0].angle) * (26 + i * 3) + (Math.random() - 0.5) * 22,
        vx: 0, vy: 0, life: i * 0.012, maxLife: 0.5, size: 7,
        color: i % 2 ? "#ff8a2a" : "#ffd23c",
      });
    }
    race.cam = { x: ks[0].x + 150 - VIEW_W / 2, y: ks[0].y + 95 - VIEW_H / 2 };
  } else if (name === "item") {
    race.state = "race";
    race.time = 78.54;
    const entry = SHORTCUT.entryIndex;
    place(ks[2], entry + 16, 30, 2, 318);
    place(ks[0], entry - 12, -18, 2, 330);
    place(ks[1], entry - 30, 42, 2, 312);
    place(ks[4], entry - 48, -44, 2, 304);
    place(ks[5], entry - 64, 22, 2, 298);
    place(ks[3], entry - 80, -16, 2, 292);
    place(ks[6], entry - 96, 48, 2, 288);
    place(ks[7], entry - 112, -38, 2, 282);
    ks[0].drifting = true;
    ks[0].driftDir = 1;
    ks[0].driftCharge = 1.05;
    ks[0].angle += 0.42;
    ks[0].item = "comet";
    ks[0].boostT = 0;
    floater(race, ks[0].x - 40, ks[0].y - 138, "+ PAPAYA COMET", "#ffd23c", 34);
    race.floaters[race.floaters.length - 1].life = 0.4;
    for (let i = 0; i < 30; i++) {
      race.particles.push({
        x: ks[0].x - 20 + (Math.random() - 0.5) * 64,
        y: ks[0].y + 16 + (Math.random() - 0.5) * 40,
        vx: 0, vy: 0, life: i * 0.01, maxLife: 0.45, size: 5,
        color: i % 3 ? "#ffd23c" : "#4dd8ff",
      });
    }
    race.cam = { x: ks[0].x + 170 - VIEW_W / 2, y: ks[0].y + 110 - VIEW_H / 2 };
  } else if (name === "finish") {
    race.state = "results";
    race.time = 96.18;
    place(ks[0], 14, -10, 3, 330);
    place(ks[1], 6, 36, 3, 318);
    place(ks[3], 796, -40, 2, 312);
    place(ks[2], 788, 28, 2, 308);
    place(ks[4], 778, -18, 2, 300);
    place(ks[5], 766, 44, 2, 294);
    place(ks[6], 754, -46, 2, 288);
    place(ks[7], 742, 16, 2, 282);
    ks[0].finished = true; ks[0].finishTime = 94.62;
    ks[1].finished = true; ks[1].finishTime = 95.87;
    ks[0].boostT = 0.8;
    race.cam = { x: ks[0].x - VIEW_W / 2, y: ks[0].y + 40 - VIEW_H / 2 };
  }
  rankKarts(race);
  if (name === "finish") {
    // Results table order: finishers first by time, then by progress.
    ks[0].position = 1; ks[1].position = 2;
  }
}

if (shot) setupShot(shot);
else {
  const p = pointAt(N - 46, 0);
  race.cam = { x: p.x - VIEW_W / 2, y: p.y - VIEW_H / 2 };
}

// Small handle for automated playtests; harmless in normal play.
window.__papaya = {
  get race() { return race; },
  start: startCountdown,
  track: { pointAt, N },
};

requestAnimationFrame(frame);
