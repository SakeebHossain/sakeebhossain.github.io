import { PAL, gymFloor, athlete, text, circle, rect } from "../draw.js";

export default {
  id: "court-rally",
  name: "Court Rally",
  command: "Rally!",
  hint: "Return the ball the required times.",
  practiceName: "Court Rally",
  durationMs: 6000,
  buttons: { action: true, up: false, down: false, left: false, right: false },
  create(level) {
    return {
      level,
      need: level,
      hits: 0,
      ballX: 400,
      ballY: 140,
      dir: -1,
      speed: 0.16 + level * 0.04,
      result: "playing",
      window: 28 - level * 3,
    };
  },
  update(state, input, dt) {
    if (state.result !== "playing") return;
    state.ballX += state.dir * state.speed * dt;
    state.ballY = 140 + Math.sin(state.ballX / 28) * 10;
    if (state.dir < 0 && input.actionPressed) {
      if (state.ballX < 90 + state.window && state.ballX > 70) {
        state.hits += 1;
        state.dir = 1;
        if (state.hits >= state.need) state.result = "win";
      } else {
        state.result = "lose";
      }
    }
    if (state.dir < 0 && state.ballX < 60) state.result = "lose";
    if (state.dir > 0 && state.ballX > 400) state.dir = -1;
  },
  draw(ctx, state, w, h) {
    gymFloor(ctx, w, h, "#1d4a38");
    rect(ctx, 230, 90, 4, 120, PAL.white);
    athlete(ctx, 70, 200, { color: PAL.pink });
    athlete(ctx, 410, 200, { color: PAL.gold, face: -1 });
    circle(ctx, state.ballX, state.ballY, 6, PAL.lime);
    text(ctx, "Returns " + state.hits + " / " + state.need, w / 2, 28, { size: 12, color: PAL.white });
  },
  status(state) { return state.result; },
};
