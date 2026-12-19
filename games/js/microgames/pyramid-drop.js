import { PAL, gymFloor, athlete, text, clamp } from "../draw.js";

export default {
  id: "pyramid-drop",
  name: "Pyramid Drop",
  command: "Land it!",
  hint: "Steer onto the human pyramid.",
  practiceName: "Pyramid Drop",
  durationMs: 5000,
  buttons: { action: false, up: false, down: false, left: true, right: true },
  create(level, rng) {
    const n = level === 1 ? 3 : level === 2 ? 2 : 1;
    return {
      level,
      n,
      x: rng.range(80, 400),
      y: 20,
      vx: 0,
      vy: 0.08,
      platX: 240,
      result: "playing",
    };
  },
  update(state, input, dt) {
    if (state.result !== "playing") return;
    if (input.leftHeld) state.vx -= 0.0008 * dt;
    if (input.rightHeld) state.vx += 0.0008 * dt;
    state.vx *= 0.98;
    state.vy += 0.0005 * dt;
    state.x = clamp(state.x + state.vx * dt, 16, 464);
    state.y += state.vy * dt;
    const half = state.n * 16;
    if (state.y >= 168) {
      if (Math.abs(state.x - state.platX) < half + 8) state.result = "win";
      else if (state.y > 230) state.result = "lose";
    }
  },
  draw(ctx, state, w, h) {
    gymFloor(ctx, w, h, "#2c2450");
    const n = state.n;
    for (let i = 0; i < n; i++) {
      const px = state.platX + (i - (n - 1) / 2) * 32;
      athlete(ctx, px, 210, { color: PAL.orange, scale: 0.9 });
    }
    if (n >= 2) athlete(ctx, state.platX, 178, { color: PAL.gold, scale: 0.85 });
    athlete(ctx, state.x, state.y, { color: PAL.lime, crouch: 0.2 });
    text(ctx, "Land on the pyramid", w / 2, 28, { size: 12, color: PAL.white });
  },
  status(state) { return state.result; },
};
