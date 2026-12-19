import { PAL, clear, athlete, text, circle } from "../draw.js";

export default {
  id: "ice-sweep",
  name: "Ice Sweep",
  command: "Curl!",
  hint: "Tap to sweep. Too much speed overshoots.",
  practiceName: "Ice Sweep",
  durationMs: 6000,
  buttons: { action: true, up: false, down: false, left: false, right: false },
  create(level) {
    return {
      level,
      x: 50,
      y: 150,
      vx: 28,
      ringX: 340,
      ringR: level === 1 ? 32 : level === 2 ? 22 : 14,
      result: "playing",
    };
  },
  update(state, input, dt) {
    if (state.result !== "playing") return;
    const t = dt / 1000;
    if (input.actionPressed) state.vx += 62;
    state.vx *= Math.pow(0.42, t);
    if (state.vx < 6) state.vx = 0;
    state.x += state.vx * t;
    const d = Math.abs(state.x - state.ringX);
    if (state.vx === 0) {
      state.result = d <= state.ringR ? "win" : "lose";
    }
    if (state.x > state.ringX + state.ringR + 36) state.result = "lose";
    if (state.x > 470) state.result = "lose";
  },
  draw(ctx, state, w, h) {
    clear(ctx, w, h, "#cfe8f5");
    ctx.strokeStyle = PAL.red;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(state.ringX, state.y, state.ringR + 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = "#2a8a44";
    ctx.beginPath();
    ctx.arc(state.ringX, state.y, state.ringR, 0, Math.PI * 2);
    ctx.stroke();
    circle(ctx, state.ringX, state.y, 4, PAL.gold);
    athlete(ctx, state.x - 28, 188, { color: PAL.teal, crouch: 0.5 });
    circle(ctx, state.x, state.y, 10, "#445");
    text(ctx, "Sweep into the ring  ·  speed " + Math.round(state.vx), w / 2, 36, { size: 12, color: PAL.ink });
  },
  status(state) { return state.result; },
};
