import { PAL, clear, athlete, text, rect, circle } from "../draw.js";

export default {
  id: "lane-stroke",
  name: "Lane Stroke",
  command: "Swim!",
  hint: "Alternate Up and Down to reach the wall.",
  practiceName: "Lane Stroke",
  durationMs: 5500,
  buttons: { action: false, up: true, down: true, left: false, right: false },
  create(level) {
    return {
      level,
      x: 50,
      need: level === 1 ? 8 : level === 2 ? 12 : 16,
      strokes: 0,
      expect: "up",
      bob: 0,
      result: "playing",
      gain: level === 1 ? 48 : level === 2 ? 32 : 24,
    };
  },
  update(state, input, dt) {
    if (state.result !== "playing") return;
    state.bob += dt * 0.01;
    const stroke = (dir) => {
      if (state.expect === dir) {
        state.strokes += 1;
        state.x += state.gain;
        state.expect = dir === "up" ? "down" : "up";
        if (state.x >= 430) state.result = "win";
      }
    };
    if (input.upPressed) stroke("up");
    if (input.downPressed) stroke("down");
    if (input.actionPressed) stroke(state.expect);
  },
  draw(ctx, state, w, h) {
    clear(ctx, w, h, "#0a3a5a");
    rect(ctx, 0, 80, w, 140, "#14608a");
    rect(ctx, 430, 70, 16, 160, PAL.gold);
    const y = 150 + Math.sin(state.bob) * 6;
    athlete(ctx, state.x, y, { color: PAL.pink, crouch: 0.5 });
    circle(ctx, state.x + 18, y - 10, 5, "#f2c7a0");
    text(ctx, "NEXT: " + state.expect.toUpperCase(), w / 2, 36, { size: 18, color: PAL.gold });
    text(ctx, "Strokes " + state.strokes, w / 2, 240, { size: 12, color: PAL.white });
  },
  status(state) { return state.result; },
};
