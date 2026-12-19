import { PAL, gymFloor, athlete, text, circle, clamp } from "../draw.js";

export default {
  id: "glove-catch",
  name: "Glove Catch",
  command: "Catch!",
  hint: "Move the glove under the falling ball.",
  practiceName: "Glove Catch",
  durationMs: 5000,
  buttons: { action: false, up: false, down: false, left: true, right: true },
  create(level, rng) {
    return {
      level,
      gloveR: level === 1 ? 22 : level === 2 ? 15 : 10,
      x: 240,
      ballX: rng.range(80, 400),
      ballY: 20,
      vx: rng.range(-0.6, 0.6),
      vy: 0.4,
      t: 0,
      result: "playing",
    };
  },
  update(state, input, dt) {
    if (state.result !== "playing") return;
    const step = 0.22 * dt;
    if (input.leftHeld) state.x -= step;
    if (input.rightHeld) state.x += step;
    state.x = clamp(state.x, 30, 450);
    state.t += dt;
    state.vy += 0.012 * dt;
    state.ballX += state.vx * dt * 0.12;
    state.ballY += state.vy * dt * 0.12;
    const gloveY = 200;
    const dx = state.ballX - state.x;
    const dy = state.ballY - gloveY;
    if (dy > -8 && dy < 16 && Math.abs(dx) < state.gloveR + 6) {
      state.result = "win";
    } else if (state.ballY > 230) {
      state.result = "lose";
    }
  },
  draw(ctx, state, w, h) {
    gymFloor(ctx, w, h, "#1e3a28");
    circle(ctx, 40, 40, 10, PAL.white);
    circle(ctx, state.ballX, state.ballY, 7, PAL.white);
    athlete(ctx, state.x, 214, { color: PAL.pink, scale: 1.05 });
    ctx.beginPath();
    ctx.ellipse(state.x + 16, 198, state.gloveR, state.gloveR * 0.7, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#c9843a";
    ctx.fill();
    text(ctx, "Move to catch", w / 2, 28, { size: 12, color: PAL.white });
  },
  status(state) { return state.result; },
};
