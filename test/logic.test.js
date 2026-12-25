import test from "node:test";
import assert from "node:assert/strict";
import * as T from "../public/logic.js";

const now = new Date(2026, 0, 5, 9).getTime();
const min = 60_000;

test("a new timer is 25 minutes of focus, not running", () => {
  const s = T.newState(now);
  assert.equal(T.formatTime(T.timeLeft(s, now)), "25:00");
  assert.equal(s.endAt, null);
});

test("pause keeps the time left, and resume continues from it", () => {
  let s = T.pause(T.start(T.newState(now), now), now + 10 * min);
  assert.equal(T.timeLeft(s, now + 99 * min), 15 * min);
  s = T.start(s, now + 100 * min);
  assert.equal(T.timeLeft(s, now + 101 * min), 14 * min);
});

test("the fourth completed focus session earns a long break", () => {
  let s = T.newState(now);
  const breaks = [];
  for (let i = 0; i < 4; i++) {
    s = T.finish(s, now);
    breaks.push(s.mode);
    if (i < 3) s = T.finish(s, now);
  }
  assert.deepEqual(breaks, ["short", "short", "short", "long"]);
  assert.equal(T.roundsFilled(s), 4);
  assert.equal(T.roundsFilled(T.finish(s, now)), 0);
});

test("skipping a focus session does not count it", () => {
  const s = T.skip(T.newState(now));
  assert.equal(s.mode, "short");
  assert.equal(s.completed, 0);
});

test("blank, zero, decimal and too-large minutes use the default", () => {
  for (const bad of ["", " ", "0", "2.5", "61", "abc", null]) assert.equal(T.cleanMinutes(bad, 25), 25);
  assert.equal(T.cleanMinutes("60", 25), 60);
});

test("new settings do not change a session already under way", () => {
  const fresh = T.newState(now);
  assert.equal(T.changeSettings(fresh, { focus: 50 }).remaining, 50 * min);
  const running = T.start(fresh, now);
  assert.equal(T.timeLeft(T.changeSettings(running, { focus: 50 }), now), 25 * min);
});

test("auto-start runs the next session", () => {
  const s = T.finish(T.newState(now, { ...T.DEFAULTS, autoStart: true }), now);
  assert.equal(T.timeLeft(s, now), 5 * min);
  assert.notEqual(s.endAt, null);
});

test("a refresh keeps a running timer; damaged data starts fresh", () => {
  const saved = JSON.stringify(T.start(T.newState(now), now));
  assert.equal(T.timeLeft(T.restore(saved, now + 5 * min), now + 5 * min), 20 * min);
  for (const bad of [null, "", "{oops", "{}"]) assert.equal(T.restore(bad, now).remaining, 25 * min);
});

test("the daily count resets on a new day", () => {
  const s = T.finish(T.newState(now), now);
  assert.equal(T.newDay(s, now).completed, 1);
  assert.equal(T.newDay(s, now + 24 * 60 * min).completed, 0);
});
