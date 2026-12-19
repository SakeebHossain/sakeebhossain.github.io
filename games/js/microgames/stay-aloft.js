import { PAL, gymFloor, athlete, text, rect, clamp } from "../draw.js";

export default {
  id: "stay-aloft",
  name: "Stay Aloft",
  command: "Bounce!",
  hint: "Slide the trampoline under the acrobat.",
  practiceName: "Stay Aloft",
  durationMs: 6000,
  buttons: { action: false, up: false, down: false, left: true, right: true },
  create(level) {
    return {
      level,
      width: level === 1 ? 90 : level === 2 ? 62 : 40,
      tx: 240,
      ax: 240,
      ay: 70,
      vx: 0.04,
      vy: 0,
      bounces: 0,
      need: 4 + level,
      result: "playing",
      surviveTimer: true,
    };
  },
  update(state, input, dt) {
    if (state.result !== "playing") return;
    const step = 0.24 * dt;
    if (input.leftHeld) state.tx -= step;
    if (input.rightHeld) state.tx += step;
    state.tx = clamp(state.tx, 40, 440);
    state.vy += 0.018 * dt;
    state.ax += state.vx * dt;
    state.ay += state.vy * dt * 0.18;
    if (state.ax < 20 || state.ax > 460) state.vx *= -1;
    const trampY = 200;
    if (state.vy > 0 && state.ay >= trampY - 8 && state.ay < trampY + 18) {
      if (Math.abs(state.ax - state.tx) < state.width / 2) {
        state.ay = trampY - 8;
        state.vy = -3.4 - state.level * 0.15;
        state.vx += (state.ax - state.tx) * 0.01;
        state.bounces += 1;
        if (state.bounces >= state.need) state.result = "win";
      }
    }
    if (state.ay > 250) state.result = "lose";
  },
  draw(ctx, state, w, h) {
    gymFloor(ctx, w, h, "#2a2048");
    rect(ctx, state.tx - state.width / 2, 200, state.width, 10, PAL.pink);
    rect(ctx, state.tx - state.width / 2 + 6, 210, 6, 16, PAL.gold);
    rect(ctx, state.tx + state.width / 2 - 12, 210, 6, 16, PAL.gold);
    athlete(ctx, state.ax, state.ay, { color: PAL.lime, crouch: state.vy > 0 ? 0 : 0.4 });
    text(ctx, "Bounces " + state.bounces + " / " + state.need, w / 2, 28, { size: 12, color: PAL.white });
  },
  status(state) { return state.result; },
};
