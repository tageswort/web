import assert from "node:assert/strict";
import { test } from "node:test";
import { writtenAdditions } from "../public/assets/additions.js";
import { schedule, timeIn, usualMinutes, validTimeline } from "../public/assets/timeline.js";

const item = (id, place, title = id) => ({ id, place, title: { text: title }, notes: { text: "" } });

test("a Mass of an hour runs from its beginning", () => {
  const { rows, ends } = schedule(validTimeline({ start: "09:30" }), []);
  assert.deepEqual(rows.map(({ key, begins }) => `${begins} ${key}`), ["09:30 introductory", "09:37 word", "09:59 faithful", "10:03 eucharist", "10:25 concluding"]);
  assert.equal(ends, "10:30");
  assert.equal(Object.values(usualMinutes).reduce((sum, minutes) => sum + minutes), 60);
});

test("what comes before Mass counts back, and additions stand in their place", () => {
  const additions = [item("dance", "after"), item("stations", "before"), item("play", "word"), item("rosary", "before"), item("empty", "after", "")];
  const timeline = validTimeline({ on: true, start: "09:00", minutes: { stations: 30, rosary: 20, play: 5, dance: 45, unknown: 9, word: 400 } }, additions);
  const { rows, ends } = schedule(timeline, additions);
  assert.deepEqual(rows.map(({ key, begins }) => `${begins} ${key}`), ["08:10 stations", "08:40 rosary", "09:00 introductory", "09:07 word", "09:29 play", "09:34 faithful", "09:38 eucharist", "10:00 concluding", "10:05 dance"]);
  assert.equal(ends, "10:50");
  assert.ok(!("unknown" in timeline.minutes));
  const times = Object.fromEntries(rows.map(({ key, begins, minutes }) => [key, { begins, minutes }]));
  assert.deepEqual(writtenAdditions(additions, times)[0], { place: "after", title: "dance", text: "", begins: "10:05", minutes: 45 });
});

test("a vigil can cross midnight, and broken values fall back", () => {
  assert.equal(schedule(validTimeline({ start: "23:30" }), []).ends, "00:30");
  assert.equal(schedule(validTimeline({ start: "00:05" }, []), [item("a", "before")]).rows[0].begins, "23:55");
  for (const broken of [undefined, null, "x", { start: "25:00", minutes: { word: -1 }, on: "yes" }]) assert.deepEqual(validTimeline(broken), { on: false, start: "10:00", minutes: usualMinutes });
});

test("the beginning comes from the service details when they hold a time", () => {
  assert.deepEqual(["St Mary, 18:30", "Sunday 9.15", "10h30", "Parish 7:00 pm", "12:15 am", "Room 12", "25:10", "", undefined].map(timeIn), ["18:30", "09:15", "10:30", "19:00", "00:15", undefined, undefined, undefined, undefined]);
});
