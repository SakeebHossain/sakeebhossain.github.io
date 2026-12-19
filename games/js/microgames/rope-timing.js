import { PAL, gymFloor, athlete, text, circle } from "../draw.js";

export default {
  id: "rope-timing",
  name: "Rope Timing",
  command: "Jump!",
  hint: "Jump when the rope reaches the feet.",
  practiceName: "Rope Timing",
  durationMs: 5500,
  buttons: { action: true, up: false, down: false, left: false, right: false },
  create(level) {
    return {
      level,
      ang: -Math.PI / 2,
      spd: 0.0055 + level * 0.0012,
      jumped: false,
      jumpT: 0,
      air: level === 1 ? 280 : level === 2 ? 200 : 140,
      window: level === 1 ? 0.55 : level === 2 ? 0.38 : 0.26,
      result: "playing",
      kind: level === 1 ? "kid" : level === 2 ? "robot" : "boulder",
      passed: 0,
      need: 1,
    };
  },
  update(state, input, dt) {
    if (state.result !== "playing") return;
    const prev = state.ang;
    state.ang += state.spd * dt;
    if (state.ang > Math.PI * 1.5) state.ang -= Math.PI * 2;
    if (input.actionPressed && !state.jumped) {
      state.jumped = true;
      state.jumpT = state.air;
    }
    if (state.jumped) {
      state.jumpT -= dt;
      if (state.jumpT <= 0) state.jumped = false;
    }
    const atFeet = Math.sin(state.ang) > 0.72;
    const crossed = prev < Math.PI / 2 && state.ang >= Math.PI / 2;
    if (crossed || (atFeet && Math.abs(state.ang - Math.PI / 2) < 0.08)) {
      if (state.jumped) {
        state.passed += 1;
        if (state.passed >= state.need) state.result = "win";
      } else {
        state.result = "lose";
      }
    }
  },
  draw(ctx, state, w, h) {
    gymFloor(ctx, w, h, "#3a2848");
    const cx = 240, cy = 150, r = 70;
    const rx = cx + Math.cos(state.ang) * r;
    const ry = cy + Math.sin(state.ang) * r;
    ctx.strokeStyle = PAL.gold;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - r, cy);
    ctx.quadraticCurveTo(rx, ry, cx + r, cy);
    ctx.stroke();
    circle(ctx, cx - r, cy, 6, PAL.pink);
    circle(ctx, cx + r, cy, 6, PAL.pink);
    const hop = state.jumped ? 18 : 0;
    if (state.kind === "boulder") {
      circle(ctx, 240, 188 - hop, 16, "#8a8f9a");
      circle(ctx, 234, 184 - hop, 3, PAL.ink);
      circle(ctx, 246, 184 - hop, 3, PAL.ink);
    } else if (state.kind === "robot") {
      athlete(ctx, 240, 200 - hop, { color: "#8ad", visor: true, scale: 0.95 });
    } else {
      athlete(ctx, 240, 200 - hop, { color: PAL.lime, scale: 0.85 });
    }
    text(ctx, state.kind.toUpperCase() + "  ·  jump the rope", w / 2, 28, { size: 12, color: PAL.white });
  },
  status(state) { return state.result; },
};
