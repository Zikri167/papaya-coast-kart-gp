// Particles and floating labels: drift sparks, boost flames, dust,
// confetti and the big readable text popups ("DRIFT BOOST!", "+CHILI
// BOOST") that make the action legible in a screenshot.

export function spawnParticle(race, p) {
  if (race.particles.length > 700) race.particles.shift();
  race.particles.push({ life: 0, maxLife: 0.6, size: 5, vx: 0, vy: 0, gravity: 0, ...p });
}

export function burst(race, x, y, colors, count = 16, speed = 160, size = 6) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = speed * (0.35 + Math.random() * 0.85);
    spawnParticle(race, {
      x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
      color: colors[i % colors.length],
      size: size * (0.6 + Math.random() * 0.9),
      maxLife: 0.45 + Math.random() * 0.55,
    });
  }
}

export function floater(race, x, y, text, color = "#ffffff", size = 30) {
  race.floaters.push({ x, y, text, color, size, life: 0, maxLife: 1.5 });
}

export function updateEffects(race, dt) {
  for (const p of race.particles) {
    p.life += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += (p.gravity || 0) * dt;
    p.vx *= Math.exp(-2.2 * dt);
    p.vy *= Math.exp(-2.2 * dt);
  }
  race.particles = race.particles.filter((p) => p.life < p.maxLife);
  for (const f of race.floaters) {
    f.life += dt;
    f.y -= 42 * dt;
  }
  race.floaters = race.floaters.filter((f) => f.life < f.maxLife);
}

export function drawEffects(ctx, race, cam) {
  for (const p of race.particles) {
    const a = 1 - p.life / p.maxLife;
    ctx.globalAlpha = Math.max(0, a);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x - cam.x, p.y - cam.y, p.size * (0.5 + a * 0.7), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = "center";
  for (const f of race.floaters) {
    const a = f.life < 0.15 ? f.life / 0.15 : 1 - Math.max(0, (f.life - 1.05) / 0.45);
    ctx.globalAlpha = Math.max(0, Math.min(1, a));
    ctx.font = `900 ${f.size}px "Trebuchet MS", Verdana, sans-serif`;
    ctx.lineWidth = 6;
    ctx.strokeStyle = "rgba(6,40,54,0.9)";
    const sx = f.x - cam.x, sy = f.y - cam.y;
    ctx.strokeText(f.text, sx, sy);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, sx, sy);
  }
  ctx.globalAlpha = 1;
}
