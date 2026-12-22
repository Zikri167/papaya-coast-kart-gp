// Procedural WebAudio: engine hum, countdown beeps, pickup chime, boost
// whoosh, spin wobble, and a sunny marimba-style loop. All synthesised —
// no audio files. Starts on the first user gesture, as browsers require.

let ctx = null;
let engineOsc = null;
let engineGain = null;
let musicTimer = 0;
let musicStep = 0;

export function ensureAudio() {
  if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  engineOsc = ctx.createOscillator();
  engineOsc.type = "sawtooth";
  engineGain = ctx.createGain();
  engineGain.gain.value = 0;
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 900;
  engineOsc.connect(filter).connect(engineGain).connect(ctx.destination);
  engineOsc.start();
}

function tone(freq, dur, { type = "sine", gain = 0.16, slide = 0, delay = 0 } = {}) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export function setEngine(speedRatio, racing) {
  if (!ctx || !engineOsc) return;
  const target = racing ? 55 + speedRatio * 165 : 0;
  engineOsc.frequency.setTargetAtTime(Math.max(40, target), ctx.currentTime, 0.06);
  engineGain.gain.setTargetAtTime(racing ? 0.035 : 0, ctx.currentTime, 0.1);
}

export const sfx = {
  countdown(final) { tone(final ? 880 : 440, final ? 0.5 : 0.18, { type: "square", gain: 0.12 }); },
  pickup() { tone(880, 0.12, { gain: 0.14 }); tone(1318, 0.18, { gain: 0.14, delay: 0.09 }); },
  roulette() { tone(660 + Math.random() * 440, 0.06, { type: "triangle", gain: 0.07 }); },
  boost() { tone(300, 0.45, { type: "sawtooth", gain: 0.1, slide: 700 }); },
  fire() { tone(520, 0.2, { type: "square", gain: 0.09, slide: -320 }); },
  spin() { tone(700, 0.6, { type: "triangle", gain: 0.15, slide: -520 }); },
  bump() { tone(140, 0.12, { type: "square", gain: 0.1, slide: -60 }); },
  lap() { tone(784, 0.14, { gain: 0.13 }); tone(1046, 0.22, { gain: 0.13, delay: 0.12 }); },
  fanfare() {
    [523, 659, 784, 1046, 784, 1046].forEach((f, i) =>
      tone(f, 0.32, { type: "triangle", gain: 0.15, delay: i * 0.16 }));
  },
  click() { tone(700, 0.07, { type: "triangle", gain: 0.1 }); },
};

// A breezy pentatonic loop over a soft bass, scheduled from the game loop.
const MELODY = [523, 587, 659, 784, 659, 587, 523, 440, 523, 659, 784, 880, 784, 659, 587, 523];
const BASS = [131, 98, 110, 98];
export function updateMusic(dt, playing) {
  if (!ctx || !playing) return;
  musicTimer -= dt;
  if (musicTimer > 0) return;
  musicTimer = 0.24;
  const note = MELODY[musicStep % MELODY.length];
  tone(note, 0.22, { type: "triangle", gain: 0.055 });
  if (musicStep % 4 === 0) tone(BASS[(musicStep / 4) % BASS.length | 0], 0.8, { type: "sine", gain: 0.09 });
  musicStep++;
}
