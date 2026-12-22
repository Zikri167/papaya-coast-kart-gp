// Items: glowing pickup boxes, the roulette that decides what you got
// (leaders get defensive gear, stragglers get comeback gear), and the
// projectiles / peels / boosts themselves. A hit spins a kart exactly
// once, then it is briefly untouchable so hits never chain unfairly.

import { ITEMS } from "./config.js";
import { BOOST_PADS } from "./track.js";
import { spinKart } from "./karts.js";
import { burst, floater } from "./effects.js";
import { sfx } from "./audio.js";

const KINDS = Object.keys(ITEMS);

export function rollItem(position) {
  const r = Math.random();
  if (position <= 2) return r < 0.5 ? "peel" : r < 0.85 ? "chili" : "coconut";
  if (position <= 5) return r < 0.38 ? "coconut" : r < 0.72 ? "chili" : r < 0.9 ? "peel" : "comet";
  return r < 0.4 ? "kite" : r < 0.78 ? "comet" : "chili"; // comeback gear
}

export function updateBoxes(race, dt) {
  for (const box of race.boxes) {
    if (!box.active) {
      box.respawn -= dt;
      if (box.respawn <= 0) box.active = true;
      continue;
    }
    for (const kart of race.karts) {
      if (kart.item || kart.roulette > 0 || kart.finished) continue;
      const dx = kart.x - box.x, dy = kart.y - box.y;
      if (dx * dx + dy * dy < 40 * 40) {
        box.active = false;
        box.respawn = 6;
        kart.roulette = 0.85;
        kart.rouletteKind = rollItem(kart.position);
        burst(race, box.x, box.y, ["#ffd23c", "#ffffff", "#4dd8ff"], 14, 150, 5);
        if (kart.i === 0) sfx.pickup();
        break;
      }
    }
  }
  for (const kart of race.karts) {
    if (kart.roulette > 0) {
      kart.roulette -= dt;
      if (kart.i === 0 && Math.random() < 0.35) sfx.roulette();
      if (kart.roulette <= 0) {
        kart.item = kart.rouletteKind;
        kart.rouletteKind = null;
        kart.itemDelay = 0.8 + Math.random() * 2.2;
        floater(race, kart.x, kart.y - 58, `+ ${ITEMS[kart.item].label}`,
          kart.i === 0 ? "#ffd23c" : "#ffffff", kart.i === 0 ? 32 : 24);
      }
    }
  }
}

export function useItem(race, kart) {
  if (!kart.item || kart.spinT > 0) return false;
  const kind = kart.item;
  kart.item = null;
  const fx = Math.cos(kart.angle), fy = Math.sin(kart.angle);
  if (kind === "chili") {
    kart.boostT = Math.max(kart.boostT, 1.7);
    kart.boostKind = "chili";
    floater(race, kart.x, kart.y - 56, "CHILI BOOST!", "#ff8a2a", 30);
    if (kart.i === 0) sfx.boost();
  } else if (kind === "kite") {
    kart.kiteT = 3.2;
    floater(race, kart.x, kart.y - 56, "GOLDEN KITE!", "#ffe95e", 32);
    burst(race, kart.x, kart.y, ["#ffe95e", "#ffffff"], 22, 200, 6);
    if (kart.i === 0) sfx.boost();
  } else if (kind === "coconut") {
    race.projectiles.push({
      kind, owner: kart.i, t: 0,
      x: kart.x + fx * 34, y: kart.y + fy * 34,
      vx: fx * 560 + kart.vx * 0.4, vy: fy * 560 + kart.vy * 0.4,
    });
    floater(race, kart.x, kart.y - 56, "COCONUT SHOT!", "#e8c39a", 28);
    if (kart.i === 0) sfx.fire();
  } else if (kind === "comet") {
    // Homes on the kart directly ahead in the standings.
    const ahead = race.karts
      .filter((k) => k.i !== kart.i && !k.finished && k.progress > kart.progress)
      .sort((a, b) => a.progress - b.progress)[0];
    race.projectiles.push({
      kind, owner: kart.i, t: 0, target: ahead ? ahead.i : -1,
      x: kart.x + fx * 34, y: kart.y + fy * 34,
      vx: fx * 430, vy: fy * 430,
    });
    floater(race, kart.x, kart.y - 56, "PAPAYA COMET!", "#ffb020", 30);
    if (kart.i === 0) sfx.fire();
  } else if (kind === "peel") {
    race.peels.push({
      owner: kart.i, armT: 0.7,
      x: kart.x - fx * 36, y: kart.y - fy * 36,
    });
    floater(race, kart.x, kart.y - 56, "PEEL DROPPED", "#ffe95e", 26);
  }
  return true;
}

export function updateProjectiles(race, dt) {
  for (const p of race.projectiles) {
    p.t += dt;
    if (p.kind === "comet" && p.target >= 0) {
      const target = race.karts[p.target];
      if (target && !target.finished) {
        const want = Math.atan2(target.y - p.y, target.x - p.x);
        const cur = Math.atan2(p.vy, p.vx);
        let diff = want - cur;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const turn = Math.max(-3.4 * dt, Math.min(3.4 * dt, diff));
        const speed = Math.min(620, Math.hypot(p.vx, p.vy) + 260 * dt);
        p.vx = Math.cos(cur + turn) * speed;
        p.vy = Math.sin(cur + turn) * speed;
      }
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (Math.random() < 0.7) {
      race.particles.push({
        x: p.x, y: p.y, vx: 0, vy: 0, life: 0, maxLife: 0.3,
        size: p.kind === "comet" ? 7 : 4,
        color: p.kind === "comet" ? "#ffb020" : "#e8c39a",
      });
    }
    for (const kart of race.karts) {
      if (kart.i === p.owner || kart.finished) continue;
      const dx = kart.x - p.x, dy = kart.y - p.y;
      if (dx * dx + dy * dy < 34 * 34) {
        if (spinKart(race, kart)) {
          burst(race, kart.x, kart.y, ["#ffffff", "#ffd23c", "#ff6b6b"], 20, 220, 6);
        }
        p.t = 99; // consumed
        break;
      }
    }
  }
  race.projectiles = race.projectiles.filter((p) => p.t < 4.5);

  for (const peel of race.peels) {
    if (peel.armT > 0) peel.armT -= dt;
    if (peel.armT > 0) continue;
    for (const kart of race.karts) {
      if (kart.finished) continue;
      const dx = kart.x - peel.x, dy = kart.y - peel.y;
      if (dx * dx + dy * dy < 30 * 30) {
        if (spinKart(race, kart)) {
          burst(race, peel.x, peel.y, ["#ffe95e", "#ffffff"], 14, 160, 5);
          peel.armT = 999; // consumed
        }
        break;
      }
    }
  }
  race.peels = race.peels.filter((p) => p.armT < 900);
}

// Chevron boost pads on the road: drive over one for a short flame boost.
export function updateBoostPads(race) {
  for (const kart of race.karts) {
    if (kart.boostT > 0.4 || kart.spinT > 0) continue;
    for (const pad of BOOST_PADS) {
      const dx = kart.x - pad.x, dy = kart.y - pad.y;
      if (dx * dx + dy * dy < 52 * 52) {
        kart.boostT = Math.max(kart.boostT, 1.05);
        kart.boostKind = "pad";
        if (kart.i === 0) {
          floater(race, kart.x, kart.y - 56, "BOOST PAD!", "#4dd8ff", 30);
          sfx.boost();
        }
        break;
      }
    }
  }
}

export { KINDS };
