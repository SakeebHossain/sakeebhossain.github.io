(() => {
  const WORLD_W = 640;
  const WORLD_H = 960;
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");

  const ui = {
    ore: document.getElementById("ore"),
    workers: document.getElementById("workers"),
    army: document.getElementById("army"),
    enemyBase: document.getElementById("enemy-base"),
    hint: document.getElementById("hint"),
    overlay: document.getElementById("overlay"),
    play: document.getElementById("play"),
    commands: document.getElementById("commands"),
  };

  const COST = { worker: 50, soldier: 70, barracks: 120 };
  const BUILD_TIME = { worker: 3.2, soldier: 4.6, barracks: 3.5 };
  const CAP = { worker: 8, soldier: 12 };

  let view = { w: 0, h: 0, scale: 1, ox: 0, oy: 0, dpr: 1 };
  let state = null;
  let running = false;
  let lastTs = 0;
  let audio = null;
  let pointer = null;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    canvas.style.width = w + "px";
    canvas.style.height = h + "px";

    const narrow = w < 720;
    const top = narrow ? 70 : 64;
    const bottom = narrow ? 150 : 100;
    const availH = Math.max(180, h - top - bottom);
    const scale = Math.min(w / WORLD_W, availH / WORLD_H);
    view = {
      w, h, dpr, scale,
      ox: (w - WORLD_W * scale) / 2,
      oy: top + (availH - WORLD_H * scale) / 2,
    };
  }

  function screenToWorld(sx, sy) {
    return {
      x: (sx - view.ox) / view.scale,
      y: (sy - view.oy) / view.scale,
    };
  }

  function beep(freq, dur, gain) {
    if (!audio) return;
    const osc = audio.createOscillator();
    const amp = audio.createGain();
    osc.type = "triangle";
    osc.frequency.value = freq;
    amp.gain.value = gain;
    osc.connect(amp);
    amp.connect(audio.destination);
    osc.start();
    amp.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + dur);
    osc.stop(audio.currentTime + dur);
  }

  function unlockAudio() {
    if (!audio) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) audio = new Ctx();
    }
    if (audio && audio.state === "suspended") audio.resume();
  }

  function makeId(game) {
    game.nextId += 1;
    return game.nextId;
  }

  function addEntity(game, partial) {
    const ent = Object.assign({
      id: makeId(game),
      hp: 1,
      maxHp: 1,
      radius: 10,
      order: null,
      carry: 0,
      mineT: 0,
      cooldown: 0,
      selected: false,
      flash: 0,
      buildLeft: 0,
      queue: null,
    }, partial);
    game.entities.push(ent);
    return ent;
  }

  function startMatch() {
    const game = {
      nextId: 0,
      entities: [],
      ore: { player: 60, enemy: 60 },
      time: 0,
      over: null,
      floats: [],
      marks: [],
      aiWait: 1.2,
      waveAt: 38,
      warned: false,
      drag: null,
    };

    addEntity(game, { kind: "base", team: "player", x: 320, y: 840, hp: 720, maxHp: 720, radius: 34 });
    addEntity(game, { kind: "base", team: "enemy", x: 320, y: 120, hp: 720, maxHp: 720, radius: 34 });

    [[170, 690, 460], [470, 690, 460], [170, 300, 420], [470, 300, 420], [320, 490, 520]].forEach(([x, y, ore]) => {
      addEntity(game, { kind: "crystal", team: "neutral", x, y, hp: ore, maxHp: ore, radius: 22, ore });
    });

    for (let i = 0; i < 3; i++) {
      spawnUnit(game, "worker", "player", 280 + i * 40, 780);
      spawnUnit(game, "worker", "enemy", 280 + i * 40, 180);
    }

    state = game;
    running = true;
    document.body.classList.add("playing");
    ui.overlay.classList.add("hidden");
    setHint("Tap Gather to mine ore, then train soldiers and attack.");
    syncHud();
  }

  function spawnUnit(game, kind, team, x, y) {
    const worker = kind === "worker";
    return addEntity(game, {
      kind,
      team,
      x, y,
      hp: worker ? 36 : 88,
      maxHp: worker ? 36 : 88,
      radius: worker ? 13 : 15,
      speed: worker ? 78 : 92,
      range: worker ? 0 : 34,
      damage: worker ? 0 : 11,
    });
  }

  function living(game, pred) {
    return game.entities.filter((e) => e.hp > 0 && pred(e));
  }

  function byId(game, id) {
    return game.entities.find((e) => e.id === id && e.hp > 0) || null;
  }

  function baseOf(game, team) {
    return living(game, (e) => e.kind === "base" && e.team === team)[0] || null;
  }

  function barracksOf(game, team) {
    return living(game, (e) => e.kind === "barracks" && e.team === team)[0] || null;
  }

  function count(game, team, kind) {
    return living(game, (e) => e.team === team && e.kind === kind).length;
  }

  function dist(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  function clampWorld(ent) {
    ent.x = Math.max(ent.radius + 8, Math.min(WORLD_W - ent.radius - 8, ent.x));
    ent.y = Math.max(ent.radius + 8, Math.min(WORLD_H - ent.radius - 8, ent.y));
  }

  function moveToward(ent, x, y, dt) {
    const dx = x - ent.x;
    const dy = y - ent.y;
    const d = Math.hypot(dx, dy);
    if (d < 2) return true;
    const step = Math.min(d, ent.speed * dt);
    ent.x += (dx / d) * step;
    ent.y += (dy / d) * step;
    clampWorld(ent);
    return d - step < 3;
  }

  function nearest(list, from) {
    let best = null;
    let bestD = Infinity;
    for (const item of list) {
      const d = dist(from, item);
      if (d < bestD) {
        best = item;
        bestD = d;
      }
    }
    return best;
  }

  function floatText(game, x, y, text, color) {
    game.floats.push({ x, y, text, color, life: 0.9 });
  }

  function mark(game, x, y, color) {
    game.marks.push({ x, y, color, life: 0.45 });
  }

  function hurt(game, target, amount) {
    if (!target || target.hp <= 0) return;
    target.hp -= amount;
    target.flash = 0.12;
    if (target.hp <= 0) {
      target.hp = 0;
      target.selected = false;
      beep(target.kind === "base" ? 90 : 160, 0.12, 0.04);
    }
  }

  function issueGather(game, workers, crystal) {
    workers.forEach((w) => {
      w.order = { type: "gather", crystalId: crystal.id, phase: "toCrystal" };
    });
  }

  function issueMove(units, x, y) {
    units.forEach((u, i) => {
      const ox = ((i % 4) - 1.5) * 16;
      const oy = (Math.floor(i / 4) - 1) * 16;
      u.order = { type: "move", x: x + ox, y: y + oy };
    });
  }

  function issueAttack(units, target) {
    units.forEach((u) => {
      if (u.kind === "soldier") u.order = { type: "attack", targetId: target.id };
      else u.order = { type: "move", x: target.x, y: target.y + 28 };
    });
  }

  function tryTrain(game, team, kind) {
    const producer = kind === "worker" ? baseOf(game, team) : barracksOf(game, team);
    if (!producer || producer.buildLeft > 0 || producer.queue) return false;
    if (count(game, team, kind) >= CAP[kind]) return false;
    if (game.ore[team] < COST[kind]) return false;
    game.ore[team] -= COST[kind];
    producer.queue = { kind, left: BUILD_TIME[kind] };
    if (team === "player") beep(420, 0.06, 0.03);
    return true;
  }

  function tryBarracks(game, team) {
    if (barracksOf(game, team)) return false;
    if (living(game, (e) => e.team === team && e.kind === "barracks").length) return false;
    const base = baseOf(game, team);
    if (!base || game.ore[team] < COST.barracks) return false;
    const spots = team === "player"
      ? [{ x: base.x + 78, y: base.y - 8 }, { x: base.x - 78, y: base.y - 8 }]
      : [{ x: base.x - 78, y: base.y + 8 }, { x: base.x + 78, y: base.y + 8 }];
    const spot = spots.find((s) => !living(game, (e) => e.kind !== "crystal" && e.kind !== "worker" && e.kind !== "soldier" && dist(e, s) < e.radius + 28).length);
    if (!spot) return false;
    game.ore[team] -= COST.barracks;
    addEntity(game, {
      kind: "barracks",
      team,
      x: spot.x,
      y: spot.y,
      hp: 80,
      maxHp: 340,
      radius: 24,
      buildLeft: BUILD_TIME.barracks,
    });
    if (team === "player") beep(300, 0.08, 0.03);
    return true;
  }

  function selectedUnits(game) {
    return living(game, (e) => e.selected && (e.kind === "worker" || e.kind === "soldier") && e.team === "player");
  }

  function updateProduction(game, dt) {
    for (const b of living(game, (e) => e.kind === "base" || e.kind === "barracks")) {
      if (b.buildLeft > 0) {
        b.buildLeft -= dt;
        const done = 1 - Math.max(0, b.buildLeft) / BUILD_TIME.barracks;
        b.hp = Math.min(b.maxHp, 80 + (b.maxHp - 80) * done);
        if (b.buildLeft <= 0) {
          b.buildLeft = 0;
          b.hp = b.maxHp;
        }
        continue;
      }
      if (!b.queue) continue;
      b.queue.left -= dt;
      if (b.queue.left > 0) continue;
      const kind = b.queue.kind;
      b.queue = null;
      const dir = b.team === "player" ? -1 : 1;
      spawnUnit(game, kind, b.team, b.x + (Math.random() * 24 - 12), b.y + dir * (b.radius + 18));
    }
  }

  function updateUnit(game, unit, dt) {
    unit.cooldown = Math.max(0, unit.cooldown - dt);
    unit.flash = Math.max(0, unit.flash - dt);

    if (unit.kind === "soldier") {
      const foes = living(game, (e) => e.team !== unit.team && e.team !== "neutral" && (e.kind === "worker" || e.kind === "soldier" || e.kind === "base" || e.kind === "barracks"));
      const close = nearest(foes.filter((f) => dist(unit, f) <= unit.range + f.radius), unit);
      const ordered = unit.order && unit.order.type === "attack" ? byId(game, unit.order.targetId) : null;
      const target = ordered && dist(unit, ordered) <= unit.range + ordered.radius + 8 ? ordered : close;
      if (target && unit.cooldown <= 0 && dist(unit, target) <= unit.range + target.radius) {
        hurt(game, target, unit.damage);
        unit.cooldown = 0.62;
        if (unit.team === "player") beep(520, 0.03, 0.015);
        return;
      }
    }

    if (unit.kind === "base") {
      const foes = living(game, (e) => e.team !== unit.team && e.team !== "neutral" && dist(unit, e) < 118 + e.radius);
      const target = nearest(foes, unit);
      if (target && unit.cooldown <= 0) {
        hurt(game, target, 8);
        unit.cooldown = 0.75;
      }
      return;
    }

    if (!unit.order) {
      if (unit.kind === "soldier") {
        const foe = nearest(living(game, (e) => e.team !== unit.team && e.team !== "neutral" && dist(unit, e) < 150), unit);
        if (foe) unit.order = { type: "attack", targetId: foe.id };
      }
      return;
    }

    if (unit.order.type === "move") {
      if (moveToward(unit, unit.order.x, unit.order.y, dt)) unit.order = null;
      return;
    }

    if (unit.order.type === "attack") {
      const target = byId(game, unit.order.targetId);
      if (!target) {
        unit.order = null;
        return;
      }
      if (dist(unit, target) > unit.range + target.radius - 2) moveToward(unit, target.x, target.y, dt);
      return;
    }

    if (unit.order.type === "gather") {
      const home = baseOf(game, unit.team);
      const crystal = byId(game, unit.order.crystalId);
      if (!home) return;
      if (unit.order.phase === "toBase" || !crystal || crystal.ore <= 0) {
        if (unit.carry <= 0) {
          const next = nearest(living(game, (e) => e.kind === "crystal" && e.ore > 0), unit);
          if (!next) {
            unit.order = null;
            return;
          }
          unit.order = { type: "gather", crystalId: next.id, phase: "toCrystal" };
          return;
        }
        if (moveToward(unit, home.x, home.y, dt) || dist(unit, home) < home.radius + unit.radius + 4) {
          game.ore[unit.team] += unit.carry;
          if (unit.team === "player") floatText(game, home.x, home.y - 28, "+" + unit.carry, "#e7c27a");
          unit.carry = 0;
          const next = crystal && crystal.ore > 0 ? crystal : nearest(living(game, (e) => e.kind === "crystal" && e.ore > 0), unit);
          unit.order = next ? { type: "gather", crystalId: next.id, phase: "toCrystal" } : null;
        }
        return;
      }
      if (unit.order.phase === "toCrystal") {
        if (dist(unit, crystal) <= crystal.radius + unit.radius + 2) unit.order.phase = "mining";
        else moveToward(unit, crystal.x, crystal.y, dt);
        return;
      }
      if (unit.order.phase === "mining") {
        unit.mineT += dt;
        if (unit.mineT >= 0.28) {
          unit.mineT = 0;
          if (crystal.ore > 0) {
            crystal.ore -= 1;
            crystal.hp = crystal.ore;
            unit.carry += 1;
          }
        }
        if (unit.carry >= 8 || crystal.ore <= 0) unit.order.phase = "toBase";
      }
    }
  }

  function separate(game) {
    const movers = living(game, (e) => e.kind === "worker" || e.kind === "soldier");
    const solids = living(game, (e) => e.kind === "base" || e.kind === "barracks" || e.kind === "crystal");
    for (let i = 0; i < movers.length; i++) {
      for (let j = i + 1; j < movers.length; j++) {
        const a = movers[i];
        const b = movers[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy) || 0.01;
        const min = a.radius + b.radius + 1;
        if (d < min) {
          const push = (min - d) / 2;
          a.x -= (dx / d) * push;
          a.y -= (dy / d) * push;
          b.x += (dx / d) * push;
          b.y += (dy / d) * push;
        }
      }
      for (const solid of solids) {
        const unit = movers[i];
        const dx = unit.x - solid.x;
        const dy = unit.y - solid.y;
        const d = Math.hypot(dx, dy) || 0.01;
        const min = unit.radius + solid.radius;
        if (d < min) {
          unit.x = solid.x + (dx / d) * min;
          unit.y = solid.y + (dy / d) * min;
        }
      }
      clampWorld(movers[i]);
    }
  }

  function updateAI(game, dt) {
    game.aiWait -= dt;
    if (game.aiWait > 0) return;
    game.aiWait = 0.55;

    const home = baseOf(game, "enemy");
    if (!home) return;
    const crystals = living(game, (e) => e.kind === "crystal" && e.ore > 0);
    for (const worker of living(game, (e) => e.team === "enemy" && e.kind === "worker")) {
      if (!worker.order && crystals.length) issueGather(game, [worker], nearest(crystals, worker));
    }

    const threat = living(game, (e) => e.team === "player" && (e.kind === "soldier" || e.kind === "worker") && dist(e, home) < 190);
    const soldiers = living(game, (e) => e.team === "enemy" && e.kind === "soldier");
    if (threat.length) {
      soldiers.forEach((s) => { s.order = { type: "attack", targetId: nearest(threat, s).id }; });
    } else if (game.time >= game.waveAt && soldiers.length >= 2) {
      const prey = baseOf(game, "player");
      if (prey) soldiers.forEach((s) => { s.order = { type: "attack", targetId: prey.id }; });
      game.waveAt = game.time + 22;
      if (!game.warned) {
        game.warned = true;
        setHint("Enemy soldiers are marching on your base.");
      }
    }

    if (count(game, "enemy", "worker") < 5) tryTrain(game, "enemy", "worker");
    if (!barracksOf(game, "enemy")) tryBarracks(game, "enemy");
    if (count(game, "enemy", "soldier") < 7) tryTrain(game, "enemy", "soldier");
  }

  function update(game, dt) {
    if (game.over) return;
    game.time += dt;
    updateProduction(game, dt);
    for (const ent of game.entities) {
      if (ent.hp <= 0) continue;
      if (ent.kind === "worker" || ent.kind === "soldier" || ent.kind === "base") updateUnit(game, ent, dt);
      else ent.flash = Math.max(0, ent.flash - dt);
    }
    separate(game);
    updateAI(game, dt);
    game.entities = game.entities.filter((e) => e.hp > 0 || e.kind === "crystal");
    game.entities.forEach((e) => {
      if (e.kind === "crystal" && e.ore <= 0) e.hp = 0;
    });
    game.floats.forEach((f) => { f.life -= dt; f.y -= 18 * dt; });
    game.marks.forEach((m) => { m.life -= dt; });
    game.floats = game.floats.filter((f) => f.life > 0);
    game.marks = game.marks.filter((m) => m.life > 0);

    if (!baseOf(game, "enemy")) endMatch("win");
    else if (!baseOf(game, "player")) endMatch("lose");
  }

  function endMatch(result) {
    state.over = result;
    running = true;
    const card = ui.overlay.querySelector(".card");
    card.innerHTML = result === "win"
      ? `<p class="eyebrow">Victory</p><h1>Base down</h1><p class="blurb">The red base is gone. Your workers held the field.</p><button type="button" id="play">Play again</button>`
      : `<p class="eyebrow">Defeat</p><h1>Base lost</h1><p class="blurb">The red army broke through. Gather faster and send soldiers sooner.</p><button type="button" id="play">Play again</button>`;
    ui.overlay.classList.remove("hidden");
    document.getElementById("play").addEventListener("click", () => {
      unlockAudio();
      startMatch();
    });
    beep(result === "win" ? 660 : 110, 0.25, 0.05);
  }

  function setHint(text) {
    ui.hint.textContent = text;
  }

  function syncHud() {
    if (!state) return;
    ui.ore.textContent = String(Math.floor(state.ore.player));
    ui.workers.textContent = String(count(state, "player", "worker"));
    ui.army.textContent = String(count(state, "player", "soldier"));
    const enemy = baseOf(state, "enemy");
    ui.enemyBase.textContent = enemy ? String(Math.ceil(enemy.hp)) : "0";

    const barracks = barracksOf(state, "player");
    const base = baseOf(state, "player");
    const buttons = ui.commands.querySelectorAll("button");
    buttons.forEach((btn) => {
      const action = btn.dataset.action;
      if (action === "train-worker") btn.disabled = !base || !!base.queue || state.ore.player < COST.worker || count(state, "player", "worker") >= CAP.worker;
      if (action === "train-soldier") btn.disabled = !barracks || barracks.buildLeft > 0 || !!barracks.queue || state.ore.player < COST.soldier || count(state, "player", "soldier") >= CAP.soldier;
      if (action === "barracks") btn.disabled = !!barracks || state.ore.player < COST.barracks;
    });

    const workerBtn = ui.commands.querySelector('[data-action="train-worker"]');
    const soldierBtn = ui.commands.querySelector('[data-action="train-soldier"]');
    const barracksBtn = ui.commands.querySelector('[data-action="barracks"]');
    workerBtn.innerHTML = base && base.queue ? `Worker <small>${base.queue.left.toFixed(1)}s</small>` : `Worker <small>${COST.worker}</small>`;
    soldierBtn.innerHTML = barracks && barracks.queue ? `Soldier <small>${barracks.queue.left.toFixed(1)}s</small>` : (!barracks ? `Soldier <small>needs barracks</small>` : `Soldier <small>${COST.soldier}</small>`);
    barracksBtn.innerHTML = barracks && barracks.buildLeft > 0 ? `Barracks <small>${barracks.buildLeft.toFixed(1)}s</small>` : (barracks ? `Barracks <small>ready</small>` : `Barracks <small>${COST.barracks}</small>`);
  }

  function drawGround() {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, WORLD_W, WORLD_H);
    ctx.clip();
    ctx.fillStyle = "#1c3328";
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    ctx.fillStyle = "#234032";
    for (let y = 0; y < WORLD_H; y += 40) {
      for (let x = 0; x < WORLD_W; x += 40) {
        if ((x + y) % 80 === 0) ctx.fillRect(x, y, 40, 40);
      }
    }
    ctx.strokeStyle = "rgba(255,255,255,0.04)";
    ctx.lineWidth = 1;
    for (let x = 0; x <= WORLD_W; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, WORLD_H);
      ctx.stroke();
    }
    for (let y = 0; y <= WORLD_H; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(WORLD_W, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawHp(ent) {
    if (ent.kind === "crystal" || ent.hp >= ent.maxHp) return;
    const w = Math.max(22, ent.radius * 2);
    const x = ent.x - w / 2;
    const y = ent.y - ent.radius - 10;
    ctx.fillStyle = "rgba(0,0,0,0.45)";
    ctx.fillRect(x, y, w, 4);
    ctx.fillStyle = ent.team === "enemy" ? "#ff6b5a" : "#8dffb0";
    ctx.fillRect(x, y, w * Math.max(0, ent.hp / ent.maxHp), 4);
  }

  function teamColor(team) {
    return team === "enemy" ? "#ff6b5a" : "#4ea1ff";
  }

  function drawEntity(ent) {
    ctx.save();
    if (ent.flash > 0) ctx.globalAlpha = 0.55;

    if (ent.kind === "crystal") {
      if (ent.ore <= 0) {
        ctx.restore();
        return;
      }
      ctx.fillStyle = "#5ee0c0";
      for (let i = 0; i < 3; i++) {
        const a = -Math.PI / 2 + i * 2.1;
        ctx.beginPath();
        ctx.moveTo(ent.x + Math.cos(a) * 6, ent.y + Math.sin(a) * 4);
        ctx.lineTo(ent.x + Math.cos(a - 0.5) * 16, ent.y + Math.sin(a - 0.5) * 14);
        ctx.lineTo(ent.x + Math.cos(a + 0.5) * 16, ent.y + Math.sin(a + 0.5) * 14);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = "rgba(244,241,232,0.8)";
      ctx.font = Math.max(12, 13 / view.scale) + "px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(String(ent.ore), ent.x, ent.y + 32);
      ctx.restore();
      return;
    }

    if (ent.kind === "base" || ent.kind === "barracks") {
      const s = ent.kind === "base" ? 46 : 34;
      ctx.fillStyle = ent.team === "enemy" ? "#6d3030" : "#1e3f68";
      ctx.fillRect(ent.x - s / 2, ent.y - s / 2, s, s);
      ctx.strokeStyle = teamColor(ent.team);
      ctx.lineWidth = 3;
      ctx.strokeRect(ent.x - s / 2, ent.y - s / 2, s, s);
      ctx.fillStyle = teamColor(ent.team);
      ctx.fillRect(ent.x - 3, ent.y - s / 2 - 12, 3, 14);
      ctx.beginPath();
      ctx.moveTo(ent.x, ent.y - s / 2 - 12);
      ctx.lineTo(ent.x + 12, ent.y - s / 2 - 7);
      ctx.lineTo(ent.x, ent.y - s / 2 - 2);
      ctx.fill();
      if (ent.buildLeft > 0) {
        ctx.fillStyle = "rgba(0,0,0,0.35)";
        ctx.fillRect(ent.x - s / 2, ent.y - s / 2, s, s * (ent.buildLeft / BUILD_TIME.barracks));
      }
      if (ent.queue) {
        ctx.fillStyle = "#e7c27a";
        ctx.fillRect(ent.x - s / 2, ent.y + s / 2 + 4, s * (1 - ent.queue.left / BUILD_TIME[ent.queue.kind]), 3);
      }
      drawHp(ent);
      ctx.restore();
      return;
    }

    ctx.beginPath();
    ctx.fillStyle = teamColor(ent.team);
    ctx.arc(ent.x, ent.y, ent.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#102018";
    if (ent.kind === "worker") {
      ctx.fillRect(ent.x - 3, ent.y - 2, 6, 5);
    } else {
      ctx.fillRect(ent.x + 2, ent.y - 1, 8, 2);
    }
    if (ent.carry > 0) {
      ctx.fillStyle = "#5ee0c0";
      ctx.beginPath();
      ctx.arc(ent.x + 6, ent.y - 7, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    if (ent.selected) {
      ctx.strokeStyle = "#f4f1e8";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ent.x, ent.y, ent.radius + 4, 0, Math.PI * 2);
      ctx.stroke();
    }
    drawHp(ent);
    ctx.restore();
  }

  function draw() {
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.fillStyle = "#101814";
    ctx.fillRect(0, 0, view.w, view.h);
    if (!state) return;

    ctx.save();
    ctx.translate(view.ox, view.oy);
    ctx.scale(view.scale, view.scale);
    drawGround();

    const order = ["crystal", "barracks", "base", "worker", "soldier"];
    const ents = state.entities.filter((e) => e.hp > 0 || (e.kind === "crystal" && e.ore > 0));
    ents.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind) || a.y - b.y);
    ents.forEach(drawEntity);

    state.marks.forEach((m) => {
      ctx.strokeStyle = m.color;
      ctx.globalAlpha = Math.max(0, m.life * 2);
      ctx.beginPath();
      ctx.arc(m.x, m.y, 10 + (0.45 - m.life) * 20, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    });
    state.floats.forEach((f) => {
      ctx.globalAlpha = Math.max(0, f.life);
      ctx.fillStyle = f.color;
      ctx.font = "bold " + Math.max(14, 14 / view.scale) + "px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(f.text, f.x, f.y);
      ctx.globalAlpha = 1;
    });

    if (state.drag) {
      const x = Math.min(state.drag.x0, state.drag.x1);
      const y = Math.min(state.drag.y0, state.drag.y1);
      const w = Math.abs(state.drag.x1 - state.drag.x0);
      const h = Math.abs(state.drag.y1 - state.drag.y0);
      ctx.strokeStyle = "rgba(244,241,232,0.9)";
      ctx.strokeRect(x, y, w, h);
      ctx.fillStyle = "rgba(78,161,255,0.12)";
      ctx.fillRect(x, y, w, h);
    }
    ctx.restore();
  }

  function entityAt(game, x, y) {
    const pad = Math.max(10, 18 / view.scale);
    const hits = living(game, (e) => dist(e, { x, y }) <= e.radius + pad);
    hits.sort((a, b) => dist(a, { x, y }) - dist(b, { x, y }));
    return hits[0] || null;
  }

  function selectOnly(game, units) {
    game.entities.forEach((e) => { e.selected = false; });
    units.forEach((u) => { u.selected = true; });
    if (units.length) setHint(units.length + " selected. Tap ground, a crystal, or an enemy.");
    else setHint("Tap Gather to mine ore, then train soldiers and attack.");
  }

  function commandAt(game, x, y) {
    const units = selectedUnits(game);
    if (!units.length) return;
    const target = entityAt(game, x, y);
    if (target && target.team === "player") {
      selectOnly(game, target.kind === "worker" || target.kind === "soldier" ? [target] : units);
      return;
    }
    if (target && target.kind === "crystal" && target.ore > 0) {
      const workers = units.filter((u) => u.kind === "worker");
      if (workers.length) issueGather(game, workers, target);
      const soldiers = units.filter((u) => u.kind === "soldier");
      if (soldiers.length) issueMove(soldiers, x, y);
      mark(game, target.x, target.y, "#5ee0c0");
      return;
    }
    if (target && target.team === "enemy") {
      issueAttack(units, target);
      mark(game, target.x, target.y, "#ff6b5a");
      return;
    }
    issueMove(units, x, y);
    mark(game, x, y, "#f4f1e8");
  }

  function onPointerDown(ev) {
    if (!state || state.over) return;
    if (ev.target.closest && ev.target.closest("#commands, #overlay, #topbar")) return;
    unlockAudio();
    canvas.setPointerCapture(ev.pointerId);
    const rect = canvas.getBoundingClientRect();
    const world = screenToWorld(ev.clientX - rect.left, ev.clientY - rect.top);
    pointer = { id: ev.pointerId, x: world.x, y: world.y, sx: ev.clientX, sy: ev.clientY, button: ev.button, moved: false };
  }

  function onPointerMove(ev) {
    if (!pointer || pointer.id !== ev.pointerId || !state) return;
    const rect = canvas.getBoundingClientRect();
    const world = screenToWorld(ev.clientX - rect.left, ev.clientY - rect.top);
    if (Math.hypot(ev.clientX - pointer.sx, ev.clientY - pointer.sy) > 14) pointer.moved = true;
    if (pointer.moved && pointer.button !== 2) {
      state.drag = { x0: pointer.x, y0: pointer.y, x1: world.x, y1: world.y };
    }
  }

  function onPointerUp(ev) {
    if (!pointer || pointer.id !== ev.pointerId || !state || state.over) {
      pointer = null;
      return;
    }
    const rect = canvas.getBoundingClientRect();
    const world = screenToWorld(ev.clientX - rect.left, ev.clientY - rect.top);
    const right = pointer.button === 2;

    if (state.drag && pointer.moved && !right) {
      const x0 = Math.min(state.drag.x0, state.drag.x1);
      const y0 = Math.min(state.drag.y0, state.drag.y1);
      const x1 = Math.max(state.drag.x0, state.drag.x1);
      const y1 = Math.max(state.drag.y0, state.drag.y1);
      const picked = living(state, (e) => e.team === "player" && (e.kind === "worker" || e.kind === "soldier") && e.x >= x0 && e.x <= x1 && e.y >= y0 && e.y <= y1);
      selectOnly(state, picked);
      state.drag = null;
      pointer = null;
      return;
    }
    state.drag = null;

    if (right) {
      commandAt(state, world.x, world.y);
      pointer = null;
      return;
    }

    const hit = entityAt(state, world.x, world.y);
    if (hit && hit.team === "player" && (hit.kind === "worker" || hit.kind === "soldier")) {
      selectOnly(state, [hit]);
    } else if (selectedUnits(state).length) {
      commandAt(state, world.x, world.y);
    } else if (hit && hit.team === "player") {
      setHint("Use the buttons to train and build.");
    }
    pointer = null;
  }

  function onAction(action) {
    if (!state || state.over) return;
    unlockAudio();
    if (action === "workers") selectOnly(state, living(state, (e) => e.team === "player" && e.kind === "worker"));
    if (action === "army") selectOnly(state, living(state, (e) => e.team === "player" && e.kind === "soldier"));
    if (action === "gather") {
      const crystals = living(state, (e) => e.kind === "crystal" && e.ore > 0);
      const chosen = living(state, (e) => e.team === "player" && e.kind === "worker");
      chosen.forEach((w) => {
        const crystal = nearest(crystals, w);
        if (crystal) issueGather(state, [w], crystal);
      });
      setHint("Workers are gathering ore.");
    }
    if (action === "train-worker") tryTrain(state, "player", "worker");
    if (action === "train-soldier") tryTrain(state, "player", "soldier");
    if (action === "barracks") tryBarracks(state, "player");
    syncHud();
  }

  function frame(ts) {
    const dt = Math.min(0.05, (ts - lastTs) / 1000 || 0.016);
    lastTs = ts;
    if (state && !state.over) update(state, dt);
    if (state) syncHud();
    draw();
    requestAnimationFrame(frame);
  }

  ui.play.addEventListener("click", () => {
    unlockAudio();
    startMatch();
  });
  ui.commands.addEventListener("click", (ev) => {
    const btn = ev.target.closest("button");
    if (btn) onAction(btn.dataset.action);
  });
  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointercancel", () => { pointer = null; if (state) state.drag = null; });
  canvas.addEventListener("contextmenu", (ev) => ev.preventDefault());
  window.addEventListener("resize", resize);

  resize();
  requestAnimationFrame(frame);
})();
