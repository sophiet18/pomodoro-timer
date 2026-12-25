// The session log: what gets recorded, and how it becomes a spreadsheet file.
import { dayKey, timeLeft } from "./logic.js";

const MINUTE = 60_000;

// Turns the current focus session into a log entry, or null if there is
// nothing worth recording (a break, or less than a minute of focus).
export function makeEntry(s, now, completed) {
  if (s.mode !== "focus" || s.startedAt === null) return null;
  const focused = completed ? s.length : s.length - timeLeft(s, now);
  if (focused < MINUTE) return null;
  const end = s.endAt === null ? s.stoppedAt : Math.min(now, s.endAt);
  return {
    id: s.startedAt, start: s.startedAt, end,
    minutes: Math.round(focused / MINUTE), task: s.task.trim(), completed,
  };
}

// The same session is never listed twice, even with the app open in two tabs.
export const addEntry = (log, entry) =>
  [...log.filter((e) => e.id !== entry.id), entry].sort((a, b) => a.start - b.start);

export const onDay = (log, now) => log.filter((e) => dayKey(e.start) === dayKey(now));

export function restoreLog(text) {
  try {
    const raw = JSON.parse(text);
    return Array.isArray(raw) ? raw.filter((e) => e
      && [e.id, e.start, e.end, e.minutes].every(Number.isFinite)
      && typeof e.task === "string") : [];
  } catch { return []; }
}

const two = (n) => String(n).padStart(2, "0");
export const dateText = (ms) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
};
export const timeText = (ms) => {
  const d = new Date(ms);
  return `${two(d.getHours())}:${two(d.getMinutes())}`;
};

// Quotes keep commas inside a note in one column. The leading apostrophe stops
// a spreadsheet from treating a note such as "=1+1" as a formula.
function cell(value) {
  let text = String(value);
  if (/^[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

export function toCsv(log) {
  const rows = log.map((e) => [
    dateText(e.start), timeText(e.start), timeText(e.end), e.minutes, e.task,
    e.completed ? "Completed" : "Stopped early",
  ]);
  const all = [["Date", "Start", "End", "Focus minutes", "Task", "Result"], ...rows];
  // The first character tells spreadsheets the file is UTF-8, so Chinese works.
  return "\uFEFF" + all.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
}
