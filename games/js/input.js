const KEYMAP = {
  ArrowUp: "up", KeyW: "up",
  ArrowDown: "down", KeyS: "down",
  ArrowLeft: "left", KeyA: "left",
  ArrowRight: "right", KeyD: "right",
  Space: "action", KeyZ: "action", Enter: "action",
};

export function createInput(canvas) {
  const down = { up: false, down: false, left: false, right: false, action: false };
  const pressed = { up: false, down: false, left: false, right: false, action: false };
  const released = { up: false, down: false, left: false, right: false, action: false };
  const pointers = new Map();
  let swipeStart = null;
  let canvasActs = false;
  let canvasHeld = false;

  function setDir(name, isDown) {
    if (isDown && !down[name]) pressed[name] = true;
    if (!isDown && down[name]) released[name] = true;
    down[name] = isDown;
  }

  function onKey(e, isDown) {
    const name = KEYMAP[e.code] || KEYMAP[e.key];
    if (!name) return;
    e.preventDefault();
    setDir(name, isDown);
  }

  window.addEventListener("keydown", (e) => onKey(e, true), { passive: false });
  window.addEventListener("keyup", (e) => onKey(e, false), { passive: false });

  function bindPad(el, name) {
    if (!el) return;
    const start = (e) => {
      e.preventDefault();
      el.setPointerCapture?.(e.pointerId);
      pointers.set(e.pointerId, name);
      setDir(name, true);
    };
    const end = (e) => {
      if (pointers.get(e.pointerId) !== name) return;
      pointers.delete(e.pointerId);
      setDir(name, false);
    };
    el.addEventListener("pointerdown", start);
    el.addEventListener("pointerup", end);
    el.addEventListener("pointercancel", end);
    el.addEventListener("lostpointercapture", end);
  }

  bindPad(document.getElementById("btn-up"), "up");
  bindPad(document.getElementById("btn-down"), "down");
  bindPad(document.getElementById("btn-left"), "left");
  bindPad(document.getElementById("btn-right"), "right");
  bindPad(document.getElementById("btn-action"), "action");

  canvas.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    canvas.setPointerCapture?.(e.pointerId);
    swipeStart = { x: e.clientX, y: e.clientY, id: e.pointerId, t: performance.now() };
    if (canvasActs) {
      canvasHeld = true;
      setDir("action", true);
    }
  });
  canvas.addEventListener("pointerup", (e) => {
    if (!swipeStart || swipeStart.id !== e.pointerId) return;
    const dx = e.clientX - swipeStart.x;
    const dy = e.clientY - swipeStart.y;
    const adx = Math.abs(dx);
    const ady = Math.abs(dy);
    if (canvasActs && Math.max(adx, ady) > 28) {
      setDir("action", false);
      pressed.action = false;
      if (adx > ady) setDir(dx > 0 ? "right" : "left", true);
      else setDir(dy > 0 ? "down" : "up", true);
      const dir = adx > ady ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up");
      setTimeout(() => setDir(dir, false), 40);
    } else if (canvasHeld) {
      setDir("action", false);
    }
    canvasHeld = false;
    swipeStart = null;
  });
  canvas.addEventListener("pointercancel", () => {
    if (canvasHeld) setDir("action", false);
    canvasHeld = false;
    swipeStart = null;
  });

  document.addEventListener("gesturestart", (e) => e.preventDefault());
  document.addEventListener("touchmove", (e) => {
    if (e.target.closest("#app")) e.preventDefault();
  }, { passive: false });

  function snapshot() {
    return {
      actionPressed: pressed.action,
      actionHeld: down.action,
      actionReleased: released.action,
      upPressed: pressed.up,
      upHeld: down.up,
      upReleased: released.up,
      downPressed: pressed.down,
      downHeld: down.down,
      downReleased: released.down,
      leftPressed: pressed.left,
      leftHeld: down.left,
      leftReleased: released.left,
      rightPressed: pressed.right,
      rightHeld: down.right,
      rightReleased: released.right,
    };
  }

  function endFrame() {
    pressed.up = pressed.down = pressed.left = pressed.right = pressed.action = false;
    released.up = released.down = released.left = released.right = released.action = false;
  }

  function setCanvasActs(on) {
    canvasActs = !!on;
    if (!canvasActs && canvasHeld) {
      setDir("action", false);
      canvasHeld = false;
    }
  }

  return { snapshot, endFrame, down, setCanvasActs };
}

export function highlightButtons(spec) {
  const map = {
    up: "btn-up",
    down: "btn-down",
    left: "btn-left",
    right: "btn-right",
    action: "btn-action",
  };
  for (const [k, id] of Object.entries(map)) {
    document.getElementById(id)?.classList.toggle("hot", !!(spec && spec[k]));
  }
}
