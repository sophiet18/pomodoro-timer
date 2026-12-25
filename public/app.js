import * as T from "./logic.js";

const $ = (id) => document.getElementById(id);
const KEY = "pomodoro-timer";
const NAMES = { focus: "Focus", short: "Short break", long: "Long break" };

function load() {
  try { return T.restore(localStorage.getItem(KEY), Date.now()); }
  catch { return T.newState(Date.now()); }
}
let state = load();
let audio, wakeLock;

function update(next) {
  state = next;
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* still works, just not saved */ }
  render();
  keepAwake();
}

function render() {
  const left = T.timeLeft(state, Date.now());
  const running = state.endAt !== null;
  const time = T.formatTime(left);
  document.documentElement.dataset.mode = state.mode;
  $("time").textContent = time;
  $("wedge").setAttribute("stroke-dasharray", `${left / 3_600_000} 1`);
  $("wedge").style.visibility = left > 0 ? "visible" : "hidden";
  document.title = `${time} ${NAMES[state.mode]}`;
  const paused = left < state.settings[state.mode] * 60_000;
  $("toggle").textContent = running ? "Pause" : paused ? "Resume" : "Start";
  document.querySelectorAll("[data-pick]").forEach((b) =>
    b.setAttribute("aria-pressed", String(b.dataset.pick === state.mode)));
  const filled = T.roundsFilled(state);
  [...$("rounds").children].forEach((dot, i) => dot.classList.toggle("done", i < filled));
  $("count").textContent = state.completed === 1
    ? "1 focus session today" : `${state.completed} focus sessions today`;
}

function tick() {
  const now = Date.now();
  if (state.day !== T.dayKey(now)) update(T.newDay(state, now));
  if (state.endAt !== null && now >= state.endAt) {
    update(T.finish(state, now));
    $("status").textContent = `Time is up. Next: ${NAMES[state.mode]}.`;
    if (state.settings.sound) chime();
  } else if (state.endAt !== null) render();
}

function unlockAudio() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return;
  audio ??= new Ctx();
  audio.resume().catch(() => {});
}

function chime() {
  navigator.vibrate?.([200, 100, 200]);
  if (!audio) return;
  [660, 880, 660, 880].forEach((pitch, i) => {
    const at = audio.currentTime + i * 0.35;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.frequency.value = pitch;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(0.35, at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.33);
    osc.connect(gain).connect(audio.destination);
    osc.start(at);
    osc.stop(at + 0.35);
  });
}

// Phones pause web pages when the screen locks, so keep it on while running.
async function keepAwake() {
  const wanted = state.endAt !== null && document.visibilityState === "visible";
  try {
    if (wanted && (!wakeLock || wakeLock.released)) {
      wakeLock = await navigator.wakeLock?.request("screen");
      if (state.endAt === null) await wakeLock?.release();
    } else if (!wanted) await wakeLock?.release();
  } catch { /* unsupported or battery saver: the timer still runs */ }
}

function toggle() {
  unlockAudio();
  $("status").textContent = "";
  const now = Date.now();
  update(state.endAt === null ? T.start(state, now) : T.pause(state, now));
}

$("toggle").onclick = toggle;
$("reset").onclick = () => update(T.reset(state));
$("skip").onclick = () => update(T.skip(state));
document.querySelectorAll("[data-pick]").forEach((b) => {
  b.onclick = () => { if (b.dataset.pick !== state.mode) update(T.setMode(state, b.dataset.pick)); };
});

const form = $("form");
$("open").onclick = () => {
  for (const k of ["focus", "short", "long"]) form.elements[k].value = state.settings[k];
  for (const k of ["autoStart", "sound"]) form.elements[k].checked = state.settings[k];
  $("settings").showModal();
};
$("cancel").onclick = () => $("settings").close();
form.onsubmit = () => {
  unlockAudio();
  const f = form.elements;
  update(T.changeSettings(state, {
    focus: f.focus.value, short: f.short.value, long: f.long.value,
    autoStart: f.autoStart.checked, sound: f.sound.checked,
  }));
};

document.addEventListener("keydown", (e) => {
  if (e.code !== "Space" || e.repeat || e.target.closest("button, input, dialog")) return;
  e.preventDefault();
  toggle();
});
document.addEventListener("visibilitychange", () => { tick(); keepAwake(); });

// Draw the 60-minute dial.
for (let m = 0; m < 60; m++) {
  const major = m % 5 === 0;
  const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
  Object.entries({ x1: 0, x2: 0, y1: -80, y2: major ? -73 : -76, class: major ? "major" : "",
    transform: `rotate(${m * 6})` }).forEach(([k, v]) => line.setAttribute(k, v));
  $("ticks").append(line);
  if (major) {
    const a = (m * 6 * Math.PI) / 180;
    const label = document.createElementNS("http://www.w3.org/2000/svg", "text");
    label.setAttribute("x", 89 * Math.sin(a));
    label.setAttribute("y", -89 * Math.cos(a));
    label.textContent = m;
    $("ticks").append(label);
  }
}

try { new Worker("./worker.js").onmessage = tick; } catch { setInterval(tick, 250); }
tick();
render();
keepAwake();
