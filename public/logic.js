// Timer rules only: no page or browser code here, so every rule can be tested.

export const ROUNDS = 4;
export const DEFAULTS = { focus: 25, short: 5, long: 15, autoStart: false, sound: true };

export const dayKey = (now) => {
  const d = new Date(now);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
};

// Minutes must be whole numbers from 1 to 60. Anything else uses the fallback.
export function cleanMinutes(value, fallback) {
  const n = Number(value);
  return Number.isInteger(n) && n >= 1 && n <= 60 ? n : fallback;
}

export function cleanSettings(raw = {}) {
  return {
    focus: cleanMinutes(raw.focus, DEFAULTS.focus),
    short: cleanMinutes(raw.short, DEFAULTS.short),
    long: cleanMinutes(raw.long, DEFAULTS.long),
    autoStart: raw.autoStart === true,
    sound: raw.sound !== false,
  };
}

const fullTime = (settings, mode) => settings[mode] * 60_000;

export function newState(now, settings = DEFAULTS) {
  return {
    mode: "focus", endAt: null, remaining: fullTime(settings, "focus"),
    completed: 0, day: dayKey(now), settings,
    // For the log: when this session began, last paused, and its full length.
    startedAt: null, stoppedAt: null, length: fullTime(settings, "focus"), task: "",
  };
}

// While running we store the finish time, not a countdown. A slow or sleeping
// tab therefore cannot make the timer drift.
export const timeLeft = (s, now) =>
  s.endAt === null ? s.remaining : Math.max(0, s.endAt - now);

export const start = (s, now) =>
  s.endAt === null ? { ...s, endAt: now + s.remaining, startedAt: s.startedAt ?? now } : s;

export const pause = (s, now) => ({ ...s, remaining: timeLeft(s, now), endAt: null, stoppedAt: now });

export const setMode = (s, mode) =>
  ({ ...s, mode, endAt: null, startedAt: null, stoppedAt: null,
    remaining: fullTime(s.settings, mode), length: fullTime(s.settings, mode) });

export const reset = (s) => setMode(s, s.mode);

// Skipping never counts as a completed focus session.
export const skip = (s) => setMode(s, s.mode === "focus" ? "short" : "focus");

export function finish(s, now) {
  let next;
  if (s.mode === "focus") {
    const completed = s.completed + 1;
    next = setMode({ ...s, completed }, completed % ROUNDS === 0 ? "long" : "short");
  } else {
    next = setMode(s, "focus");
  }
  return s.settings.autoStart ? start(next, now) : next;
}

// A session already under way keeps its length; an untouched one updates.
export function changeSettings(s, raw) {
  const settings = cleanSettings(raw);
  const next = { ...s, settings };
  return s.startedAt === null ? setMode(next, s.mode) : next;
}

export const newDay = (s, now) =>
  s.day === dayKey(now) ? s : { ...s, day: dayKey(now), completed: 0 };

export function roundsFilled(s) {
  if (s.mode === "long" && s.completed > 0 && s.completed % ROUNDS === 0) return ROUNDS;
  return s.completed % ROUNDS;
}

export function formatTime(ms) {
  const total = Math.ceil(ms / 1000);
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

// Saved data can be missing, old or damaged, so check it before using it.
export function restore(text, now) {
  try {
    const raw = JSON.parse(text);
    const settings = cleanSettings(raw.settings);
    const s = newState(now, settings);
    if (!["focus", "short", "long"].includes(raw.mode)) return s;
    const okTime = (n) => Number.isFinite(n) && n > 0 && n <= 3_600_000;
    const full = fullTime(settings, raw.mode);
    const remaining = okTime(raw.remaining) ? raw.remaining : full;
    const endAt = Number.isFinite(raw.endAt) && raw.endAt <= now + 3_600_000 ? raw.endAt : null;
    const length = okTime(raw.length) ? raw.length : Math.max(full, remaining);
    // Timers saved before the log existed have no start time, so work it out.
    const begun = endAt !== null || remaining < length;
    const guess = (endAt ?? now + remaining) - length;
    return newDay({
      ...s,
      mode: raw.mode,
      endAt, remaining, length,
      startedAt: !begun ? null : Number.isFinite(raw.startedAt) ? raw.startedAt : guess,
      stoppedAt: !begun || endAt !== null ? null : Number.isFinite(raw.stoppedAt) ? raw.stoppedAt : now,
      task: typeof raw.task === "string" ? raw.task.slice(0, 200) : "",
      completed: Number.isInteger(raw.completed) && raw.completed >= 0 ? raw.completed : 0,
      day: raw.day,
    }, now);
  } catch {
    return newState(now);
  }
}
