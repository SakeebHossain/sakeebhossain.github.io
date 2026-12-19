import { PAL, clear, athlete, text, rect, circle, clamp } from "../draw.js";

export default {
  id: "green-putt",
  name: "Green Putt",
  command: "Sink it!",
  hint: "Aim with Up/Down, then putt.",
  practiceName: "Green Putt",
  durationMs: 5500,
  buttons: { action: true, up: true, down: true, left: false, right: false },
  create(level, rng) {
    const holeX = level === 1 ? 360 : level === 2 ? 390 : 410;
    return {
      level,
      aim: rng.range(-0.15, 0.15),
      guide: level === 1 ? 90 : level === 2 ? 50 : 24,
      holeX,
      holeY: 150,
      holeR: level === 1 ? 14 : level === 2 ? 10 : 7,
      ballX: 90,
      ballY: 150,
      vx: 0,
      vy: 0,
      rolling: false,
      result: "playing",
    };
  },
  update(state, input, dt) {
    if (state.result !== "playing") return;
    if (!state.rolling) {
      if (input.upHeld) state.aim -= 0.0012 * dt;
      if (input.downHeld) state.aim += 0.0012 * dt;
      state.aim = clamp(state.aim, -0.45, 0.45);
      if (input.actionPressed) {
        state.rolling = true;
        const spd = 0.22;
        state.vx = Math.cos(state.aim) * spd;
        state.vy = Math.sin(state.aim) * spd;
      }
    } else {
      state.ballX += state.vx * dt;
      state.ballY += state.vy * dt;
      state.vx *= 0.992;
      state.vy *= 0.992;
      const d = Math.hypot(state.ballX - state.holeX, state.ballY - state.holeY);
      if (d < state.holeR && Math.hypot(state.vx, state.vy) < 0.18) {
        state.result = "win";
      } else if (state.ballX > 470 || state.ballX < 10 || state.ballY < 70 || state.ballY > 230) {
        state.result = "lose";
      } else if (Math.hypot(state.vx, state.vy) < 0.012) {
        state.result = d < state.holeR + 2 ? "win" : "lose";
      }
    }
  },
  draw(ctx, state, w, h) {
    clear(ctx, w, h, "#1a5a32");
    rect(ctx, 20, 80, 440, 140, "#2f8a48");
    circle(ctx, state.holeX, state.holeY, state.holeR, "#0a2010");
    rect(ctx, state.holeX, state.holeY - 28, 2, 28, PAL.white);
    circle(ctx, state.holeX + 6, state.holeY - 24, 6, PAL.pink);
    athlete(ctx, 60, 188, { color: PAL.gold, crouch: 0.4 });
    if (!state.rolling) {
      ctx.strokeStyle = PAL.gold;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(state.ballX, state.ballY);
      ctx.lineTo(state.ballX + Math.cos(state.aim) * state.guide, state.ballY + Math.sin(state.aim) * state.guide);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    circle(ctx, state.ballX, state.ballY, 5, PAL.white);
    text(ctx, "Aim · putt", w / 2, 36, { size: 12, color: PAL.white });
  },
  status(state) { return state.result; },
};
