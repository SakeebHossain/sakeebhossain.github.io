import { PAL, clear, athlete, text, rect, circle, clamp } from "../draw.js";

function makeClouds(level) {
  const rows = [];
  const dirs = level === 2 ? [1, -1, 1, -1] : [1, 1, 1, 1];
  const spd = level === 3 ? 48 : level === 2 ? 32 : 18;
  const startX = [170, 190, 160, 185];
  for (let i = 0; i < 4; i++) {
    rows.push({
      y: 188 - i * 36,
      x: startX[i],
      w: 108,
      dir: dirs[i],
      spd,
    });
  }
  return rows;
}

export default {
  id: "cloud-climb",
  name: "Cloud Climb",
  command: "Jump!",
  hint: "Jump across moving clouds to the flag.",
  practiceName: "Cloud Climb",
  durationMs: 7500,
  buttons: { action: true, up: false, down: false, left: true, right: true },
  create(level) {
    return {
      level,
      clouds: makeClouds(level),
      x: 240,
      y: 228,
      vx: 0,
      vy: 0,
      onGround: true,
      result: "playing",
    };
  },
  update(state, input, dt) {
    if (state.result !== "playing") return;
    const t = dt / 1000;
    for (const c of state.clouds) {
      c.x += c.dir * c.spd * t;
      if (c.x < 16) { c.x = 16; c.dir = 1; }
      if (c.x + c.w > 464) { c.x = 464 - c.w; c.dir = -1; }
    }
    if (input.leftHeld) state.vx = -130;
    else if (input.rightHeld) state.vx = 130;
    else state.vx *= 0.7;
    if ((input.actionPressed || input.upPressed) && state.onGround) {
      state.vy = -310;
      state.onGround = false;
    }
    state.vy += 820 * t;
    state.x = clamp(state.x + state.vx * t, 16, 464);
    const prevY = state.y;
    state.y += state.vy * t;
    state.onGround = false;
    if (state.y >= 228) {
      state.y = 228;
      state.vy = 0;
      state.onGround = true;
    }
    if (state.vy >= 0) {
      for (const c of state.clouds) {
        const over = state.x > c.x - 10 && state.x < c.x + c.w + 10;
        if (over && prevY <= c.y + 12 && state.y >= c.y - 2 && state.y <= c.y + 20) {
          state.y = c.y;
          state.vy = 0;
          state.onGround = true;
        }
      }
      if (state.x > 196 && state.x < 284 && prevY <= 82 && state.y >= 68 && state.y <= 90) {
        state.y = 70;
        state.vy = 0;
        state.onGround = true;
      }
    }
    if (state.y > 260) state.result = "lose";
    if (state.y <= 78 && state.x > 200 && state.x < 280) state.result = "win";
  },
  draw(ctx, state, w, h) {
    clear(ctx, w, h, "#5aa0d8");
    rect(ctx, 0, 228, w, 42, "#3d7a38");
    rect(ctx, 200, 70, 80, 10, PAL.lime);
    rect(ctx, 236, 28, 4, 42, PAL.white);
    rect(ctx, 240, 28, 18, 12, PAL.pink);
    for (const c of state.clouds) {
      circle(ctx, c.x + 18, c.y + 6, 14, PAL.white);
      circle(ctx, c.x + 42, c.y + 2, 18, PAL.white);
      circle(ctx, c.x + 66, c.y + 8, 13, PAL.white);
    }
    athlete(ctx, state.x, state.y, { color: PAL.gold, crouch: state.onGround ? 0 : 0.3 });
    text(ctx, "Climb to the flag", w / 2, 18, { size: 12, color: PAL.ink });
  },
  status(state) { return state.result; },
};
