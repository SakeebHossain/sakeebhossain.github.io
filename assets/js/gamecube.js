import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

const SCHEMES = {
  indigo: 0x8ea2ff,
  jet: 0xb8bcc8,
  platinum: 0xe7eefc,
  spice: 0xffb072,
  emerald: 0x7dffd2,
};

const FACES = {
  home: { title: "Menu Selection", kicker: "" },
  game: { title: "Game Play", kicker: "Disc", tpl: "tpl-game" },
  memory: { title: "Memory Card", kicker: "Slot A", tpl: "tpl-memory" },
  calendar: { title: "Calendar", kicker: "Clock", tpl: "tpl-calendar" },
  options: { title: "Options", kicker: "System", tpl: "tpl-options" },
};

const canvas = document.getElementById("scene");
const boot = document.getElementById("boot");
const faceName = document.getElementById("faceName");
const panel = document.getElementById("panel");
const panelBody = document.getElementById("panelBody");
const panelTitle = document.getElementById("panelTitle");
const panelKicker = document.getElementById("panelKicker");

let scheme = "indigo";
let soundOn = true;
let mode = "boot";
let face = "home";
let rotating = false;
let entered = false;
let audioCtx = null;
const clock = new THREE.Clock();
const targetQuat = new THREE.Quaternion();
const homeQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.12, 0.28, 0.0));

try {
  scheme = localStorage.getItem("gc-scheme") || "indigo";
  soundOn = localStorage.getItem("gc-sound") !== "off";
} catch (e) {}

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x000000);

const camera = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, 0.1, 80);
camera.position.set(0, 0.18, 7.1);
camera.lookAt(0, 0.05, 0);

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

scene.add(new THREE.AmbientLight(0x8899cc, 0.35));
const key = new THREE.DirectionalLight(0xffffff, 1.4);
key.position.set(3, 4, 6);
scene.add(key);
const rim = new THREE.PointLight(0x88aaff, 18, 20);
rim.position.set(-3, 1, 3);
scene.add(rim);

const idleRoot = new THREE.Group();
scene.add(idleRoot);
const cubeRoot = new THREE.Group();
cubeRoot.quaternion.copy(homeQuat);
idleRoot.add(cubeRoot);
idleRoot.scale.setScalar(0.9);

const glassMat = new THREE.MeshPhysicalMaterial({
  color: 0xd7e6ff,
  metalness: 0,
  roughness: 0.05,
  transmission: 0.15,
  thickness: 0.4,
  transparent: true,
  opacity: 0.18,
  clearcoat: 1,
  clearcoatRoughness: 0.08,
  depthWrite: false,
  side: THREE.DoubleSide,
  emissive: new THREE.Color(SCHEMES[scheme]),
  emissiveIntensity: 0.12,
});

const glass = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.2, 2.2), glassMat);
glass.renderOrder = 2;
cubeRoot.add(glass);

function addEdge(color, scale, opacity) {
  const line = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(2.22, 2.22, 2.22)),
    new THREE.LineBasicMaterial({ color, transparent: true, opacity })
  );
  line.scale.setScalar(scale);
  cubeRoot.add(line);
  return line;
}
addEdge(0xff6b8a, 1.012, 0.35);
addEdge(0x7dffb2, 1.006, 0.28);
addEdge(0x8eb6ff, 1.0, 0.7);

const glow = new THREE.Mesh(
  new THREE.SphereGeometry(2.1, 24, 24),
  new THREE.MeshBasicMaterial({ color: SCHEMES[scheme], transparent: true, opacity: 0.045, depthWrite: false })
);
cubeRoot.add(glow);

function makeLabel(text, opts = {}) {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 1024;
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, 1024, 1024);
  ctx.fillStyle = "#ffffff";
  ctx.strokeStyle = "rgba(0,0,0,0.45)";
  ctx.lineWidth = 10;
  ctx.font = "700 92px Arial, Helvetica, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  if (opts.home) {
    const draw = (t, x, y, rot) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.strokeText(t, 0, 0);
      ctx.fillText(t, 0, 0);
      ctx.restore();
    };
    draw("Game Play", 512, 118, 0);
    draw("Memory Card", 512, 906, 0);
    draw("Options", 118, 512, -Math.PI / 2);
    draw("Calendar", 906, 512, Math.PI / 2);
  } else {
    ctx.strokeText(text, 512, 512);
    ctx.fillText(text, 512, 512);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2.05, 2.05), mat);
  mesh.renderOrder = 3;
  return mesh;
}

const labels = {
  home: makeLabel("", { home: true }),
  game: makeLabel("Game Play"),
  memory: makeLabel("Memory Card"),
  options: makeLabel("Options"),
  calendar: makeLabel("Calendar"),
};

labels.home.position.z = 1.12;
labels.game.position.y = 1.12;
labels.game.rotation.x = -Math.PI / 2;
labels.memory.position.y = -1.12;
labels.memory.rotation.x = Math.PI / 2;
labels.options.position.x = -1.12;
labels.options.rotation.y = -Math.PI / 2;
labels.calendar.position.x = 1.12;
labels.calendar.rotation.y = Math.PI / 2;
Object.values(labels).forEach((m) => cubeRoot.add(m));
labels.game.visible = false;
labels.memory.visible = false;
labels.options.visible = false;
labels.calendar.visible = false;

const petalGeo = new THREE.BoxGeometry(0.17, 0.17, 0.17);
const petals = [];
const petalRoot = new THREE.Group();
idleRoot.add(petalRoot);

function petalMat(color) {
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.2,
    metalness: 0.08,
    transmission: 0.15,
    thickness: 0.3,
    transparent: true,
    opacity: 0.95,
    emissive: color,
    emissiveIntensity: 0.25,
  });
}

for (let i = 0; i < 36; i++) {
  const mesh = new THREE.Mesh(petalGeo, petalMat(SCHEMES[scheme]));
  mesh.userData.goal = new THREE.Vector3();
  mesh.userData.spin = new THREE.Vector3(Math.random(), Math.random(), Math.random());
  petalRoot.add(mesh);
  petals.push(mesh);
}

function pattern(kind) {
  const pts = [];
  if (kind === "game") {
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      const r = i % 2 ? 0.72 : 0.42;
      pts.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, (i % 3) * 0.05 - 0.05));
    }
  } else if (kind === "memory") {
    let n = 0;
    for (let y = 0; y < 6; y++) {
      for (let x = 0; x < 6; x++) {
        if (n >= 36) break;
        const cut = x > 3 && y > 4;
        pts.push(new THREE.Vector3((x - 2.5) * 0.22, (2.4 - y) * 0.22, cut ? 0.2 : 0));
        n++;
      }
    }
  } else if (kind === "calendar") {
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2 - Math.PI / 2;
      pts.push(new THREE.Vector3(Math.cos(a) * 0.7, Math.sin(a) * 0.7, 0));
    }
    for (let i = 0; i < 8; i++) pts.push(new THREE.Vector3(0, 0.08 * i, 0.04));
  } else if (kind === "options") {
    let n = 0;
    for (let y = 0; y < 6; y++) {
      for (let x = 0; x < 6; x++) {
        if (n >= 36) break;
        const edge = x === 0 || y === 0 || x === 5 || y === 5;
        pts.push(new THREE.Vector3((x - 2.5) * 0.2, (2.5 - y) * 0.2, edge ? 0 : -0.08));
        n++;
      }
    }
  } else {
    let n = 0;
    for (let petal = 0; petal < 6; petal++) {
      const base = (petal / 6) * Math.PI * 2;
      for (let k = 0; k < 6; k++) {
        const r = 0.16 + k * 0.11;
        const wobble = (k - 2.5) * 0.05;
        pts.push(new THREE.Vector3(
          Math.cos(base) * r + Math.cos(base + Math.PI / 2) * wobble,
          Math.sin(base) * r + Math.sin(base + Math.PI / 2) * wobble,
          (k - 2) * 0.03
        ));
        n++;
      }
    }
  }
  petals.forEach((p, i) => p.userData.goal.copy(pts[i] || new THREE.Vector3()));
}

pattern("home");

const floaters = [];
for (let i = 0; i < 18; i++) {
  const m = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.12, 0.12),
    new THREE.MeshPhysicalMaterial({
      color: 0xaabbff,
      transmission: 0.6,
      roughness: 0.1,
      transparent: true,
      opacity: 0.55,
    })
  );
  m.position.set((Math.random() - 0.5) * 12, (Math.random() - 0.5) * 7, -2 - Math.random() * 6);
  m.userData.s = 0.2 + Math.random() * 0.4;
  scene.add(m);
  floaters.push(m);
}

const bootCubes = [];
const bootRoot = new THREE.Group();
scene.add(bootRoot);
for (let i = 0; i < 12; i++) {
  const m = new THREE.Mesh(
    new THREE.BoxGeometry(0.38, 0.38, 0.38),
    new THREE.MeshStandardMaterial({ color: 0x6d5cff, metalness: 0.2, roughness: 0.35 })
  );
  m.position.set((Math.random() - 0.5) * 0.2, 4 + i * 0.35, (Math.random() - 0.5) * 0.2);
  m.userData.delay = i * 0.08;
  bootRoot.add(m);
  bootCubes.push(m);
}

function tone(freq, dur, gain) {
  if (!soundOn) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const t = audioCtx.currentTime;
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(gain || 0.04, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(audioCtx.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  } catch (e) {}
}

function applyScheme(name) {
  scheme = name;
  const col = SCHEMES[name];
  glassMat.emissive.setHex(col);
  glow.material.color.setHex(col);
  petals.forEach((p) => {
    p.material.color.setHex(col);
    p.material.emissive.setHex(col);
  });
  document.querySelectorAll("#optSchemes button").forEach((b) => {
    b.setAttribute("aria-pressed", b.dataset.scheme === name ? "true" : "false");
  });
  try { localStorage.setItem("gc-scheme", name); } catch (e) {}
}

function setFace(next) {
  face = next;
  faceName.textContent = FACES[next].title;
  labels.home.visible = next === "home";
  labels.game.visible = next === "game";
  labels.memory.visible = next === "memory";
  labels.options.visible = next === "options";
  labels.calendar.visible = next === "calendar";
  pattern(next);
  tone(next === "home" ? 320 : 420, 0.09, 0.035);
}

function quatFor(next) {
  const q = homeQuat.clone();
  const extra = new THREE.Quaternion();
  if (next === "game") extra.setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0));
  if (next === "memory") extra.setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
  if (next === "options") extra.setFromEuler(new THREE.Euler(0, Math.PI / 2, 0));
  if (next === "calendar") extra.setFromEuler(new THREE.Euler(0, -Math.PI / 2, 0));
  return q.multiply(extra);
}

function rotateTo(next) {
  if (rotating || mode !== "menu" || entered) return;
  if (face !== "home" && next !== "home") return;
  rotating = true;
  targetQuat.copy(quatFor(next));
  setFace(next);
}

function openFace() {
  if (mode !== "menu" || rotating) return;
  if (face === "home") return;
  entered = true;
  const info = FACES[face];
  panel.hidden = false;
  panelKicker.textContent = info.kicker;
  panelTitle.textContent = info.title;
  panelBody.replaceChildren(document.getElementById(info.tpl).content.cloneNode(true));
  bindPanel();
  tone(640, 0.12, 0.04);
}

function closePanel() {
  if (!entered) return;
  entered = false;
  panel.hidden = true;
  tone(240, 0.1, 0.03);
}

function bindPanel() {
  const soundBtn = document.getElementById("optSound");
  if (soundBtn) {
    soundBtn.textContent = soundOn ? "On" : "Off";
    soundBtn.onclick = () => {
      soundOn = !soundOn;
      soundBtn.textContent = soundOn ? "On" : "Off";
      try { localStorage.setItem("gc-sound", soundOn ? "on" : "off"); } catch (e) {}
      if (soundOn) tone(520, 0.08, 0.04);
    };
  }
  const schemes = document.getElementById("optSchemes");
  if (schemes) {
    applyScheme(scheme);
    schemes.onclick = (ev) => {
      const btn = ev.target.closest("button");
      if (btn) applyScheme(btn.dataset.scheme);
    };
  }
  const replay = document.getElementById("optReplay");
  if (replay) {
    replay.onclick = () => {
      closePanel();
      try { sessionStorage.removeItem("gc-booted"); } catch (e) {}
      location.reload();
    };
  }
  tickCalendar();
}

function tickCalendar() {
  const c = document.getElementById("calClock");
  const d = document.getElementById("calDate");
  if (!c || !d) return;
  const now = new Date();
  c.textContent = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false });
  d.textContent = now.toLocaleDateString([], { weekday: "long", month: "long", day: "numeric", year: "numeric" });
}

function finishBoot() {
  if (mode !== "boot") return;
  mode = "menu";
  boot.classList.add("done");
  bootRoot.visible = false;
  glass.visible = true;
  labels.home.visible = true;
  try { sessionStorage.setItem("gc-booted", "1"); } catch (e) {}
  tone(196, 0.3, 0.04);
  setTimeout(() => tone(392, 0.35, 0.035), 140);
}

function skipBootNow() {
  bootRoot.visible = false;
  glass.visible = true;
  glass.scale.setScalar(1);
  petalRoot.visible = true;
  Object.values(labels).forEach((m) => { m.visible = true; });
  setFace("home");
  cubeRoot.quaternion.copy(homeQuat);
  finishBoot();
}

const skipBoot = document.documentElement.classList.contains("skip-boot");
if (skipBoot) skipBootNow();
else {
  glass.visible = false;
  Object.values(labels).forEach((m) => { m.visible = false; });
  petalRoot.visible = false;
}

let bootT = 0;
function updateBoot(dt) {
  if (mode !== "boot") return;
  bootT += dt;
  bootCubes.forEach((m, i) => {
    const t = Math.max(0, bootT - m.userData.delay);
    const drop = Math.min(1, t / 0.55);
    const ease = 1 - Math.pow(1 - drop, 3);
    const col = i % 3;
    const row = Math.floor(i / 3);
    m.position.x = THREE.MathUtils.lerp(m.position.x, (col - 1) * 0.42, ease);
    m.position.y = THREE.MathUtils.lerp(4 + i * 0.2, (1 - row) * 0.42, ease);
    m.position.z = THREE.MathUtils.lerp(m.position.z, 0, ease);
    m.rotation.x += dt * 1.4;
    m.rotation.y += dt * 1.1;
  });
  bootRoot.rotation.y = bootT * 0.7;
  if (bootT > 1.6) boot.classList.add("show-word");
  if (bootT > 2.5) {
    bootCubes.forEach((m) => { m.scale.multiplyScalar(0.96); });
  }
  if (bootT > 3.1) {
    bootRoot.visible = false;
    glass.visible = true;
    petalRoot.visible = true;
    setFace("home");
    const s = Math.min(1, (bootT - 3.1) / 0.7);
    glass.scale.setScalar(0.2 + 0.8 * s);
    if (s >= 1) finishBoot();
  }
}

function onDir(dir) {
  if (mode === "boot") { skipBootNow(); return; }
  if (entered) {
    if (dir === "b") closePanel();
    return;
  }
  if (dir === "a") { openFace(); return; }
  if (dir === "b") { rotateTo("home"); return; }
  if (face !== "home") return;
  if (dir === "up") rotateTo("game");
  if (dir === "down") rotateTo("memory");
  if (dir === "left") rotateTo("options");
  if (dir === "right") rotateTo("calendar");
}

window.addEventListener("keydown", (e) => {
  const map = {
    ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right",
    Enter: "a", " ": "a", a: "a", A: "a",
    Escape: "b", b: "b", B: "b", Backspace: "b",
  };
  const dir = map[e.key];
  if (!dir) {
    if (mode === "boot") skipBootNow();
    return;
  }
  e.preventDefault();
  onDir(dir);
});

document.getElementById("touch").addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (btn) onDir(btn.dataset.dir);
});
document.getElementById("panelBack").addEventListener("click", closePanel);
boot.addEventListener("click", skipBootNow);

let touchX = null, touchY = null;
canvas.addEventListener("pointerdown", (e) => { touchX = e.clientX; touchY = e.clientY; });
canvas.addEventListener("pointerup", (e) => {
  if (touchX == null) return;
  const dx = e.clientX - touchX;
  const dy = e.clientY - touchY;
  touchX = touchY = null;
  if (Math.hypot(dx, dy) < 36) {
    if (face !== "home") openFace();
    return;
  }
  if (Math.abs(dx) > Math.abs(dy)) onDir(dx > 0 ? "right" : "left");
  else onDir(dy > 0 ? "down" : "up");
});

const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

function floatCube(t) {
  if (reduceMotion) {
    idleRoot.position.set(0, 0.22, 0);
    idleRoot.rotation.set(0, 0, 0);
    return;
  }
  // Slow weightless bob, with a smaller second wave so the motion never quite repeats.
  const bob = Math.sin(t * 0.72) * 0.16 + Math.sin(t * 1.35 + 0.8) * 0.035;
  idleRoot.position.x = Math.sin(t * 0.31) * 0.06;
  idleRoot.position.y = 0.22 + bob;
  idleRoot.position.z = Math.sin(t * 0.27 + 1.1) * 0.04;
  idleRoot.rotation.x = Math.sin(t * 0.48) * 0.055;
  idleRoot.rotation.y = Math.sin(t * 0.36 + 0.4) * 0.07;
  idleRoot.rotation.z = Math.sin(t * 0.41 + 1.7) * 0.035;
}

function fitView() {
  camera.aspect = innerWidth / innerHeight;
  camera.position.z = innerHeight > innerWidth ? 11.4 : (innerWidth < 700 ? 8.6 : 7.1);
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
}
window.addEventListener("resize", fitView);
fitView();

applyScheme(scheme);
targetQuat.copy(homeQuat);

function animate() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;
  updateBoot(dt);

  if (mode === "menu") {
    cubeRoot.quaternion.slerp(targetQuat, 1 - Math.pow(0.0008, dt));
    if (cubeRoot.quaternion.angleTo(targetQuat) < 0.01) rotating = false;
    floatCube(t);
  }

  petals.forEach((p) => {
    p.position.lerp(p.userData.goal, 1 - Math.pow(0.002, dt));
    p.rotation.x += dt * p.userData.spin.x;
    p.rotation.y += dt * p.userData.spin.y;
  });

  floaters.forEach((m, i) => {
    m.rotation.x += dt * m.userData.s;
    m.rotation.y += dt * m.userData.s * 0.7;
    m.position.y += Math.sin(t + i) * 0.0015;
  });

  if (entered) tickCalendar();
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}

animate();
