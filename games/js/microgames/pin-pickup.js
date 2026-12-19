import { PAL, gymFloor, athlete, text, rect, circle } from "../draw.js";

function pinsFor(level) {
  if (level === 1) return [{ x: 360, y: 150, down: false }];
  if (level === 2) return [
    { x: 348, y: 150, down: false },
    { x: 378, y: 150, down: false },
  ];
  return [
    { x: 338, y: 150, down: false },
    { x: 360, y: 142, down: false },
    { x: 382, y: 150, down: false },
  ];
}

export default {
  id: "pin-pickup",
  name: "Pin Pickup",
  command: "Bowl!",
  hint: "Stop the marker, roll, knock the pins.",
  practiceName: "Pin Pickup",
  durationMs: 6000,
  buttons: { action: true, up: false, down: false, left: false, right: false },
  create(level) {
    return {
      level,
      aim: 0.5,
      dir: 1,
      rolling: false,
      ballX: 70,
      ballY: 150,
      pins: pinsFor(level),
      result: "playing",
    };
  },
  update(state, input, dt) {
    if (state.result !== "playing") return;
    const t = dt / 1000;
    if (!state.rolling) {
      state.aim += state.dir * (0.55 + state.level * 0.12) * t;
      if (state.aim > 1) { state.aim = 1; state.dir = -1; }
      if (state.aim < 0) { state.aim = 0; state.dir = 1; }
      if (input.actionPressed) {
        state.rolling = true;
        state.ballX = 80;
        state.ballY = 200 - state.aim * 90;
      }
    } else {
      state.ballX += 280 * t;
      for (const p of state.pins) {
        if (!p.down && Math.hypot(p.x - state.ballX, p.y - state.ballY) < 18) p.down = true;
      }
      if (state.ballX > 470) {
        if (state.pins.every((p) => p.down)) state.result = "win";
        else state.result = "lose";
      }
    }
    if (state.pins.every((p) => p.down)) state.result = "win";
  },
  draw(ctx, state, w, h) {
    gymFloor(ctx, w, h, "#3a2a18");
    rect(ctx, 90, 90, 360, 130, "#c9a066");
    athlete(ctx, 56, 214, { color: PAL.teal, arm: state.rolling ? 1 : 0 });
    const y = 200 - state.aim * 90;
    if (!state.rolling) rect(ctx, 78, y - 8, 10, 16, PAL.gold);
    circle(ctx, state.rolling ? state.ballX : 80, state.rolling ? state.ballY : y, 8, "#222");
    for (const p of state.pins) {
      if (p.down) {
        rect(ctx, p.x - 8, p.y + 8, 16, 6, PAL.white);
      } else {
        rect(ctx, p.x - 5, p.y - 16, 10, 22, PAL.white);
        circle(ctx, p.x, p.y - 18, 5, PAL.white);
      }
    }
    const left = state.pins.filter((p) => !p.down).length;
    text(ctx, left + " pin" + (left === 1 ? "" : "s") + " standing", w / 2, 28, { size: 12, color: PAL.white });
  },
  status(state) { return state.result; },
};
