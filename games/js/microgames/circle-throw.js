import { PAL, gymFloor, athlete, text, circle, clamp } from "../draw.js";

export default {
  id: "circle-throw",
  name: "Circle Throw",
  command: "Toss!",
  hint: "Release when facing the fair zone.",
  practiceName: "Circle Throw",
  durationMs: 5500,
  buttons: { action: true, up: false, down: false, left: false, right: false },
  create(level) {
    const zone = level === 1 ? 0.7 : level === 2 ? 0.45 : 0.28;
    return {
      level,
      ang: 0,
      spin: 0.0045 + level * 0.0012,
      zone,
      thrown: false,
      hx: 240,
      hy: 150,
      tx: 240,
      ty: 150,
      tvx: 0,
      tvy: 0,
      result: "playing",
    };
  },
  update(state, input, dt) {
    if (state.result !== "playing") return;
    if (!state.thrown) {
      state.ang += state.spin * dt;
      if (input.actionPressed) {
        state.thrown = true;
        const a = state.ang;
        state.tvx = Math.cos(a) * 0.22;
        state.tvy = Math.sin(a) * 0.22;
      }
    } else {
      state.tx += state.tvx * dt;
      state.ty += state.tvy * dt;
      const dx = state.tx - 240;
      const dy = state.ty - 150;
      const dist = Math.hypot(dx, dy);
      if (dist > 92) {
        const landAng = Math.atan2(dy, dx);
        let d = landAng - 0;
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
        // fair zone faces right (angle 0)
        state.result = Math.abs(d) <= state.zone ? "win" : "lose";
      }
    }
  },
  draw(ctx, state, w, h) {
    gymFloor(ctx, w, h, "#3a3050");
    ctx.beginPath();
    ctx.arc(240, 150, 92, 0, Math.PI * 2);
    ctx.strokeStyle = "#667";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(240, 150, 92, -state.zone, state.zone);
    ctx.strokeStyle = PAL.lime;
    ctx.lineWidth = 10;
    ctx.stroke();
    const faceX = 240 + Math.cos(state.ang) * 28;
    const faceY = 150 + Math.sin(state.ang) * 28;
    athlete(ctx, 240, 168, { color: PAL.orange, face: Math.cos(state.ang) >= 0 ? 1 : -1 });
    circle(ctx, faceX, faceY, 4, PAL.gold);
    if (state.thrown) circle(ctx, state.tx, state.ty, 8, "#888");
    else circle(ctx, faceX, faceY, 8, "#888");
    text(ctx, "Toss into the lime arc", w / 2, 28, { size: 12, color: PAL.white });
  },
  status(state) { return state.result; },
};
void clamp;
