import { PAL, gymFloor, athlete, text, rect } from "../draw.js";

export default {
  id: "bar-lift",
  name: "Bar Lift",
  command: "Lift!",
  hint: "Mash Action, then press Up when shown.",
  practiceName: "Bar Lift",
  durationMs: 6500,
  buttons: { action: true, up: true, down: false, left: false, right: false },
  create(level) {
    const sets = level === 1 ? 1 : level === 2 ? 2 : 2;
    const extra = level === 3;
    return {
      level,
      setsNeeded: extra ? 2 : sets,
      setsDone: 0,
      mash: 0,
      need: 8 + level * 2,
      phase: "mash",
      idle: 0,
      result: "playing",
      barY: 150,
    };
  },
  update(state, input, dt) {
    if (state.result !== "playing") return;
    state.idle += dt;
    if (state.idle > 1600) {
      state.result = "lose";
      return;
    }
    if (state.phase === "mash") {
      if (input.actionPressed) {
        state.mash += 1;
        state.idle = 0;
        state.barY = 150 - state.mash * 3;
      }
      if (state.mash >= state.need) {
        state.phase = "up";
        state.idle = 0;
      }
    } else if (state.phase === "up") {
      if (input.upPressed || input.actionPressed) {
        state.idle = 0;
        state.setsDone += 1;
        state.mash = 0;
        state.barY = 150;
        if (state.setsDone >= state.setsNeeded && state.level < 3) {
          state.result = "win";
        } else if (state.level === 3 && state.setsDone >= 2) {
          state.result = "win";
        } else if (state.level === 2 && state.setsDone >= 2) {
          state.result = "win";
        } else {
          state.phase = "mash";
        }
      }
      if (input.downPressed || input.leftPressed || input.rightPressed) {
        state.result = "lose";
      }
    }
  },
  draw(ctx, state, w, h) {
    gymFloor(ctx, w, h, "#303048");
    athlete(ctx, 240, 210, { color: PAL.pink, arm: state.phase === "up" ? 1 : 0.2 });
    rect(ctx, 170, state.barY, 140, 8, "#bbb");
    circleish(ctx, 170, state.barY + 4);
    circleish(ctx, 310, state.barY + 4);
    if (state.phase === "mash") {
      text(ctx, "MASH ACTION  " + state.mash + "/" + state.need, w / 2, 40, { size: 16, color: PAL.gold });
    } else {
      text(ctx, "UP!", w / 2, 40, { size: 28, color: PAL.lime });
    }
    text(ctx, "Sets " + state.setsDone + " / " + (state.level === 1 ? 1 : 2), w / 2, 250, { size: 12, color: PAL.white });
  },
  status(state) { return state.result; },
};

function circleish(ctx, x, y) {
  ctx.beginPath();
  ctx.arc(x, y, 12, 0, Math.PI * 2);
  ctx.fillStyle = "#444";
  ctx.fill();
}
