import { PAL, gymFloor, athlete, text, rect, clamp } from "../draw.js";

export default {
  id: "timber-split",
  name: "Timber Split",
  command: "Chop!",
  hint: "Wait for the red zone, then chop.",
  practiceName: "Timber Split",
  durationMs: 5000,
  buttons: { action: true, up: false, down: false, left: false, right: false },
  create(level) {
    const red = level === 1 ? 3 : level === 2 ? 2 : 1;
    return {
      level,
      red,
      segs: 10,
      pos: 0,
      dir: 1,
      speed: 1.6 + level * 0.35,
      chopped: false,
      result: "playing",
      flash: 0,
    };
  },
  update(state, input, dt) {
    if (state.result !== "playing") return;
    state.pos += state.dir * state.speed * (dt / 16.67);
    if (state.pos >= state.segs - 1) { state.pos = state.segs - 1; state.dir = -1; }
    if (state.pos <= 0) { state.pos = 0; state.dir = 1; }
    if (state.flash > 0) state.flash -= dt;
    if (input.actionPressed && !state.chopped) {
      state.chopped = true;
      const idx = Math.round(state.pos);
      const redStart = state.segs - state.red;
      state.result = idx >= redStart ? "win" : "lose";
      state.flash = 300;
    }
  },
  draw(ctx, state, w, h) {
    gymFloor(ctx, w, h, "#2a3a22");
    athlete(ctx, 110, 188, { color: PAL.orange, arm: state.chopped ? 1 : 0 });
    rect(ctx, 150, 168, 18, 50, PAL.wood);
    rect(ctx, 142, 150, 34, 20, "#8a5a28");
    const x0 = 200, y0 = 70, bw = 22, gap = 4;
    for (let i = 0; i < state.segs; i++) {
      const red = i >= state.segs - state.red;
      rect(ctx, x0 + i * (bw + gap), y0, bw, 70, red ? PAL.red : "#3a4a88");
    }
    const mx = x0 + state.pos * (bw + gap);
    rect(ctx, mx - 2, y0 - 10, bw + 4, 90, "rgba(255,255,255,0.25)");
    rect(ctx, mx + 6, y0 - 16, 8, 12, PAL.gold);
    text(ctx, "POWER", 320, 50, { size: 12, color: PAL.ice });
    text(ctx, "Chop in the red", w / 2, 250, { size: 12, color: PAL.white });
  },
  status(state) { return state.result; },
};
void clamp;
