import { createInput } from "./input.js";
import { createEngine } from "./engine.js";
import { unlockAudio, setMuted, isMuted, sfx } from "./audio.js";

const canvas = document.getElementById("game");
const input = createInput(canvas);
createEngine(canvas, input);

const muteBtn = document.getElementById("mute-btn");
muteBtn.addEventListener("click", () => {
  unlockAudio();
  setMuted(!isMuted());
  muteBtn.textContent = isMuted() ? "Muted" : "Sound on";
  muteBtn.setAttribute("aria-pressed", isMuted() ? "true" : "false");
});

function unlock() {
  unlockAudio();
  sfx.blip();
  window.removeEventListener("pointerdown", unlock);
  window.removeEventListener("keydown", unlock);
}
window.addEventListener("pointerdown", unlock);
window.addEventListener("keydown", unlock);

document.addEventListener("dblclick", (e) => e.preventDefault());
