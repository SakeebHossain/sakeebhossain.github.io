import { PAL, gymFloor, athlete, text, rect, circle, clamp } from "../draw.js";

export default {
  id: "stack-steady",
  name: "Stack Steady",
  command: "Balance!",
  hint: "Tap toward the lean. Don't overcorrect.",
  practiceName: "Stack Steady",
  durationMs: 5500,
  buttons: { action: false, up: false, down: false, left: true, right: true },
  create(level, rng) {
    const n = level === 1 ? 4 : level === 2 ? 6 : 8;
    return {
      level,
      n,
      lean: (rng.chance(0.5) ? 1 : -1) * rng.range(0.1, 0.18),
      vel: rng.range(-0.05, 0.05),
      hold: 0,
      result: "playing",
      surviveTimer: true,
      warn: 0,
    };
  },
  update(state, input, dt) {
    if (state.result !== "playing") return;
    const t = dt / 1000;
    const tip = 0.55 + state.n * 0.06;
    state.vel += state.lean * tip * t;
    if (input.leftPressed) {
      // Tap toward a left lean to get back under the stack.
      state.vel += 0.38;
      state.hold = 0;
    }
    if (input.rightPressed) {
      state.vel -= 0.38;
      state.hold = 0;
    }
    if (input.leftHeld) {
      state.hold += dt;
      if (state.hold > 220) state.vel += 0.9 * t;
    } else if (input.rightHeld) {
      state.hold += dt;
      if (state.hold > 220) state.vel -= 0.9 * t;
    } else state.hold = 0;
    state.vel *= Math.pow(0.35, t);
    state.lean += state.vel * t;
    state.lean = clamp(state.lean, -1.3, 1.3);
    state.warn = Math.abs(state.lean) > 0.5 ? 1 : 0;
    if (Math.abs(state.lean) > 0.92) state.result = "lose";
  },
  draw(ctx, state, w, h) {
    gymFloor(ctx, w, h, "#2a2440");
    const x = 240;
    athlete(ctx, x, 210, { color: PAL.teal, crouch: 0.3 });
    circle(ctx, x, 222, 10, "#333");
    ctx.strokeStyle = "#888";
    ctx.beginPath();
    ctx.arc(x, 222, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.save();
    ctx.translate(x, 168);
    ctx.rotate(state.lean * 0.7);
    for (let i = 0; i < state.n; i++) {
      const col = state.warn && i === state.n - 1 ? PAL.red : (i % 2 ? PAL.gold : PAL.pink);
      rect(ctx, -12, -i * 16 - 16, 24, 14, col);
    }
    ctx.restore();
    text(ctx, "Tap toward the lean", w / 2, 28, { size: 12, color: PAL.white });
  },
  status(state) { return state.result; },
};
