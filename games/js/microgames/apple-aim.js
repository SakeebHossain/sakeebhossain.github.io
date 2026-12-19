import { PAL, gymFloor, athlete, text, rect, circle, clamp, hitCircle } from "../draw.js";

export default {
  id: "apple-aim",
  name: "Apple Aim",
  command: "Shoot!",
  hint: "Hold to raise aim, release to fire.",
  practiceName: "Apple Aim",
  durationMs: 5500,
  buttons: { action: true, up: false, down: false, left: false, right: false },
  create(level) {
    const scale = level === 1 ? 1 : level === 2 ? 0.78 : 0.58;
    return {
      level,
      scale,
      aim: 0.25,
      charging: false,
      shots: [],
      hit: false,
      result: "playing",
      statueX: 360,
      statueY: 200 - (1 - scale) * 10,
      appleR: 10 * scale + 4,
    };
  },
  update(state, input, dt) {
    if (state.result !== "playing") return;
    if (input.actionHeld) {
      state.charging = true;
      state.aim = clamp(state.aim + dt * 0.00055, 0.08, 1.15);
    }
    if (input.actionReleased && state.charging) {
      const ang = -0.15 - state.aim * 0.85;
      const spd = 0.28 + state.aim * 0.22;
      state.shots.push({
        x: 92,
        y: 168,
        vx: Math.cos(ang) * spd * 18,
        vy: Math.sin(ang) * spd * 18,
      });
      state.charging = false;
      state.aim = 0.25;
    }
    const appleX = state.statueX;
    const appleY = state.statueY - 58 * state.scale;
    for (const s of state.shots) {
      s.x += s.vx * (dt / 16.67);
      s.y += s.vy * (dt / 16.67);
      s.vy += 0.18 * (dt / 16.67);
      if (hitCircle(s.x, s.y, 4, appleX, appleY, state.appleR)) {
        state.hit = true;
        state.result = "win";
      }
    }
    state.shots = state.shots.filter((s) => s.x < 500 && s.y < 280 && s.y > -20);
  },
  draw(ctx, state, w, h) {
    gymFloor(ctx, w, h, "#243056");
    athlete(ctx, 70, 198, { color: PAL.teal, arm: state.charging ? 1 : 0.2 });
    const sc = state.scale;
    const sx = state.statueX;
    const sy = state.statueY;
    rect(ctx, sx - 16 * sc, sy - 40 * sc, 32 * sc, 40 * sc, "#8d93a8");
    circle(ctx, sx, sy - 50 * sc, 12 * sc, "#a8aec0");
    circle(ctx, sx, sy - 58 * sc, state.appleR, PAL.red);
    rect(ctx, sx - 1, sy - 58 * sc - state.appleR - 4, 3, 6, PAL.lime);
    const ang = -0.15 - state.aim * 0.85;
    ctx.strokeStyle = PAL.gold;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(92, 168);
    ctx.lineTo(92 + Math.cos(ang) * 46, 168 + Math.sin(ang) * 46);
    ctx.stroke();
    for (const s of state.shots) circle(ctx, s.x, s.y, 4, PAL.gold);
    text(ctx, "Hold to aim · release to fire", w / 2, 28, { size: 12, color: PAL.white });
  },
  status(state) { return state.result; },
};
