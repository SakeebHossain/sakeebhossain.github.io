import { PAL, gymFloor, athlete, text, rect, circle } from "../draw.js";

export default {
  id: "high-shot",
  name: "High Shot",
  command: "Shoot!",
  hint: "Shoot at the peak of the jump.",
  practiceName: "High Shot",
  durationMs: 5000,
  buttons: { action: true, up: false, down: false, left: false, right: false },
  create(level) {
    return {
      level,
      t: 0,
      hoopY: level === 1 ? 90 : level === 2 ? 70 : 52,
      shot: false,
      ballX: 150,
      ballY: 180,
      bvx: 0,
      bvy: 0,
      result: "playing",
      jumped: false,
    };
  },
  update(state, input, dt) {
    if (state.result !== "playing") return;
    if (!state.shot) {
      state.t += dt;
      const phase = Math.min(1, state.t / 900);
      const py = 190 - Math.sin(phase * Math.PI) * (70 + (3 - state.level) * 4);
      if (input.actionPressed) {
        state.shot = true;
        const peak = phase > 0.38 && phase < 0.62;
        state.ballX = 158;
        state.ballY = py - 10;
        state.bvx = peak ? 0.22 : 0.16;
        state.bvy = peak ? -0.18 - (90 - state.hoopY) * 0.001 : -0.08;
        if (!peak) state._miss = true;
      }
      if (phase >= 1 && !state.shot) state.result = "lose";
    } else {
      state.ballX += state.bvx * dt;
      state.ballY += state.bvy * dt;
      state.bvy += 0.00045 * dt;
      if (Math.abs(state.ballX - 340) < 16 && Math.abs(state.ballY - state.hoopY) < 12 && state.bvy > 0) {
        state.result = "win";
      }
      if (state.ballY > 250 || state.ballX > 470) {
        state.result = state._miss ? "lose" : (Math.abs(state.ballX - 340) < 22 ? "win" : "lose");
      }
    }
  },
  draw(ctx, state, w, h) {
    gymFloor(ctx, w, h, "#3a2a18");
    rect(ctx, 348, state.hoopY - 30, 6, 90, "#888");
    ctx.strokeStyle = PAL.orange;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(340, state.hoopY, 16, 6, 0, 0, Math.PI * 2);
    ctx.stroke();
    const phase = Math.min(1, state.t / 900);
    const py = state.shot ? 190 : 190 - Math.sin(phase * Math.PI) * (70 + (3 - state.level) * 4);
    athlete(ctx, 150, py, { color: PAL.lime, crouch: state.shot ? 0 : 0.2 });
    if (!state.shot) circle(ctx, 164, py - 18, 7, PAL.orange);
    else circle(ctx, state.ballX, state.ballY, 7, PAL.orange);
    text(ctx, "Shoot at the peak", w / 2, 28, { size: 12, color: PAL.white });
  },
  status(state) { return state.result; },
};
