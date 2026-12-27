import assert from "node:assert/strict";
import { test } from "node:test";
import { writtenAdditions } from "../public/assets/additions.js";
import { schedule, startDiffers, startFrom, timeIn, timesIn, usualMinutes, validTimeline } from "../public/assets/timeline.js";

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
  for (const broken of [undefined, null]) assert.deepEqual(validTimeline(broken), { on: false, start: "10:00", by: "", minutes: usualMinutes });
  for (const broken of ["x", { start: "25:00", minutes: { word: -1 }, on: "yes", by: "me" }]) assert.deepEqual(validTimeline(broken), { on: false, start: "10:00", by: undefined, minutes: usualMinutes });
});

test("the beginning comes from the service details when they hold a time", () => {
  assert.deepEqual(["St Mary, 18:30", "Sunday 9.15", "10h30", "Parish 7:00 pm", "12:15 am", "Room 12", "25:10", "", undefined].map(timeIn), ["18:30", "09:15", "10:30", "19:00", "00:15", undefined, undefined, undefined, undefined]);
});

test("a time is read the way people write it", () => {
  const notes = { "St. Mary, 10 am": "10:00", "9am": "09:00", "7 p.m.": "19:00", "Messe 18 Uhr": "18:00", "18h": "18:00", "19.00 uur": "19:00", "24.12., 18:00": "18:00",
    "18:30 am Samstag": "18:30", "10 am Sonntag": undefined, "2 Lektoren": undefined, "Halle 3": undefined };
  for (const [note, time] of Object.entries(notes)) assert.equal(timeIn(note), time, note);
});

test("a date isn't taken for a time", () => {
  const notes = { "St. Peter, 09.05.2027, 18:00": ["18:00"], "09.05.2027": [], "9.5.27, 9.15 Uhr": ["09:15"], "Sonntag, 09.05., 18 Uhr": ["18:00"], "So 09.05. 2027 um 10.30": ["10:30"],
    "2027-05-09 18:00": ["18:00"], "09/05/2027 10h30": ["10:30"], "Messe um 9.15. Danach Kaffee": ["09:15"], "18:00, 09.05.2027": ["18:00"], "05.23.2027 7 pm": ["19:00"] };
  for (const [note, times] of Object.entries(notes)) assert.deepEqual(timesIn(note), times, note);
});

test("several times are all noticed, and a range counts once", () => {
  const notes = { "Confession 17:30, Mass 18:00": ["17:30", "18:00"], "18:00–19:00": ["18:00"], "18:00 - 19:00, rehearsal 17:00": ["18:00", "17:00"], "10–11 Uhr": ["10:00"], "7-8 pm": ["19:00"],
    "18:00 and 18:00": ["18:00"] };
  for (const [note, times] of Object.entries(notes)) assert.deepEqual(timesIn(note), times, note);
  const at = (start, by) => ({ on: true, start, by });
  assert.equal(startDiffers(at("17:30", ""), "Confession 17:30, Mass 18:00"), true, "nobody chose between the two");
  assert.equal(startDiffers(at("18:00", "hand"), "Confession 17:30, Mass 18:00"), false, "the team chose one of them");
  assert.equal(startDiffers(at("08:00", "hand"), "Confession 17:30, Mass 18:00"), true);
});

test("the end of a range says which half of the day is meant", () => {
  const notes = {
    "St Mary, 6:00–7:00 pm": ["18:00"], "6:30-7:30 PM": ["18:30"], "6:00 – 7:15 p.m.": ["18:00"], "6-7:30 pm": ["18:00"], "9:00–10:00 am": ["09:00"], "10–11:30 am": ["10:00"],
    "12:00–1:00 pm": ["12:00"], "12:15-1 pm": ["12:15"], "12:00–1:00 am": ["00:00"], "11:00 am–1:00 pm": ["11:00"], "6:00 pm–7:00 pm": ["18:00"], "11 pm–12:30 am": ["23:00"],
    "18:00–7:00 pm": ["18:00"], "18:00–19:00": ["18:00"], "18:00–19:00 Uhr": ["18:00"], "10–11h30": ["10:00"], "23:30–00:30": ["23:30"], "9:00-10:00": ["09:00"],
    "from 6 to 7 pm": ["18:00"], "von 18 bis 19 Uhr": ["18:00"], "de 18h à 19h": ["18:00"], "de 6 a 7:30 pm": ["18:00"], "dari 18.00 sampai 19.00": ["18:00"],
    "Confession 5:00–5:45 pm, Mass 6:00–7:00 pm": ["17:00", "18:00"], "Sunday 9.5.27, 6:00–7:00 pm": ["18:00"],
  };
  for (const [note, times] of Object.entries(notes)) assert.deepEqual(timesIn(note), times, note);
});

test("around noon and midnight the team is asked", () => {
  // The first is the likelier one. Two times mean that the plan asks until somebody sets the beginning.
  const notes = { "11:00–1:00 pm": ["11:00", "23:00"], "11-1 pm": ["11:00", "23:00"], "10–12 pm": ["10:00", "22:00"], "11:30–12:30 am": ["23:30", "11:30"], "11–12 am": ["23:00", "11:00"] };
  for (const [note, times] of Object.entries(notes)) {
    assert.deepEqual(timesIn(note), times, note);
    assert.equal(startDiffers({ on: true, start: times[0], by: "" }, note), true, note);
    assert.equal(startDiffers({ on: true, start: times[1], by: "hand" }, note), false, note);
  }
});

test("a number that is no time doesn't begin a range", () => {
  const notes = { "Halle 3 - 10 Uhr": ["03:00", "10:00"], "Room 12 - 18:00": ["12:00", "18:00"], "Room 14 - 18:00": ["14:00", "18:00"], "Room 17 - 18:00": ["17:00", "18:00"], "Sonntag 10 - 11 Uhr": ["10:00"], "Room 12, 18:00": ["18:00"], "2027 - 18:00": ["18:00"], "22–1 Uhr": ["22:00", "01:00"], "17–18:00": ["17:00"],
    "Psalm 23, 6:00 pm": ["18:00"], "2 to 3 readers": [], "3-4 Lektoren": [] };
  for (const [note, times] of Object.entries(notes)) assert.deepEqual(timesIn(note), times, note);
});

test("a beginning from the wrong half of the day is corrected when the plan opens", () => {
  const open = (by) => startFrom({ ...validTimeline({ on: true, start: "06:00", by }) }, "St Mary, 6:00–7:00 pm");
  assert.deepEqual(["", "hand", "copy"].map((by) => open(by).start), ["18:00", "06:00", "06:00"]);
  assert.equal(startDiffers(open("hand"), "St Mary, 6:00–7:00 pm"), true, "the team's own time stays, and the plan asks");
  assert.equal(startDiffers(open(undefined), "St Mary, 6:00–7:00 pm"), true, "so it does in a plan from before");
});

test("a beginning read from a date before is corrected when the plan opens", () => {
  const open = (by) => startFrom({ ...validTimeline({ on: true, start: "09:05", by }) }, "St. Peter, 09.05.2027, 18:00").start;
  assert.deepEqual(["", "hand", "copy"].map(open), ["18:00", "09:05", "09:05"]);
});

test("the beginning follows the service details until the team sets it", () => {
  const follow = (timeline, service) => startFrom(timeline, service, { edited: true });
  const inferred = follow(validTimeline(), "A 18:00");
  assert.deepEqual([inferred.start, inferred.by], ["18:00", ""]);
  assert.equal(follow(inferred, "A 19:00").start, "19:00");
  assert.equal(follow(inferred, "A").start, "18:00", "no time says nothing");
  assert.equal(follow({ ...inferred, start: "17:45", by: "hand" }, "A 19:00").start, "17:45");
  const copied = follow({ ...inferred, by: "copy" }, "B 07:00");
  assert.deepEqual([copied.start, copied.by], ["07:00", ""]);
});

test("a plan saved before keeps its beginning", () => {
  const saved = (start, service) => startFrom(validTimeline({ on: true, start }), service);
  assert.deepEqual([saved("18:00", "B 07:00").start, saved("18:00", "B 07:00").by], ["18:00", "hand"]);
  assert.equal(saved("07:00", "B 07:00").by, "");
  assert.equal(saved("10:00", "B").by, "");
});

test("a beginning that could be wrong is noticed", () => {
  const at = (start, by = "") => ({ on: true, start, by });
  assert.equal(startDiffers(at("18:00", "hand"), "B 07:00"), true);
  assert.equal(startDiffers(at("07:00"), "B 07:00"), false);
  assert.equal(startDiffers(at("18:00", "copy"), "Dawn Mass"), true, "still the time of the other Mass");
  assert.equal(startDiffers(at("18:00", "hand"), "Dawn Mass"), false);
  assert.equal(startDiffers({ ...at("18:00", "hand"), on: false }, "B 07:00"), false);
});
