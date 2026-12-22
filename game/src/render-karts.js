// Drawing the karts: shadow, wheels, tapered body with trim stripes,
// spoiler, driver with helmet and visor, race number, boost flames, the
// golden kite, spin stars, name plates and the item bubble overhead.
// Also draws the little item icons used by the HUD slot.

import { roundRect } from "./render-track.js";

export function drawItemIcon(ctx, kind, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  const s = size / 44;
  ctx.scale(s, s);
  if (kind === "chili") {
    ctx.rotate(0.5);
    ctx.fillStyle = "#e8261a";
    ctx.beginPath();
    ctx.moveTo(-6, -16);
    ctx.quadraticCurveTo(18, -8, 10, 14);
    ctx.quadraticCurveTo(4, 24, -10, 18);
    ctx.quadraticCurveTo(2, 2, -6, -16);
    ctx.fill();
    ctx.strokeStyle = "#1f8a3d";
    ctx.lineWidth = 6;
    ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(-6, -16); ctx.quadraticCurveTo(-2, -26, 8, -27); ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    ctx.beginPath(); ctx.ellipse(2, 0, 4, 10, 0.5, 0, Math.PI * 2); ctx.fill();
  } else if (kind === "coconut") {
    ctx.fillStyle = "#7a4a26";
    ctx.beginPath(); ctx.arc(0, 0, 19, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#9a6536";
    ctx.beginPath(); ctx.arc(-6, -6, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#4a2c14";
    for (const [ox, oy] of [[-5, -4], [6, -6], [1, 6]]) {
      ctx.beginPath(); ctx.arc(ox, oy, 3.4, 0, Math.PI * 2); ctx.fill();
    }
  } else if (kind === "peel") {
    ctx.fillStyle = "#ffe95e";
    for (let k = -1; k <= 1; k++) {
      ctx.beginPath();
      ctx.ellipse(k * 13, 6, 9, 20, k * 0.65, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#ff9e2c";
    ctx.beginPath(); ctx.arc(0, -8, 10, 0, Math.PI * 2); ctx.fill();
  } else if (kind === "comet") {
    ctx.fillStyle = "#ffb020";
    ctx.beginPath(); ctx.arc(2, 4, 18, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ff7a1a";
    ctx.beginPath(); ctx.arc(-4, -2, 10, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#1f8a3d";
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(12, -10); ctx.quadraticCurveTo(24, -24, 30, -18); ctx.stroke();
    ctx.strokeStyle = "#ffd23c";
    ctx.lineWidth = 4;
    for (const oy of [-8, 2, 12]) {
      ctx.beginPath(); ctx.moveTo(-30, oy); ctx.lineTo(-16, oy); ctx.stroke();
    }
  } else if (kind === "kite") {
    ctx.fillStyle = "#ffe95e";
    ctx.beginPath();
    ctx.moveTo(0, -24); ctx.lineTo(18, -2); ctx.lineTo(0, 20); ctx.lineTo(-18, -2);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "#d99a00";
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, -24); ctx.lineTo(0, 20); ctx.moveTo(-18, -2); ctx.lineTo(18, -2); ctx.stroke();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, 20); ctx.quadraticCurveTo(8, 28, 2, 34); ctx.stroke();
  } else {
    ctx.fillStyle = "#ffb020";
    roundRect(ctx, -19, -19, 38, 38, 9);
    ctx.fill();
    ctx.fillStyle = "#7a3b00";
    ctx.font = '900 28px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("?", 0, 2);
  }
  ctx.restore();
}

export function drawKart(ctx, kart, cam, time, scale = 1) {
  const x = kart.x - cam.x, y = kart.y - cam.y;
  ctx.save();
  ctx.translate(x, y);

  // Soft shadow, offset like the sun is up-left.
  ctx.fillStyle = "rgba(0,0,0,0.28)";
  ctx.beginPath();
  ctx.ellipse(7 * scale, 12 * scale, 34 * scale, 20 * scale, kart.angle, 0, Math.PI * 2);
  ctx.fill();

  ctx.rotate(kart.angle);
  ctx.scale(scale, scale);
  const lean = kart.drifting ? kart.driftDir * 0.1 : 0;
  ctx.rotate(lean);

  // Boost flames out the back.
  if (kart.boostT > 0 || kart.kiteT > 0) {
    const flick = 26 + Math.sin(time * 42 + kart.i * 3) * 9;
    const flame = kart.kiteT > 0 ? ["#ffe95e", "#ffb020"] : ["#ff7a1a", "#ffd23c"];
    ctx.fillStyle = flame[0];
    ctx.beginPath();
    ctx.moveTo(-24, -9); ctx.lineTo(-24 - flick, 0); ctx.lineTo(-24, 9);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = flame[1];
    ctx.beginPath();
    ctx.moveTo(-24, -5); ctx.lineTo(-24 - flick * 0.62, 0); ctx.lineTo(-24, 5);
    ctx.closePath(); ctx.fill();
  }

  // Wheels.
  ctx.fillStyle = "#171b22";
  for (const [wx, wy] of [[17, -19], [17, 19], [-17, -20], [-17, 20]]) {
    roundRect(ctx, wx - 9, wy - 6, 18, 12, 5);
    ctx.fill();
    ctx.fillStyle = "#39414f";
    ctx.beginPath(); ctx.arc(wx, wy, 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#171b22";
  }

  // Body: tapered nose, wide rear.
  ctx.fillStyle = kart.body;
  ctx.beginPath();
  ctx.moveTo(30, 0);
  ctx.quadraticCurveTo(28, -13, 12, -16);
  ctx.lineTo(-14, -19);
  ctx.quadraticCurveTo(-27, -18, -27, -8);
  ctx.lineTo(-27, 8);
  ctx.quadraticCurveTo(-27, 18, -14, 19);
  ctx.lineTo(12, 16);
  ctx.quadraticCurveTo(28, 13, 30, 0);
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = "rgba(6,40,54,0.55)";
  ctx.stroke();

  // Trim stripes down the nose.
  ctx.fillStyle = kart.trim;
  ctx.beginPath();
  ctx.moveTo(29, -4); ctx.lineTo(6, -7); ctx.lineTo(6, -2); ctx.lineTo(28, 1);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(29, 4); ctx.lineTo(6, 7); ctx.lineTo(6, 2); ctx.lineTo(28, -1);
  ctx.closePath(); ctx.fill();

  // Seat and driver.
  ctx.fillStyle = "#22303f";
  roundRect(ctx, -16, -12, 20, 24, 7); ctx.fill();
  ctx.fillStyle = kart.trim;
  ctx.beginPath(); ctx.ellipse(-2, 0, 10, 11, 0, 0, Math.PI * 2); ctx.fill(); // suit
  ctx.fillStyle = kart.helmet;
  ctx.beginPath(); ctx.arc(-3, 0, 10.5, 0, Math.PI * 2); ctx.fill(); // helmet
  ctx.strokeStyle = kart.body;
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(-3, 0, 10.5, -0.7, 0.7); ctx.stroke(); // helmet stripe
  ctx.fillStyle = "#10222e";
  ctx.beginPath(); ctx.ellipse(3.5, 0, 5, 7.5, 0, 0, Math.PI * 2); ctx.fill(); // visor
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.beginPath(); ctx.ellipse(5, -3, 2, 3, 0.4, 0, Math.PI * 2); ctx.fill();

  // Spoiler with the race number.
  ctx.fillStyle = kart.trim;
  roundRect(ctx, -32, -21, 9, 42, 4); ctx.fill();
  ctx.strokeStyle = "rgba(6,40,54,0.5)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = "#0b3b4d";
  ctx.font = '900 15px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.save();
  ctx.translate(-27.5, 0);
  ctx.rotate(Math.PI / 2);
  ctx.fillText(String(kart.i + 1), 0, 1);
  ctx.restore();

  ctx.restore();

  // Golden kite flying above the kart.
  if (kart.kiteT > 0) {
    const kx = x - Math.cos(kart.angle) * 30 + Math.sin(time * 3.4) * 8;
    const ky = y - 86 + Math.cos(time * 2.7) * 6;
    ctx.strokeStyle = "rgba(255,255,255,0.85)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y - 8);
    ctx.quadraticCurveTo((x + kx) / 2 + 14, (y + ky) / 2, kx, ky + 16);
    ctx.stroke();
    drawItemIcon(ctx, "kite", kx, ky, 58);
  }

  // Spin stars.
  if (kart.spinT > 0) {
    ctx.fillStyle = "#ffd23c";
    ctx.font = '900 24px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = "center";
    for (let s = 0; s < 3; s++) {
      const a = time * 9 + s * (Math.PI * 2 / 3);
      ctx.fillText("★", x + Math.cos(a) * 30, y - 34 + Math.sin(a) * 9);
    }
  }

  // Name plate (player gets a bouncing arrow instead of just a name).
  ctx.textAlign = "center";
  if (kart.i === 0) {
    const bounce = Math.abs(Math.sin(time * 5)) * 7;
    ctx.fillStyle = "#ffd23c";
    ctx.strokeStyle = "#0b3b4d";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x - 13, y - 62 - bounce);
    ctx.lineTo(x + 13, y - 62 - bounce);
    ctx.lineTo(x, y - 44 - bounce);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.font = '900 19px "Trebuchet MS", Verdana, sans-serif';
    ctx.lineWidth = 5;
    ctx.strokeStyle = "rgba(6,40,54,0.9)";
    ctx.strokeText("YOU", x, y - 70 - bounce);
    ctx.fillStyle = "#ffffff";
    ctx.fillText("YOU", x, y - 70 - bounce);
  } else {
    ctx.font = '900 15px "Trebuchet MS", Verdana, sans-serif';
    ctx.lineWidth = 4;
    ctx.strokeStyle = "rgba(6,40,54,0.85)";
    ctx.strokeText(kart.name, x, y - 40);
    ctx.fillStyle = "#ffffff";
    ctx.fillText(kart.name, x, y - 40);
  }

  // Held-item bubble so rivals' gear is readable too.
  const held = kart.item || (kart.roulette > 0 ? "?" : null);
  if (held) {
    const bx = x + 34, by = y - 40;
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    ctx.beginPath(); ctx.arc(bx, by, 17, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#ffb020";
    ctx.stroke();
    drawItemIcon(ctx, held, bx, by, 30);
  }
}
