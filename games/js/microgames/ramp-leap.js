import { PAL, clear, athlete, text, rect, circle } from "../draw.js";

export default {
  id: "ramp-leap",
  name: "Ramp Leap",
  command: "Jump!",
  hint: "Jump on the flashing zone to clear the tree.",
  practiceName: "Ramp Leap",
  durationMs: 5000,
  buttons: { action: true, up: false, down: false, left: false, right: false },
  create(level) {
    const zoneW = level === 1 ? 70 : level === 2 ? 46 : 28;
    return {
      level,
      x: 40,
      y: 150,
      vx: 0.16 + level * 0.02,
      vy: 0,
      jumping: false,
      zoneX: 210,
      zoneW,
      treeX: 310,
      flash: 0,
      result: "playing",
      jumped: false,
    };
  },
  update(state, input, dt) {
    if (state.result !== "playing") return;
    state.flash += dt;
    state.x += state.vx * dt;
    const slope = 150 + (state.x - 40) * 0.12;
    if (!state.jumping) {
      state.y = slope;
      if (input.actionPressed) {
        const on = state.x > state.zoneX && state.x < state.zoneX + state.zoneW;
        state.jumping = true;
        state.jumped = on;
        state.vy = on ? -0.28 : -0.12;
      }
    } else {
      state.vy += 0.00055 * dt;
      state.y += state.vy * dt;
      if (state.y >= slope) {
        state.y = slope;
        state.jumping = false;
        state.vy = 0;
      }
    }
    if (state.x > state.treeX - 8 && state.x < state.treeX + 18) {
      const treeTop = slope - 36;
      if (state.y > treeTop) state.result = "lose";
    }
    if (state.x > state.treeX + 30 && state.result === "playing") {
      state.result = state.jumped ? "win" : "lose";
    }
    if (state.x > 470) state.result = state.jumped ? "win" : "lose";
  },
  draw(ctx, state, w, h) {
    clear(ctx, w, h, "#87b8e0");
    ctx.fillStyle = "#e8f0ff";
    ctx.beginPath();
    ctx.moveTo(0, 150);
    ctx.lineTo(w, 150 + 430 * 0.12);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.fill();
    const pulse = Math.sin(state.flash / 80) > 0;
    rect(ctx, state.zoneX, 168, state.zoneW, 10, pulse ? PAL.gold : PAL.orange);
    rect(ctx, state.treeX, 150 + (state.treeX - 40) * 0.12 - 40, 10, 40, "#2a5a28");
    circle(ctx, state.treeX + 5, 150 + (state.treeX - 40) * 0.12 - 48, 16, "#1e7a32");
    athlete(ctx, state.x, state.y, { color: PAL.pink, crouch: state.jumping ? 0 : 0.4 });
    text(ctx, "Jump on the flash", w / 2, 28, { size: 12, color: PAL.ink });
  },
  status(state) { return state.result; },
};
