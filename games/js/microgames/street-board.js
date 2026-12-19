import { PAL, gymFloor, athlete, text, rect } from "../draw.js";

export default {
  id: "street-board",
  name: "Street Board",
  command: "Jump!",
  hint: "Jump walls and bumps. Duck bars on level 3.",
  practiceName: "Street Board",
  durationMs: 6500,
  buttons: { action: true, up: false, down: true, left: false, right: false },
  commandForLevel() {
    return "Jump!";
  },
  create(level) {
    const obs = [];
    if (level === 1) obs.push({ type: "wall", x: 300 });
    else if (level === 2) obs.push({ type: "bump", x: 220 }, { type: "wall", x: 340 });
    else obs.push({ type: "bump", x: 180 }, { type: "bar", x: 270 }, { type: "wall", x: 360 });
    return {
      level,
      x: 40,
      y: 190,
      vy: 0,
      jumping: false,
      duck: false,
      obs,
      result: "playing",
      speed: 0.15,
    };
  },
  update(state, input, dt) {
    if (state.result !== "playing") return;
    state.x += state.speed * dt;
    state.duck = input.downHeld;
    if (input.actionPressed && !state.jumping && !state.duck) {
      state.jumping = true;
      state.vy = -0.3;
    }
    if (state.jumping) {
      state.vy += 0.0007 * dt;
      state.y += state.vy * dt;
      if (state.y >= 190) {
        state.y = 190;
        state.jumping = false;
      }
    }
    for (const o of state.obs) {
      if (state.x > o.x - 10 && state.x < o.x + 16) {
        if (o.type === "bar") {
          if (!state.duck) state.result = "lose";
        } else if (o.type === "bump") {
          if (!state.jumping || state.y > 172) state.result = "lose";
        } else if (o.type === "wall") {
          if (!state.jumping || state.y > 160) state.result = "lose";
        }
      }
    }
    if (state.x > 450) state.result = "win";
  },
  draw(ctx, state, w, h) {
    gymFloor(ctx, w, h, "#3a3a3a");
    rect(ctx, 0, 200, w, 8, PAL.gold);
    for (const o of state.obs) {
      if (o.type === "wall") rect(ctx, o.x, 160, 16, 40, PAL.pink);
      if (o.type === "bump") rect(ctx, o.x, 184, 22, 16, PAL.orange);
      if (o.type === "bar") {
        rect(ctx, o.x, 150, 8, 28, PAL.ice);
        rect(ctx, o.x - 10, 150, 28, 6, PAL.ice);
        text(ctx, "DUCK!", o.x, 130, { size: 12, color: PAL.gold });
      }
    }
    athlete(ctx, state.x, state.y, {
      color: PAL.lime,
      crouch: state.duck ? 1 : state.jumping ? 0 : 0.2,
    });
    rect(ctx, state.x - 14, state.y + 12, 28, 4, PAL.gold);
    text(ctx, state.level === 3 ? "Jump · duck the bar · jump" : "Jump obstacles", w / 2, 28, { size: 12, color: PAL.white });
  },
  status(state) { return state.result; },
};
