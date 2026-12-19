import { PAL, gymFloor, athlete, text, circle } from "../draw.js";

export default {
  id: "contact-hit",
  name: "Contact Hit",
  command: "Swing!",
  hint: "One swing. Time the pitch.",
  practiceName: "Contact Hit",
  durationMs: 5000,
  buttons: { action: true, up: false, down: false, left: false, right: false },
  create(level, rng) {
    const change = level >= 2;
    let speed = level === 1 ? 0.22 : change ? 0.12 : rng.range(0.11, 0.24);
    return {
      level,
      ballX: 430,
      ballY: 150,
      speed,
      swung: false,
      swingT: 0,
      result: "playing",
      hideAt: level === 3 ? 280 : -1,
      vary: level === 3,
      rng,
    };
  },
  update(state, input, dt) {
    if (state.result !== "playing") return;
    if (state.vary && Math.random() < 0.01) state.speed = 0.1 + Math.random() * 0.16;
    state.ballX -= state.speed * dt;
    if (input.actionPressed && !state.swung) {
      state.swung = true;
      state.swingT = 180;
    }
    if (state.swung) {
      state.swingT -= dt;
      if (state.ballX < 150 && state.ballX > 95) {
        state.result = "win";
        return;
      }
      if (state.swingT <= 0 && state.result === "playing") state.result = "lose";
    }
    if (!state.swung && state.ballX < 80) state.result = "lose";
  },
  draw(ctx, state, w, h) {
    gymFloor(ctx, w, h, "#2a4020");
    athlete(ctx, 430, 200, { color: PAL.orange, face: -1, arm: 0.4 });
    athlete(ctx, 110, 200, { color: PAL.lime, arm: state.swung ? 1 : 0 });
    const hidden = state.hideAt > 0 && state.ballX < state.hideAt && state.ballX > 160;
    if (!hidden) circle(ctx, state.ballX, state.ballY, 6, PAL.white);
    text(ctx, state.level === 3 ? "Watch the pitch" : "Swing on contact", w / 2, 28, { size: 12, color: PAL.white });
  },
  status(state) { return state.result; },
};
