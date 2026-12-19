import { PAL, gymFloor, athlete, text, rect, circle } from "../draw.js";

export default {
  id: "ring-bout",
  name: "Ring Bout",
  command: "Knock out!",
  hint: "Dodge the flash, then punch while guard is down.",
  practiceName: "Ring Bout",
  durationMs: 14000,
  buttons: { action: true, up: false, down: false, left: true, right: true },
  create(level) {
    return {
      level,
      foeHearts: level === 1 ? 3 : level === 2 ? 4 : 5,
      meHearts: 3,
      px: 150,
      fx: 330,
      phase: "idle",
      t: 0,
      flash: false,
      guardDown: false,
      punchSide: 1,
      result: "playing",
      inv: 0,
      dodgeNeed: 1,
    };
  },
  update(state, input, dt) {
    if (state.result !== "playing") return;
    state.t += dt;
    if (state.inv > 0) state.inv -= dt;
    if (input.leftHeld) state.px -= 0.16 * dt;
    if (input.rightHeld) state.px += 0.16 * dt;
    if (state.px < 80) state.px = 80;
    if (state.px > 240) state.px = 240;

    if (state.phase === "idle") {
      if (state.t > 500) {
        state.phase = "tell";
        state.t = 0;
        state.flash = true;
        state.punchSide = Math.random() < 0.5 ? -1 : 1;
      }
    } else if (state.phase === "tell") {
      if (state.t > 420) {
        state.phase = "strike";
        state.t = 0;
        state.flash = false;
        const dodged = (state.punchSide < 0 && state.px < 140) || (state.punchSide > 0 && state.px > 180);
        if (!dodged && state.inv <= 0) {
          state.meHearts -= 1;
          state.inv = 400;
          if (state.meHearts <= 0) state.result = "lose";
        }
      }
    } else if (state.phase === "strike") {
      if (state.t > 280) {
        state.phase = "open";
        state.t = 0;
        state.guardDown = true;
      }
    } else if (state.phase === "open") {
      if (input.actionPressed && state.guardDown) {
        if (Math.abs(state.px - 210) < 70) {
          state.foeHearts -= 1;
          state.guardDown = false;
          if (state.foeHearts <= 0) state.result = "win";
          else {
            state.phase = "idle";
            state.t = 0;
          }
        }
      }
      if (state.t > 900) {
        state.guardDown = false;
        state.phase = "idle";
        state.t = 0;
      }
    }
  },
  draw(ctx, state, w, h) {
    gymFloor(ctx, w, h, "#4a2030");
    rect(ctx, 40, 70, 400, 8, PAL.gold);
    rect(ctx, 40, 200, 400, 8, PAL.gold);
    const flash = state.flash && Math.floor(state.t / 60) % 2 === 0;
    athlete(ctx, state.fx, 188, {
      color: flash ? PAL.gold : PAL.orange,
      face: -1,
      arm: state.phase === "strike" ? 1 : 0,
    });
    athlete(ctx, state.px, 188, { color: PAL.lime, arm: 0.2, visor: true });
    for (let i = 0; i < 5; i++) {
      if (i < state.foeHearts) circle(ctx, 300 + i * 16, 36, 6, PAL.pink);
      if (i < 3) circle(ctx, 40 + i * 16, 36, 6, i < state.meHearts ? PAL.lime : "#333");
    }
    if (state.guardDown) text(ctx, "PUNCH!", w / 2, 70, { size: 18, color: PAL.gold });
    else if (state.flash) text(ctx, state.punchSide < 0 ? "DODGE LEFT" : "DODGE RIGHT", w / 2, 70, { size: 14, color: PAL.ice });
    text(ctx, "Ring Bout", w / 2, 250, { size: 12, color: PAL.white });
  },
  status(state) { return state.result; },
};
