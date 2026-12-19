import { PAL, gymFloor, athlete, text, rect } from "../draw.js";

export default {
  id: "track-hurdles",
  name: "Track Hurdles",
  command: "Hurdle!",
  hint: "Jump each hurdle as you auto-run.",
  practiceName: "Track Hurdles",
  durationMs: 5500,
  buttons: { action: true, up: false, down: false, left: false, right: false },
  create(level) {
    const hurdles = [];
    if (level === 1) hurdles.push(220);
    else if (level === 2) hurdles.push(180, 300);
    else hurdles.push(170, 230, 290);
    return {
      level,
      x: 40,
      y: 190,
      vy: 0,
      jumping: false,
      hurdles,
      cleared: 0,
      result: "playing",
      speed: 0.14,
    };
  },
  update(state, input, dt) {
    if (state.result !== "playing") return;
    state.x += state.speed * dt;
    if (input.actionPressed && !state.jumping) {
      state.jumping = true;
      state.vy = -0.28;
    }
    if (state.jumping) {
      state.vy += 0.0007 * dt;
      state.y += state.vy * dt;
      if (state.y >= 190) {
        state.y = 190;
        state.jumping = false;
        state.vy = 0;
      }
    }
    for (const hx of state.hurdles) {
      if (state.x > hx - 8 && state.x < hx + 10) {
        if (state.y > 168) {
          state.result = "lose";
          return;
        }
      }
    }
    if (state.x > state.hurdles[state.hurdles.length - 1] + 40) state.result = "win";
  },
  draw(ctx, state, w, h) {
    gymFloor(ctx, w, h, "#8a3a2a");
    for (const hx of state.hurdles) {
      rect(ctx, hx, 168, 6, 32, PAL.white);
      rect(ctx, hx - 8, 168, 22, 5, PAL.gold);
    }
    athlete(ctx, state.x, state.y, { color: PAL.lime, crouch: state.jumping ? 0 : 0.3 });
    text(ctx, "Jump the hurdles", w / 2, 28, { size: 12, color: PAL.white });
  },
  status(state) { return state.result; },
};
