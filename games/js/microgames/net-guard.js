import { PAL, gymFloor, athlete, text, rect, circle, clamp } from "../draw.js";

export default {
  id: "net-guard",
  name: "Net Guard",
  command: "Defend!",
  hint: "Move the goalie to block the shot.",
  practiceName: "Net Guard",
  durationMs: 5000,
  buttons: { action: false, up: false, down: false, left: true, right: true },
  create(level, rng) {
    return {
      level,
      gx: 240,
      bx: 240,
      by: 40,
      vx: level === 1 ? 0 : rng.range(-0.04, 0.04),
      vy: 0.12 + level * 0.015,
      t: 0,
      result: "playing",
      zigzag: level === 3,
      curve: level === 2,
    };
  },
  update(state, input, dt) {
    if (state.result !== "playing") return;
    const step = 0.22 * dt;
    if (input.leftHeld) state.gx -= step;
    if (input.rightHeld) state.gx += step;
    state.gx = clamp(state.gx, 150, 330);
    state.t += dt;
    if (state.curve && state.by > 110) state.vx += (state.gx > 240 ? -0.00008 : 0.00008) * dt;
    if (state.zigzag) state.vx = Math.sin(state.t / 90) * 0.12;
    state.bx += state.vx * dt;
    state.by += state.vy * dt;
    if (state.by > 188) {
      if (Math.abs(state.bx - state.gx) < 22) state.result = "win";
      else state.result = "lose";
    }
  },
  draw(ctx, state, w, h) {
    gymFloor(ctx, w, h, "#245038");
    rect(ctx, 140, 188, 200, 8, PAL.white);
    rect(ctx, 140, 120, 6, 76, PAL.white);
    rect(ctx, 334, 120, 6, 76, PAL.white);
    athlete(ctx, 240, 70, { color: PAL.orange, face: 1 });
    athlete(ctx, state.gx, 214, { color: PAL.gold, scale: 1.05 });
    circle(ctx, state.bx, state.by, 7, PAL.white);
    text(ctx, "Block the shot", w / 2, 28, { size: 12, color: PAL.white });
  },
  status(state) { return state.result; },
};
