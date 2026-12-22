// Kart physics: arcade driving with a real drift. Velocity is split into
// forward and lateral parts; drifting drops lateral grip so the kart
// slides, charges a boost while it slides, and pays the boost out when
// the drift is released. Also owns race progress (laps and positions),
// which is measured along the centreline — or along the shortcut chord.

import { RACERS, TOTAL_LAPS, TRACK_WIDTH } from "./config.js";
import { N, pointAt, nearestIndex, shortcutProgress } from "./track.js";
import { spawnParticle, floater } from "./effects.js";
import { sfx } from "./audio.js";

export function makeKart(i) {
  const spec = RACERS[i];
  // Two-column starting grid just behind the start/finish line (index 0).
  const row = Math.floor(i / 2);
  const col = i % 2 === 0 ? -42 : 42;
  const back = 26 + row * 17;
  const p = pointAt(N - back, col);
  return {
    i, name: spec.name, body: spec.body, trim: spec.trim,
    helmet: spec.helmet, skill: spec.skill, baseSkill: spec.skill,
    x: p.x, y: p.y, angle: p.angle, vx: 0, vy: 0,
    idxFloat: N - back, progress: -back, lap: 1, position: i + 1,
    item: null, roulette: 0, rouletteKind: null,
    boostT: 0, boostKind: null, spinT: 0, invulnT: 0, kiteT: 0,
    drifting: false, driftDir: 0, driftCharge: 0,
    offroad: false, onShortcut: false, finished: false, finishTime: 0,
    speed: 0, wheelSpin: 0, ai: null, itemDelay: 0,
  };
}

const wrapDelta = (d) => {
  while (d > N / 2) d -= N;
  while (d < -N / 2) d += N;
  return d;
};

export function updateProgress(kart) {
  const expected = ((kart.progress % N) + N) % N;
  const sc = shortcutProgress(kart.x, kart.y);
  let idxFloat, dist;
  if (sc && Math.abs(wrapDelta(sc.indexFloat - expected)) < 110) {
    idxFloat = sc.indexFloat;
    dist = sc.dist;
    kart.onShortcut = true;
  } else {
    const near = nearestIndex(kart.x, kart.y, Math.round(expected));
    idxFloat = near.index;
    dist = near.dist;
    kart.onShortcut = false;
  }
  kart.progress += wrapDelta(idxFloat - expected);
  kart.idxFloat = idxFloat;
  kart.offroad = !kart.onShortcut && dist > TRACK_WIDTH / 2 + 6;
  kart.lap = Math.min(TOTAL_LAPS, Math.max(1, Math.floor(kart.progress / N) + 1));
}

export function rankKarts(race) {
  const sorted = [...race.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  sorted.forEach((k, i) => { k.position = i + 1; });
  return sorted;
}

// control: { throttle: -1..1, steer: -1..1, drift: bool }
export function driveKart(race, kart, control, dt) {
  const fx = Math.cos(kart.angle), fy = Math.sin(kart.angle);
  const rx = -fy, ry = fx;
  let vf = kart.vx * fx + kart.vy * fy;
  let vr = kart.vx * rx + kart.vy * ry;

  if (kart.spinT > 0) {
    kart.spinT -= dt;
    kart.angle += 11 * dt;
    vf *= Math.exp(-2.6 * dt);
    vr *= Math.exp(-2.6 * dt);
    kart.drifting = false;
    kart.driftCharge = 0;
  } else {
    const boosting = kart.boostT > 0 || kart.kiteT > 0;
    let maxSpeed = 348 * kart.skill;
    if (boosting) maxSpeed = kart.kiteT > 0 ? 505 : 478;
    if (kart.offroad && !boosting) maxSpeed = Math.min(maxSpeed, 168);

    if (control.throttle > 0) {
      const accel = boosting ? 430 : 300;
      vf += accel * control.throttle * dt * (vf < maxSpeed ? 1 : 0.15);
    } else if (control.throttle < 0) {
      vf += (vf > 12 ? -520 : -190) * dt; // brake, then reverse
    }
    if (vf > maxSpeed) vf += (maxSpeed - vf) * Math.min(1, 2.4 * dt);
    vf *= Math.exp(-0.32 * dt);
    if (kart.offroad && !boosting) vf *= Math.exp(-0.9 * dt);

    // Drift: needs speed and a steering direction to start; while held
    // the kart turns harder, slides, and charges the release boost.
    const wantDrift = control.drift && control.steer !== 0 && vf > 150;
    if (wantDrift && !kart.drifting) {
      kart.drifting = true;
      kart.driftDir = Math.sign(control.steer);
      kart.driftCharge = 0;
    }
    if (kart.drifting) {
      if (!control.drift || vf < 95) {
        // Release: pay out the charged boost.
        if (kart.driftCharge >= 0.65) {
          kart.boostT = Math.max(kart.boostT, 0.75 + kart.driftCharge * 0.55);
          kart.boostKind = "drift";
          if (kart.i === 0) {
            floater(race, kart.x, kart.y - 56, "DRIFT BOOST!", "#ffd23c", 34);
            sfx.boost();
          }
        }
        kart.drifting = false;
        kart.driftCharge = 0;
      } else {
        kart.driftCharge += dt;
        // Sparks grow from white to gold to blue as the charge builds.
        const c = kart.driftCharge > 1.25 ? "#4dd8ff" : kart.driftCharge > 0.65 ? "#ffd23c" : "#ffffff";
        for (let s = 0; s < 2; s++) {
          spawnParticle(race, {
            x: kart.x - fx * 20 + (Math.random() - 0.5) * 26,
            y: kart.y - fy * 20 + (Math.random() - 0.5) * 26,
            vx: -fx * 60 + (Math.random() - 0.5) * 90,
            vy: -fy * 60 + (Math.random() - 0.5) * 90,
            color: c, size: 4.5, maxLife: 0.35,
          });
        }
      }
    }

    const steerRate = kart.drifting ? 2.85 : 2.05;
    const speedFactor = Math.min(1, Math.abs(vf) / 150) * (vf < 0 ? -1 : 1);
    const steerInput = kart.drifting
      ? kart.driftDir * (0.72 + 0.45 * Math.max(0, control.steer * kart.driftDir))
      : control.steer;
    kart.angle += steerInput * steerRate * speedFactor * dt;
  }

  // Lateral grip: high normally (kart goes where it points), low in a
  // drift (kart slides where it was going).
  const grip = kart.drifting ? 1.35 : 7.5;
  vr *= Math.exp(-grip * dt);

  const nfx = Math.cos(kart.angle), nfy = Math.sin(kart.angle);
  kart.vx = nfx * vf - nfy * vr;
  kart.vy = nfy * vf + nfx * vr;
  kart.x += kart.vx * dt;
  kart.y += kart.vy * dt;
  kart.speed = vf;
  kart.wheelSpin += vf * dt * 0.09;

  if (kart.boostT > 0) kart.boostT -= dt;
  if (kart.kiteT > 0) kart.kiteT -= dt;
  if (kart.invulnT > 0) kart.invulnT -= dt;

  // Boost flames and off-road dust.
  if ((kart.boostT > 0 || kart.kiteT > 0) && Math.random() < 0.85) {
    spawnParticle(race, {
      x: kart.x - nfx * 26, y: kart.y - nfy * 26,
      vx: -nfx * 190 + (Math.random() - 0.5) * 60,
      vy: -nfy * 190 + (Math.random() - 0.5) * 60,
      color: kart.kiteT > 0 ? "#ffe95e" : Math.random() < 0.5 ? "#ff8a2a" : "#ffd23c",
      size: 8, maxLife: 0.32,
    });
  }
  if (kart.offroad && Math.abs(vf) > 70 && Math.random() < 0.6) {
    spawnParticle(race, {
      x: kart.x - nfx * 18, y: kart.y - nfy * 18,
      vx: (Math.random() - 0.5) * 70, vy: (Math.random() - 0.5) * 70,
      color: "#c9b083", size: 6, maxLife: 0.55,
    });
  }

  updateProgress(kart);
}

// Soft kart-to-kart bumps: push apart, trade a little speed.
export function collideKarts(race) {
  const ks = race.karts;
  for (let a = 0; a < ks.length; a++) {
    for (let b = a + 1; b < ks.length; b++) {
      const A = ks[a], B = ks[b];
      const dx = B.x - A.x, dy = B.y - A.y;
      const d2 = dx * dx + dy * dy;
      if (d2 > 44 * 44 || d2 === 0) continue;
      const d = Math.sqrt(d2);
      const push = (44 - d) / 2;
      const ux = dx / d, uy = dy / d;
      A.x -= ux * push; A.y -= uy * push;
      B.x += ux * push; B.y += uy * push;
      const rel = (B.vx - A.vx) * ux + (B.vy - A.vy) * uy;
      if (rel < 0) {
        A.vx += ux * rel * 0.42; A.vy += uy * rel * 0.42;
        B.vx -= ux * rel * 0.42; B.vy -= uy * rel * 0.42;
        if (A.i === 0 || B.i === 0) sfx.bump();
      }
    }
  }
}

export function spinKart(race, kart, byName) {
  if (kart.invulnT > 0 || kart.kiteT > 0 || kart.spinT > 0) return false;
  kart.spinT = 1.25;
  kart.invulnT = 2.4;
  kart.boostT = 0;
  kart.item = null;
  kart.roulette = 0;
  floater(race, kart.x, kart.y - 54, kart.i === 0 ? "SPUN OUT!" : `${kart.name} SPINS!`, "#ff6b6b", 30);
  if (kart.i === 0) sfx.spin();
  void byName;
  return true;
}
