import assert from "node:assert/strict";
import { test } from "node:test";
import { anotherMass, copyForMass, isMassOf, massesOf, removedMass, planSetting } from "../public/assets/masses.js";
import { reconcile } from "../public/assets/sync.js";

const first = "tageswort.liturgy-plan.v1.nz.2026-12-20";

test("each further Mass gets a key of its own that an account accepts", () => {
  const key = anotherMass(first + ".id", Date.parse("2026-12-18T05:00:00Z"), 0.5);
  assert.match(key, /^tageswort\.liturgy-plan\.v1\.nz\.2026-12-20\.id\.m-[a-z0-9]+$/);
  assert.match(key, /^tageswort\.[a-z0-9._-]{1,100}$/, "the form supabase/schema.sql asks for");
  assert.notEqual(anotherMass(first, 1, 0.1), anotherMass(first, 1, 0.9), "two devices at the same moment");
});

test("a Sunday lists its Masses in the order they were added, without removed ones or other languages", () => {
  const second = anotherMass(first, 1766000000000, 0);
  const third = anotherMass(first, 1766000001000, 0);
  const gone = anotherMass(first, 1766000002000, 0);
  const stored = { [third]: {}, [second]: {}, [gone]: removedMass, [first]: {}, [`${first}.id`]: {}, [`${first}.id.m-x`]: {}, "tageswort.settings": {} };
  assert.deepEqual(massesOf(first, Object.keys(stored), (key) => stored[key]), [first, second, third]);
  assert.deepEqual(massesOf(first, [], () => null), [first]);
  assert.equal(isMassOf(first, `${first}.id`), false);
  assert.equal(isMassOf(first, second), true);
});

test("a copy keeps songs and prayers, leaves ministers empty, and doesn't change the original", () => {
  const draft = { service: { text: "8:00" }, ministers: { text: "Ana" }, music: { entrance: { text: "A" } }, acknowledged: "seen" };
  const copy = copyForMass(draft);
  copy.music.entrance.text = "B";
  assert.deepEqual(copy, { service: { text: "8:00" }, ministers: { text: "" }, music: { entrance: { text: "B" } } });
  assert.equal(draft.music.entrance.text, "A");
  assert.equal(draft.ministers.text, "Ana");
});

test("removing a Mass reaches the account instead of being undone by it", () => {
  const key = anotherMass(first, 1, 0);
  const plan = reconcile(new Map([[key, { value: removedMass, modified: "2026-12-18T06:00:00.000Z" }]]), [{ key, value: { service: {} }, modified_at: "2026-12-18T05:00:00.000Z" }]);
  assert.deepEqual(plan.push.map((row) => row.value), [removedMass]);
  assert.equal(plan.apply.length, 0);
});

test("a key tells the calendar, date, and language of its plan", () => {
  assert.deepEqual(planSetting("us.2026-12-20"), { calendar: "us", date: "2026-12-20", language: "en" });
  assert.deepEqual(planSetting("us-ascension-thursday.2026-12-20.es.m-abc12"), { calendar: "us-ascension-thursday", date: "2026-12-20", language: "es" });
  assert.deepEqual(planSetting("be.2026-12-20.m-fil12"), { calendar: "be", date: "2026-12-20", language: "en" });
});

test("another Mass takes over the minutes, but its beginning is only the one of the first", () => {
  const timeline = { on: true, start: "18:00", by: "hand", minutes: { word: 30 } };
  assert.deepEqual(copyForMass({ timeline }).timeline, { ...timeline, by: "copy" });
  assert.equal(timeline.by, "hand");
});
