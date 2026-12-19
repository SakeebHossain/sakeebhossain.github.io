import { PAL, gymFloor, athlete, text, rect, circle } from "../draw.js";

export default {
  id: "net-spike",
  name: "Net Spike",
  command: "Spike!",
  hint: "Hit when the ball is at its peak, not your jump.",
  practiceName: "Net Spike",
  durationMs: 5500,
  buttons: { action: true, up: false, down: false, left: false, right: false },
  create(level) {
    return {
      level,
      t: 0,
      jumped: false,
      jumpT: 0,
      spiked: false,
      result: "playing",
      set: level === 1 ? "high" : level === 2 ? "far" : "low",
    };
  },
  update(state, input, dt) {
    if (state.result !== "playing") return;
    state.t += dt;
    if (state.level === 3 && state.t > 280 && !state.jumped) {
      state.jumped = true;
      state.jumpT = 0;
    }
    if (input.actionPressed && !state.spiked) {
      if (state.level !== 3) {
        state.jumped = true;
        state.jumpT = 0;
      }
      state.spiked = true;
      const peakT = state.set === "high" ? 900 : state.set === "far" ? 1100 : 620;
      if (Math.abs(state.t - peakT) < 140) state.result = "win";
      else state.result = "lose";
    }
    if (state.jumped) state.jumpT += dt;
    const endT = state.set === "far" ? 1600 : 1400;
    if (state.t > endT && state.result === "playing") state.result = "lose";
  },
  draw(ctx, state, w, h) {
    gymFloor(ctx, w, h, "#2a3a58");
    rect(ctx, 238, 80, 4, 140, PAL.white);
    const peakT = state.set === "high" ? 900 : state.set === "far" ? 1100 : 620;
    const p = Math.min(1.4, state.t / peakT);
    let bx, by;
    if (state.set === "far") {
      bx = 120 + p * 140;
      by = 170 - Math.sin(Math.min(1, p) * Math.PI) * 90;
    } else if (state.set === "low") {
      bx = 200 + p * 40;
      by = 160 - Math.sin(Math.min(1, p) * Math.PI) * 50;
    } else {
      bx = 180 + p * 50;
      by = 170 - Math.sin(Math.min(1, p) * Math.PI) * 110;
    }
    circle(ctx, bx, by, 8, PAL.gold);
    const jy = state.jumped ? 190 - Math.sin(Math.min(1, state.jumpT / 400) * Math.PI) * 40 : 200;
    athlete(ctx, 150, jy, { color: PAL.lime, arm: state.spiked ? 1 : 0 });
    athlete(ctx, 90, 200, { color: PAL.teal, scale: 0.9 });
    text(ctx, "Spike the ball at its peak", w / 2, 28, { size: 12, color: PAL.white });
  },
  status(state) { return state.result; },
};
