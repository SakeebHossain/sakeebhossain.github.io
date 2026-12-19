import { PAL, clear, athlete, text, rect, circle, clamp } from "../draw.js";

export default {
  id: "snow-gate",
  name: "Snow Gate",
  command: "Finish!",
  hint: "Steer around the snow mound and through the gate.",
  practiceName: "Snow Gate",
  durationMs: 5500,
  buttons: { action: false, up: false, down: false, left: true, right: true },
  create(level, rng) {
    const gateW = level === 1 ? 90 : level === 2 ? 60 : 40;
    const gateX = level === 3 ? rng.range(120, 360) : 240;
    return {
      level,
      x: 240,
      y: 40,
      moundX: rng.range(80, 400),
      moundY: 120,
      moundV: rng.chance(0.5) ? 0.08 : -0.08,
      gateX,
      gateW,
      result: "playing",
    };
  },
  update(state, input, dt) {
    if (state.result !== "playing") return;
    if (input.leftHeld) state.x -= 0.18 * dt;
    if (input.rightHeld) state.x += 0.18 * dt;
    state.x = clamp(state.x, 20, 460);
    state.y += 0.07 * dt;
    state.moundX += state.moundV * dt;
    if (state.moundX < 40 || state.moundX > 440) state.moundV *= -1;
    if (Math.hypot(state.x - state.moundX, state.y - state.moundY) < 22) {
      state.result = "lose";
    }
    if (state.y >= 220) {
      const half = state.gateW / 2;
      state.result = Math.abs(state.x - state.gateX) < half ? "win" : "lose";
    }
  },
  draw(ctx, state, w, h) {
    clear(ctx, w, h, "#d8e8f5");
    rect(ctx, 0, 0, w, h, "#c5dcf0");
    circle(ctx, state.moundX, state.moundY, 18, PAL.white);
    circle(ctx, state.moundX, state.moundY, 18, "rgba(180,200,220,0.0)");
    ctx.strokeStyle = "#9ab";
    ctx.beginPath();
    ctx.arc(state.moundX, state.moundY, 18, 0, Math.PI * 2);
    ctx.stroke();
    rect(ctx, state.gateX - state.gateW / 2, 214, 6, 28, PAL.pink);
    rect(ctx, state.gateX + state.gateW / 2 - 6, 214, 6, 28, PAL.pink);
    rect(ctx, state.gateX - state.gateW / 2, 214, state.gateW, 5, PAL.gold);
    athlete(ctx, state.x, state.y, { color: PAL.teal, crouch: 0.4 });
    text(ctx, "Reach the gate", w / 2, 24, { size: 12, color: PAL.ink });
  },
  status(state) { return state.result; },
};
