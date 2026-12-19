import { PAL, gymFloor, athlete, text, rect, circle } from "../draw.js";

export default {
  id: "sky-bell",
  name: "Sky Bell",
  command: "Bounce!",
  hint: "Press only at the bottom, matching the target height.",
  practiceName: "Sky Bell",
  durationMs: 6000,
  buttons: { action: true, up: false, down: false, left: false, right: false },
  create(level) {
    const target = level === 1 ? "low" : level === 2 ? "mid" : "high";
    return {
      level,
      target,
      t: 0,
      cycle: ["low", "mid", "high", "mid"],
      idx: 0,
      used: false,
      flying: false,
      fy: 190,
      result: "playing",
      height: { low: 40, mid: 80, high: 120 },
    };
  },
  update(state, input, dt) {
    if (state.result !== "playing") return;
    if (!state.flying) {
      state.t += dt;
      const period = 700;
      const phase = (state.t % period) / period;
      const atBottom = phase < 0.08 || phase > 0.92;
      if (phase > 0.92 && state._wasHigh) {
        state.idx = (state.idx + 1) % state.cycle.length;
        state._wasHigh = false;
      }
      if (phase > 0.4 && phase < 0.6) state._wasHigh = true;
      if (input.actionPressed) {
        if (state.used) return;
        state.used = true;
        if (!atBottom) {
          state.result = "lose";
          return;
        }
        const upcoming = state.cycle[state.idx];
        state.flying = true;
        state.bounceKind = upcoming;
        state.fy = 190;
        state.ft = 0;
        if (upcoming !== state.target) state._bad = true;
      }
    } else {
      state.ft += dt;
      const h = state.height[state.bounceKind];
      const p = Math.min(1, state.ft / 700);
      state.fy = 190 - Math.sin(p * Math.PI) * h;
      const bellY = 190 - state.height[state.target];
      if (p > 0.45 && p < 0.55 && !state._bad && Math.abs(state.fy - bellY) < 14) {
        state.result = "win";
      }
      if (p >= 1) state.result = state.result === "win" ? "win" : "lose";
    }
  },
  draw(ctx, state, w, h) {
    gymFloor(ctx, w, h, "#243050");
    const bellY = 190 - state.height[state.target];
    rect(ctx, 300, 40, 4, bellY - 40, "#888");
    circle(ctx, 302, bellY, 12, PAL.gold);
    const period = 700;
    const phase = (state.t % period) / period;
    const preview = state.cycle[state.idx];
    const y = state.flying ? state.fy : 190 - Math.sin(phase * Math.PI) * state.height[preview];
    athlete(ctx, 180, y, { color: PAL.pink, crouch: y > 180 ? 0.5 : 0 });
    rect(ctx, 140, 200, 80, 8, PAL.lime);
    text(ctx, "TARGET: " + state.target.toUpperCase(), w / 2, 28, { size: 16, color: PAL.gold });
    text(ctx, "Press at the bottom", w / 2, 250, { size: 12, color: PAL.white });
  },
  status(state) { return state.result; },
};
