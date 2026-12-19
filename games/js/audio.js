let ctx = null;
let muted = false;
let master = null;

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.18;
  master.connect(ctx.destination);
  return ctx;
}

export function unlockAudio() {
  const c = ensure();
  if (c && c.state === "suspended") c.resume();
}

export function setMuted(v) {
  muted = !!v;
  if (master) master.gain.value = muted ? 0 : 0.18;
}

export function isMuted() {
  return muted;
}

function tone(freq, dur, type = "square", gain = 0.5, slide = 0) {
  const c = ensure();
  if (!c || muted) return;
  const t0 = c.currentTime;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t0 + dur);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(g);
  g.connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  blip() { tone(520, 0.06, "square", 0.25); },
  action() { tone(340, 0.07, "triangle", 0.35); },
  command() { tone(660, 0.09, "square", 0.3); tone(880, 0.12, "square", 0.18); },
  tick() { tone(240, 0.04, "square", 0.12); },
  win() {
    tone(523, 0.09, "square", 0.3);
    setTimeout(() => tone(659, 0.09, "square", 0.3), 80);
    setTimeout(() => tone(784, 0.16, "square", 0.32), 160);
  },
  lose() { tone(180, 0.22, "sawtooth", 0.28, -80); },
  speed() {
    tone(400, 0.08, "square", 0.28);
    setTimeout(() => tone(600, 0.08, "square", 0.28), 90);
    setTimeout(() => tone(900, 0.14, "square", 0.3), 180);
  },
  boss() {
    tone(140, 0.25, "sawtooth", 0.3);
    setTimeout(() => tone(110, 0.3, "sawtooth", 0.28), 200);
  },
  hit() { tone(160, 0.08, "square", 0.35, -40); },
  bounce() { tone(280, 0.07, "triangle", 0.28, 80); },
};
