export const PAL = {
  navy: "#0b1230",
  night: "#121a3d",
  floor: "#1c2758",
  pink: "#ff3d9a",
  lime: "#b6ff3a",
  gold: "#ffd24a",
  ice: "#9ef0ff",
  white: "#f4f7ff",
  ink: "#071018",
  red: "#ff4d4d",
  orange: "#ff9a3c",
  teal: "#2ee6c5",
  wood: "#c9843a",
};

export function clear(ctx, w, h, color = PAL.night) {
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, w, h);
}

export function text(ctx, str, x, y, opts = {}) {
  const {
    size = 16,
    color = PAL.white,
    align = "center",
    baseline = "middle",
    weight = "700",
    stroke = null,
  } = opts;
  ctx.font = `${weight} ${size}px "Trebuchet MS", Arial, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  if (stroke) {
    ctx.lineWidth = 4;
    ctx.strokeStyle = stroke;
    ctx.strokeText(str, x, y);
  }
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

export function rect(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

export function circle(ctx, x, y, r, color) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

export function gymFloor(ctx, w, h, stripe = PAL.floor) {
  clear(ctx, w, h, PAL.navy);
  rect(ctx, 0, h * 0.62, w, h * 0.38, stripe);
  ctx.strokeStyle = "rgba(255,210,74,0.18)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, h * 0.62);
  ctx.lineTo(w, h * 0.62);
  ctx.stroke();
}

export function athlete(ctx, x, y, opts = {}) {
  const {
    color = PAL.lime,
    scale = 1,
    face = 1,
    arm = 0,
    crouch = 0,
    visor = false,
  } = opts;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale * face, scale);
  const bodyH = 18 - crouch * 6;
  circle(ctx, 0, -bodyH - 8, 7, "#f2c7a0");
  if (visor) {
    rect(ctx, -7, -bodyH - 11, 14, 4, PAL.ink);
    rect(ctx, -6, -bodyH - 10, 12, 2, PAL.ice);
  }
  rect(ctx, -6, -bodyH, 12, bodyH, color);
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-4, 0);
  ctx.lineTo(-6, 12 + crouch * 2);
  ctx.moveTo(4, 0);
  ctx.lineTo(6, 12 + crouch * 2);
  ctx.moveTo(-6, -bodyH + 4);
  ctx.lineTo(-12, -bodyH + 10 + arm * 8);
  ctx.moveTo(6, -bodyH + 4);
  ctx.lineTo(12, -bodyH + 8 - arm * 10);
  ctx.stroke();
  ctx.restore();
}

export function djRio(ctx, x, y, mood = "idle", t = 0) {
  const bob = Math.sin(t / 180) * 2;
  ctx.save();
  ctx.translate(x, y + bob);
  // jacket
  rect(ctx, -22, -8, 44, 36, "#2b1f6b");
  rect(ctx, -8, -8, 16, 36, PAL.pink);
  // head
  circle(ctx, 0, -22, 16, "#c98a5a");
  // visor (no pompadour)
  rect(ctx, -16, -28, 32, 8, PAL.ink);
  rect(ctx, -14, -26, 28, 5, mood === "lose" ? PAL.red : PAL.ice);
  // headset
  ctx.strokeStyle = PAL.gold;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, -24, 18, Math.PI * 1.05, Math.PI * 1.95);
  ctx.stroke();
  circle(ctx, -18, -20, 5, PAL.gold);
  circle(ctx, 18, -20, 5, PAL.gold);
  // mouth
  ctx.strokeStyle = PAL.ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  if (mood === "win") {
    ctx.arc(0, -16, 6, 0.15, Math.PI - 0.15);
  } else if (mood === "lose") {
    ctx.arc(0, -12, 6, Math.PI + 0.2, -0.2);
  } else {
    ctx.moveTo(-5, -14);
    ctx.lineTo(5, -14);
  }
  ctx.stroke();
  ctx.restore();
}

export function timerBar(ctx, w, remain, total) {
  const p = Math.max(0, remain / total);
  rect(ctx, 8, 6, w - 16, 8, "#1a2248");
  rect(ctx, 8, 6, (w - 16) * p, 8, p < 0.25 ? PAL.red : PAL.lime);
}

export function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function hitCircle(ax, ay, ar, bx, by, br) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy <= (ar + br) * (ar + br);
}
