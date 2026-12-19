import { sfx } from "./audio.js";
import { highlightButtons } from "./input.js";
import { makeRng, shuffle } from "./rng.js";
import { PAL, clear, text, djRio, timerBar, rect } from "./draw.js";
import { GAMES, byId, SPEED_POOLS } from "./catalog.js";

const W = 480;
const H = 270;
const COMMAND_MS = 800;
const BANNER_MS = 1100;
const INTER_MS = 1400;

function durationFor(game, speed) {
  const base = game.durationMs || 5000;
  if (game.id === "ring-bout") {
    return speed === 1 ? 16000 : speed === 2 ? 14500 : 12500;
  }
  const mul = speed === 1 ? 1 : speed === 2 ? 0.86 : 0.74;
  return Math.round(base * mul);
}

export function createEngine(canvas, input) {
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;

  const ui = {
    scoreEl: document.getElementById("hud-score"),
    chargesEl: document.getElementById("charges"),
    overlay: document.getElementById("overlay"),
  };
  let overlayKey = "";

  const state = {
    screen: "title",
    mode: "stage",
    lives: 4,
    score: 0,
    speed: 1,
    practiceLevel: 1,
    practicePick: null,
    hover: 0,
    menuIndex: 0,
    pool: [],
    poolIndex: 0,
    current: null,
    gameState: null,
    phase: "idle",
    phaseT: 0,
    roundT: 0,
    roundDur: 5000,
    result: null,
    rng: makeRng((Date.now() ^ 0x9e3779b9) >>> 0),
    last: 0,
    interMood: "idle",
    message: "",
    speedFlash: 0,
  };

  function setCharges() {
    ui.chargesEl.innerHTML = "";
    for (let i = 0; i < 4; i++) {
      const d = document.createElement("div");
      d.className = "charge" + (i < state.lives ? " on" : "");
      ui.chargesEl.appendChild(d);
    }
    ui.scoreEl.textContent = String(state.score);
  }

  function fillPool() {
    const ids = SPEED_POOLS[state.speed] || SPEED_POOLS[1];
    state.pool = shuffle(ids, state.rng);
    state.poolIndex = 0;
  }

  function nextStageGame() {
    if (state.score >= 14) {
      startRound(byId["ring-bout"], state.speed, true);
      return;
    }
    const want = state.score >= 11 ? 3 : state.score >= 6 ? 2 : 1;
    if (want !== state.speed) {
      state.speed = want;
      state.speedFlash = 1;
      sfx.speed();
      fillPool();
    }
    if (state.poolIndex >= state.pool.length) fillPool();
    const id = state.pool[state.poolIndex++];
    startRound(byId[id], state.speed, false);
  }

  function startRound(game, level, boss) {
    state.current = game;
    state.practiceLevel = level;
    state.phase = boss ? "bossintro" : "command";
    state.phaseT = 0;
    state.roundDur = durationFor(game, level);
    state.roundT = state.roundDur;
    state.result = null;
    state.gameState = null;
    highlightButtons(game.buttons);
    if (boss) sfx.boss();
    else sfx.command();
  }

  function beginPlay() {
    const seed = (state.rng() * 1e9) >>> 0;
    state.gameState = state.current.create(state.practiceLevel, makeRng(seed));
    state.phase = "play";
    state.phaseT = 0;
  }

  function finishRound(win) {
    state.result = win ? "win" : "lose";
    state.phase = "banner";
    state.phaseT = 0;
    if (win) {
      sfx.win();
      if (state.mode === "stage") state.score += 1;
    } else {
      sfx.lose();
      if (state.mode === "stage") state.lives -= 1;
    }
    setCharges();
  }

  function afterBanner() {
    if (state.mode === "practice") {
      state.screen = "practice";
      state.phase = "idle";
      highlightButtons(null);
      return;
    }
    if (state.result === "lose" && state.lives <= 0) {
      state.screen = "gameover";
      highlightButtons(null);
      return;
    }
    if (state.result === "win" && state.current.id === "ring-bout") {
      state.screen = "clear";
      highlightButtons(null);
      return;
    }
    state.screen = "intermission";
    state.phase = "idle";
    state.phaseT = 0;
    state.interMood = state.result === "win" ? "win" : "lose";
    const lines = state.result === "win"
      ? ["Nice!", "Clean!", "On beat!", "Court is yours!"]
      : ["Shake it off.", "Charge dipped.", "Again!", "Reset the floor."];
    state.message = state.rng.pick(lines);
  }

  function startStage() {
    state.mode = "stage";
    state.lives = 4;
    state.score = 0;
    state.speed = 1;
    fillPool();
    setCharges();
    state.screen = "play";
    nextStageGame();
  }

  function startPractice(id, level) {
    state.mode = "practice";
    state.lives = 4;
    state.score = 0;
    setCharges();
    state.screen = "play";
    startRound(byId[id], level, id === "ring-bout");
  }

  function menuAction(inp) {
    const up = inp.upPressed;
    const down = inp.downPressed;
    const left = inp.leftPressed;
    const right = inp.rightPressed;
    const ok = inp.actionPressed;

    if (state.screen === "title") {
      if (up) state.menuIndex = (state.menuIndex + 2) % 3;
      if (down) state.menuIndex = (state.menuIndex + 1) % 3;
      if (ok) {
        sfx.blip();
        if (state.menuIndex === 0) startStage();
        else if (state.menuIndex === 1) {
          state.screen = "practice";
          state.hover = 0;
        } else state.screen = "howto";
      }
    } else if (state.screen === "howto") {
      if (ok || inp.leftPressed) {
        sfx.blip();
        state.screen = "title";
      }
    } else if (state.screen === "practice") {
      const cols = 5;
      const n = GAMES.length;
      if (left) state.hover = (state.hover + n - 1) % n;
      if (right) state.hover = (state.hover + 1) % n;
      if (up) state.hover = (state.hover + n - cols) % n;
      if (down) state.hover = (state.hover + cols) % n;
      if (ok) {
        sfx.blip();
        state.practicePick = GAMES[state.hover].id;
        state.screen = "practice-level";
        state.menuIndex = 0;
      }
      if (inp.actionReleased && state._backHold) {
        /* noop */
      }
    } else if (state.screen === "practice-level") {
      if (up || left) state.menuIndex = (state.menuIndex + 2) % 3;
      if (down || right) state.menuIndex = (state.menuIndex + 1) % 3;
      if (ok) {
        startPractice(state.practicePick, state.menuIndex + 1);
      }
    } else if (state.screen === "gameover" || state.screen === "clear") {
      if (ok) {
        sfx.blip();
        if (state.mode === "practice") state.screen = "practice";
        else startStage();
      }
      if (inp.upPressed) {
        state.screen = "title";
      }
    } else if (state.screen === "intermission") {
      state.phaseT += 0; // advanced in update
    }

    // canvas menu taps handled via action
  }

  function handlePracticeTap(px, py) {
    if (state.screen !== "practice") return;
    // title strip back
    if (py < 28 && px < 80) {
      state.screen = "title";
      return;
    }
    const cols = 5;
    const cellW = 90;
    const cellH = 42;
    const ox = 18;
    const oy = 48;
    const c = Math.floor((px - ox) / cellW);
    const r = Math.floor((py - oy) / cellH);
    if (c >= 0 && c < cols && r >= 0) {
      const i = r * cols + c;
      if (i >= 0 && i < GAMES.length) {
        state.hover = i;
        state.practicePick = GAMES[i].id;
        state.screen = "practice-level";
        state.menuIndex = 0;
        sfx.blip();
      }
    }
  }

  function canvasToLocal(e) {
    const r = canvas.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * W;
    const y = ((e.clientY - r.top) / r.height) * H;
    return { x, y };
  }

  canvas.addEventListener("pointerup", (e) => {
    const p = canvasToLocal(e);
    if (state.screen === "title") {
      const items = [138, 166, 194];
      items.forEach((y, i) => {
        if (p.y > y - 14 && p.y < y + 14) {
          state.menuIndex = i;
          sfx.blip();
          if (i === 0) startStage();
          else if (i === 1) {
            state.screen = "practice";
            state.hover = 0;
          } else state.screen = "howto";
        }
      });
    } else if (state.screen === "howto") {
      state.screen = "title";
    } else if (state.screen === "practice") {
      handlePracticeTap(p.x, p.y);
    } else if (state.screen === "practice-level") {
      if (p.y > 230) {
        state.screen = "practice";
        return;
      }
      const ys = [110, 145, 180];
      ys.forEach((y, i) => {
        if (Math.abs(p.y - y) < 16) startPractice(state.practicePick, i + 1);
      });
    } else if (state.screen === "gameover" || state.screen === "clear") {
      if (p.y > 150) {
        if (state.mode === "practice") {
          state.screen = "practice";
          highlightButtons(null);
        } else startStage();
      } else state.screen = "title";
    }
  });

  function update(dt, inp) {
    if (state.screen === "title" || state.screen === "howto" || state.screen === "practice" ||
        state.screen === "practice-level" || state.screen === "gameover" || state.screen === "clear") {
      menuAction(inp);
      return;
    }

    if (state.screen === "intermission") {
      state.phaseT += dt;
      if (state.phaseT >= INTER_MS || inp.actionPressed) {
        state.screen = "play";
        nextStageGame();
      }
      return;
    }

    if (state.screen !== "play") return;

    if (state.phase === "bossintro") {
      state.phaseT += dt;
      if (state.phaseT >= 1400 || inp.actionPressed) {
        state.phase = "command";
        state.phaseT = 0;
        sfx.command();
      }
      return;
    }

    if (state.phase === "command") {
      state.phaseT += dt;
      if (state.phaseT >= COMMAND_MS) beginPlay();
      return;
    }

    if (state.phase === "play") {
      state.roundT -= dt;
      if (state.roundT <= 1000 && state.roundT + dt > 1000) sfx.tick();
      const game = state.current;
      game.update(state.gameState, inp, dt);
      const st = game.status(state.gameState);
      if (st === "win") finishRound(true);
      else if (st === "lose") finishRound(false);
      else if (state.roundT <= 0) {
        // survive-until-timer games win on timeout if still playing
        if (state.gameState && state.gameState.surviveTimer) finishRound(true);
        else finishRound(false);
      }
      return;
    }

    if (state.phase === "banner") {
      state.phaseT += dt;
      if (state.phaseT >= BANNER_MS) afterBanner();
    }
  }

  function drawTitle() {
    clear(ctx, W, H, PAL.navy);
    rect(ctx, 0, 200, W, 70, "#182454");
    djRio(ctx, 400, 136, "idle", performance.now());
    text(ctx, "MICRO SPRINT", W / 2, 52, { size: 32, color: PAL.gold, stroke: "#3a2200" });
    text(ctx, "Five-Second Sports", W / 2, 84, { size: 16, color: PAL.pink });
    text(ctx, "Nightcourt Gym  ·  Host: DJ Rio", W / 2, 106, { size: 12, color: PAL.ice });
    const items = ["Play Stage", "Practice", "How to Play"];
    items.forEach((label, i) => {
      const y = 138 + i * 28;
      const on = state.menuIndex === i;
      text(ctx, (on ? "▸ " : "  ") + label, W / 2 - 40, y, {
        size: 18,
        color: on ? PAL.lime : PAL.white,
      });
    });
  }

  function drawHowto() {
    clear(ctx, W, H, PAL.navy);
    text(ctx, "HOW TO PLAY", W / 2, 28, { size: 22, color: PAL.gold });
    const lines = [
      "Each round shows one command. Do it before the timer.",
      "Win: CLEAR!   Fail or timeout: MISS…",
      "Stage: 4 charge bars. A miss costs one bar.",
      "After 6 clears the floor speeds up. Again after 11.",
      "After 14 clears, face the boss: Ring Bout.",
      "Desktop: Arrows / WASD, Space or Z = Action.",
      "Phone: D-pad + ACTION. Tap canvas also acts.",
      "Swipe for direction on moving games.",
      "Tap or press Action to go back.",
    ];
    lines.forEach((ln, i) => text(ctx, ln, W / 2, 58 + i * 20, { size: 12, color: PAL.white }));
  }

  function drawPractice() {
    clear(ctx, W, H, PAL.navy);
    text(ctx, "◀ Title", 36, 18, { size: 12, color: PAL.ice, align: "left" });
    text(ctx, "PRACTICE  ·  25 rounds", W / 2, 18, { size: 14, color: PAL.gold });
    const cols = 5;
    GAMES.forEach((g, i) => {
      const c = i % cols;
      const r = Math.floor(i / cols);
      const x = 18 + c * 90;
      const y = 48 + r * 42;
      const on = i === state.hover;
      rect(ctx, x, y, 86, 38, on ? "#2a3d18" : "#172044");
      ctx.strokeStyle = on ? PAL.lime : "#33407a";
      ctx.strokeRect(x + 0.5, y + 0.5, 85, 37);
      text(ctx, g.practiceName, x + 43, y + 14, { size: 10, color: on ? PAL.lime : PAL.white });
      text(ctx, g.command, x + 43, y + 28, { size: 10, color: PAL.pink });
    });
  }

  function drawPracticeLevel() {
    clear(ctx, W, H, PAL.navy);
    const g = byId[state.practicePick];
    text(ctx, g.name, W / 2, 40, { size: 22, color: PAL.gold });
    text(ctx, g.hint, W / 2, 68, { size: 12, color: PAL.ice });
    ["Level 1", "Level 2", "Level 3"].forEach((lb, i) => {
      const on = state.menuIndex === i;
      text(ctx, (on ? "▸ " : "") + lb, W / 2, 110 + i * 35, {
        size: 18,
        color: on ? PAL.lime : PAL.white,
      });
    });
    text(ctx, "Tap lower edge to go back", W / 2, 240, { size: 11, color: PAL.ice });
  }

  function drawPlay() {
    if (state.phase === "bossintro") {
      clear(ctx, W, H, "#1a0820");
      text(ctx, "BOSS", W / 2, 90, { size: 18, color: PAL.pink });
      text(ctx, "RING BOUT", W / 2, 128, { size: 32, color: PAL.gold, stroke: "#3a2200" });
      text(ctx, "Nightcourt main card", W / 2, 168, { size: 13, color: PAL.ice });
      return;
    }
    if (state.phase === "command") {
      clear(ctx, W, H, "#12081c");
      const cmd = typeof state.current.commandForLevel === "function"
        ? state.current.commandForLevel(state.practiceLevel)
        : state.current.command;
      text(ctx, cmd, W / 2, H / 2 - 8, { size: 42, color: PAL.gold, stroke: "#3a1000" });
      text(ctx, state.current.name, W / 2, H / 2 + 36, { size: 14, color: PAL.pink });
      return;
    }
    if (state.gameState) {
      state.current.draw(ctx, state.gameState, W, H);
    } else {
      clear(ctx, W, H, PAL.navy);
    }
    timerBar(ctx, W, Math.max(0, state.roundT), state.roundDur);
    if (state.phase === "banner") {
      ctx.fillStyle = "rgba(5,8,20,0.45)";
      ctx.fillRect(0, 0, W, H);
      const win = state.result === "win";
      text(ctx, win ? "CLEAR!" : "MISS…", W / 2, H / 2, {
        size: 40,
        color: win ? PAL.lime : PAL.red,
        stroke: "#000",
      });
    }
  }

  function drawInter() {
    clear(ctx, W, H, PAL.navy);
    djRio(ctx, W / 2, 150, state.interMood, performance.now());
    text(ctx, state.message, W / 2, 48, { size: 22, color: state.interMood === "win" ? PAL.lime : PAL.pink });
    text(ctx, "Clears " + state.score + "   Speed " + state.speed, W / 2, 230, { size: 13, color: PAL.ice });
  }

  function drawEnd(clearStage) {
    clear(ctx, W, H, PAL.navy);
    djRio(ctx, W / 2, 120, clearStage ? "win" : "lose", performance.now());
    text(ctx, clearStage ? "STAGE CLEAR" : "GAME OVER", W / 2, 40, {
      size: 28,
      color: clearStage ? PAL.gold : PAL.red,
    });
    text(ctx, "Score " + state.score, W / 2, 180, { size: 18, color: PAL.white });
    text(ctx, "Action: retry    Up: title", W / 2, 220, { size: 13, color: PAL.ice });
  }

  function draw() {
    if (state.screen === "title") drawTitle();
    else if (state.screen === "howto") drawHowto();
    else if (state.screen === "practice") drawPractice();
    else if (state.screen === "practice-level") drawPracticeLevel();
    else if (state.screen === "play") drawPlay();
    else if (state.screen === "intermission") drawInter();
    else if (state.screen === "gameover") drawEnd(false);
    else if (state.screen === "clear") drawEnd(true);

    if (state.speedFlash > 0 && state.screen === "intermission") {
      text(ctx, "SPEED UP", W / 2, 78, { size: 16, color: PAL.gold });
    }
    syncOverlay();
  }

  function menuScreens() {
    return ["title", "howto", "practice", "practice-level", "gameover", "clear"].includes(state.screen);
  }

  function syncOverlay() {
    const show = menuScreens();
    document.body.classList.toggle("is-menu", show);
    document.body.classList.toggle("is-play", !show);
    if (!ui.overlay) return;
    if (!show) {
      ui.overlay.hidden = true;
      overlayKey = "";
      return;
    }
    const key = [
      state.screen, state.menuIndex, state.hover, state.practicePick,
      state.score, state.mode, state.result,
    ].join("|");
    if (key === overlayKey && !ui.overlay.hidden) return;
    overlayKey = key;
    ui.overlay.hidden = false;
    ui.overlay.innerHTML = overlayHtml();
    ui.overlay.querySelectorAll("[data-act]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.preventDefault();
        handleOverlay(el.getAttribute("data-act"), el.getAttribute("data-id"));
      });
    });
  }

  function overlayHtml() {
    if (state.screen === "title") {
      const items = [
        ["stage", "Play Stage"],
        ["practice", "Practice"],
        ["howto", "How to Play"],
      ];
      return `
        <h1 class="ov-title">Micro Sprint</h1>
        <p class="ov-sub">Five-Second Sports</p>
        <p class="ov-note">Nightcourt Gym · Host: DJ Rio</p>
        <div class="ov-stack">
          ${items.map((it, i) => `<button type="button" class="ov-btn${state.menuIndex === i ? " on" : ""}" data-act="${it[0]}">${it[1]}</button>`).join("")}
        </div>`;
    }
    if (state.screen === "howto") {
      return `
        <button type="button" class="ov-back" data-act="title">◀ Title</button>
        <h1 class="ov-title">How to Play</h1>
        <ul class="ov-howto">
          <li>Each round shows one command. Finish it before the timer.</li>
          <li>Win: CLEAR! Fail or timeout: MISS…</li>
          <li>Stage: 4 charge bars. A miss costs one bar.</li>
          <li>Speed up after 6 clears, again after 11. Boss after 14.</li>
          <li>Desktop: arrows / WASD, Space or Z for Action.</li>
          <li>Phone: D-pad + ACTION. During a round, tap the canvas to act.</li>
        </ul>`;
    }
    if (state.screen === "practice") {
      return `
        <button type="button" class="ov-back" data-act="title">◀ Title</button>
        <h1 class="ov-title">Practice</h1>
        <p class="ov-note">25 rounds · pick one, then a level</p>
        <div class="ov-grid">
          ${GAMES.map((g, i) => `<button type="button" class="ov-game${state.hover === i ? " on" : ""}" data-act="pick" data-id="${g.id}"><span>${g.practiceName}</span><small>${g.command}</small></button>`).join("")}
        </div>`;
    }
    if (state.screen === "practice-level") {
      const g = byId[state.practicePick];
      return `
        <button type="button" class="ov-back" data-act="practice">◀ Practice</button>
        <h1 class="ov-title">${g.name}</h1>
        <p class="ov-note">${g.hint}</p>
        <div class="ov-stack">
          ${[1, 2, 3].map((lv, i) => `<button type="button" class="ov-btn${state.menuIndex === i ? " on" : ""}" data-act="level" data-id="${lv}">Level ${lv}</button>`).join("")}
        </div>`;
    }
    const clearStage = state.screen === "clear";
    return `
      <h1 class="ov-title">${clearStage ? "STAGE CLEAR" : "GAME OVER"}</h1>
      <p class="ov-sub">Score ${state.score}</p>
      <div class="ov-stack">
        <button type="button" class="ov-btn on" data-act="retry">${state.mode === "practice" ? "Back to Practice" : "Retry Stage"}</button>
        <button type="button" class="ov-btn" data-act="title">Title</button>
      </div>`;
  }

  function handleOverlay(act, id) {
    sfx.blip();
    if (act === "stage") startStage();
    else if (act === "practice") {
      state.screen = "practice";
      state.hover = 0;
    } else if (act === "howto") state.screen = "howto";
    else if (act === "title") state.screen = "title";
    else if (act === "pick") {
      state.practicePick = id;
      state.hover = GAMES.findIndex((g) => g.id === id);
      state.screen = "practice-level";
      state.menuIndex = 0;
    } else if (act === "level") startPractice(state.practicePick, Number(id));
    else if (act === "retry") {
      if (state.mode === "practice") state.screen = "practice";
      else startStage();
    }
  }

  function frame(now) {
    if (!state.last) state.last = now;
    let dt = now - state.last;
    state.last = now;
    if (dt > 50) dt = 50;
    input.setCanvasActs?.(state.screen === "play" && state.phase === "play");
    const inp = input.snapshot();
    update(dt, inp);
    draw();
    input.setCanvasActs?.(state.screen === "play" && state.phase === "play");
    input.endFrame();
    requestAnimationFrame(frame);
  }

  function resize() {
    const stage = document.getElementById("stage");
    const sw = stage.clientWidth;
    const sh = stage.clientHeight;
    const scale = Math.max(1, Math.floor(Math.min(sw / W, sh / H)));
    const cssScale = Math.min(sw / W, sh / H);
    canvas.style.width = Math.floor(W * cssScale) + "px";
    canvas.style.height = Math.floor(H * cssScale) + "px";
    void scale;
  }

  setCharges();
  resize();
  window.addEventListener("resize", resize);
  requestAnimationFrame(frame);

  const api = {
    state,
    startPractice,
    startStage,
    GAMES,
    W,
    H,
  };
  window.__MICRO_SPRINT__ = api;
  return api;
}
