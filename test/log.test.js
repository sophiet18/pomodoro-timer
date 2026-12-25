import test from "node:test";
import assert from "node:assert/strict";
import * as T from "../public/logic.js";
import * as L from "../public/log.js";

const now = new Date(2026, 0, 5, 9).getTime();
const min = 60_000;
const running = { ...T.start(T.newState(now), now), task: " Reply to emails " };

test("a finished session logs its real end time, even if noticed later", () => {
  assert.deepEqual(L.makeEntry(running, now + 90 * min, true),
    { id: now, start: now, end: now + 25 * min, minutes: 25, task: "Reply to emails", completed: true });
});

test("a session stopped early logs focused time without the pause", () => {
  let s = T.pause(running, now + 10 * min);
  assert.equal(L.makeEntry(s, now + 60 * min, false).end, now + 10 * min);
  s = T.start(s, now + 30 * min);
  const e = L.makeEntry(s, now + 35 * min, false);
  assert.deepEqual([e.start, e.end, e.minutes, e.completed], [now, now + 35 * min, 15, false]);
});

test("breaks, unstarted sessions and under a minute are not logged", () => {
  assert.equal(L.makeEntry(T.newState(now), now, false), null);
  assert.equal(L.makeEntry(running, now + 59_000, false), null);
  assert.equal(L.makeEntry(T.start(T.setMode(running, "short"), now), now + 5 * min, true), null);
});

test("changing settings mid-session keeps the logged minutes right", () => {
  const s = T.changeSettings(running, { focus: 10 });
  assert.equal(L.makeEntry(s, now + 5 * min, false).minutes, 5);
  assert.equal(L.makeEntry(s, now + 25 * min, true).minutes, 25);
});

test("the same session is not listed twice", () => {
  const e = L.makeEntry(running, now + 25 * min, true);
  assert.equal(L.addEntry(L.addEntry([], e), e).length, 1);
});

test("CSV handles commas, quotes, Chinese, blanks and formulas", () => {
  const e = L.makeEntry(running, now + 25 * min, true);
  const lines = L.toCsv([e, { ...e, task: 'Call "Amy", 覆電郵' }, { ...e, task: "=1+1" }, { ...e, task: "" }]).split("\r\n");
  assert.equal(lines[0], '\uFEFF"Date","Start","End","Focus minutes","Task","Result"');
  assert.equal(lines[1], '"2026-01-05","09:00","09:25","25","Reply to emails","Completed"');
  assert.match(lines[2], /"Call ""Amy"", 覆電郵"/);
  assert.match(lines[3], /"'=1\+1"/);
  assert.match(lines[4], /"25","","Completed"/);
});

test("a timer saved by the first version still loads and can be logged", () => {
  const old = JSON.stringify({ mode: "focus", endAt: now + 5 * min, remaining: 25 * min,
    completed: 0, day: T.dayKey(now), settings: T.DEFAULTS });
  const e = L.makeEntry(T.restore(old, now), now + 5 * min, true);
  assert.deepEqual([e.start, e.minutes], [now - 20 * min, 25]);
});

test("a damaged log loads as empty", () => {
  for (const bad of [null, "", "{oops", "{}", "[null]"]) assert.deepEqual(L.restoreLog(bad), []);
});
