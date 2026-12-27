import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { massDate, massDays, planObstacle, readingSets } from "../public/assets/liturgy-plan.js";
import { profiles } from "../public/assets/profiles.js";

const mass = { first_reading: "Acts 2:1-11", responsorial_psalm: "Psalm 104:1", second_reading: "Galatians 5:16-25", gospel: "John 15:26-27" };

test("a day has one set of readings, or one for each of its Masses", () => {
  assert.deepEqual(readingSets(mass), { "": mass });
  assert.deepEqual(readingSets({ vigil: { ...mass, gospel: "John 7:37-39" }, day: mass }), { vigil: { ...mass, gospel: "John 7:37-39" }, day: mass });
  // A Mass without all its readings can't be planned. Further readings, as on Palm Sunday, are listed as well.
  const { gospel, ...incomplete } = mass;
  assert.deepEqual(readingSets({ vigil: incomplete, day: mass }), { day: mass });
  assert.deepEqual(readingSets({ palm_gospel: "Mark 11:1-10", ...mass }), { "": { palm_gospel: "Mark 11:1-10", ...mass } });
  assert.deepEqual(readingSets(undefined), {});
});

test("every Sunday can be planned, except those listed here", () => {
  const missing = new Set();
  for (const year of [2026, 2027]) {
    for (const calendar of Object.keys(profiles)) {
      for (const day of JSON.parse(readFileSync(new URL(`../public/api/calendar/${year}/${calendar}.json`, import.meta.url))).days) {
        if (new Date(`${day.date}T00:00:00Z`).getUTCDay() !== 0) continue;
        const main = day.events.reduce((best, event) => !best || event.rank > best.rank ? event : best, null);
        if (!Object.keys(readingSets(main.readings)).length) missing.add(`${calendar} ${day.date}`);
      }
    }
  }
  assert.deepEqual([...missing].sort(), ["nl 2026-10-25", "nl 2027-11-07", "pt 2027-02-07"]);
});

test("solemnities on weekdays can be planned, and nothing with an order of its own", () => {
  const open = new Set();
  const closed = new Map();
  for (const year of [2026, 2027]) {
    for (const calendar of Object.keys(profiles)) {
      for (const day of JSON.parse(readFileSync(new URL(`../public/api/calendar/${year}/${calendar}.json`, import.meta.url))).days) {
        if (new Date(`${day.date}T00:00:00Z`).getUTCDay() === 0) continue;
        const main = day.events.reduce((best, event) => !best || event.rank > best.rank ? event : best, null);
        const obstacle = planObstacle(day, main);
        if (!obstacle) open.add(main.key);
        else if (obstacle !== "liturgy.onlySundays") closed.set(main.key, obstacle);
        if (main?.key === "Christmas") assert.deepEqual(Object.keys(readingSets(main.readings)), ["vigil", "night", "dawn", "day"], `${calendar} ${day.date}`);
      }
    }
  }
  assert.deepEqual([...open].sort(), ["AllSaints", "Annunciation", "AparecidaPatronBrazil", "Ascension", "Assumption", "Christmas", "CorpusChristi", "Epiphany", "GuadalupePatronMexico", "HelpChristiansAustralia", "ImmaculateConception",
    "MaryMotherOfGod", "NativityJohnBaptist", "SacredHeart", "StJamesPatronSpain", "StJoseph", "StNicholasFlue", "StPatrick", "StsPeterPaulAp"]);
  assert.deepEqual([...closed.keys()].sort(), ["AllSouls", "AshWednesday", "EasterVigil", "GoodFri", "HolyThurs"]);
  assert.deepEqual(new Set(closed.values()), new Set(["liturgy.ownOrder"]));
});

test("a Mass on the evening before has that date", () => {
  assert.equal(massDate("2026-12-25", { readingSet: "vigil" }), "2026-12-24");
  assert.equal(massDate("2026-12-25", { readingSet: "night" }), "2026-12-24");
  assert.equal(massDate("2026-12-25", { readingSet: "night", massDay: "same" }), "2026-12-25");
  assert.equal(massDate("2026-12-25", { readingSet: "day" }), "2026-12-25");
  assert.equal(massDate("2027-01-01", { massDay: "before" }), "2026-12-31");
  assert.equal(massDate("2026-12-20"), "2026-12-20");
});

test("a Mass is only offered on a day when it can be celebrated", () => {
  const days = (id, sets, set) => massDays({ celebration: { id }, readingSets: sets }, set);
  const christmas = ["vigil", "night", "dawn", "day"];
  assert.deepEqual(christmas.map((set) => days("Christmas", christmas, set)), [["before"], ["before", "same"], ["same"], ["same"]]);
  assert.deepEqual(["vigil", "day"].map((set) => days("Pentecost", ["vigil", "day"], set)), [["before"], ["same"]]);
  assert.deepEqual(days("Easter", [], undefined), ["same"], "the evening before belongs to the Easter Vigil");
  assert.deepEqual(days("OrdSunday3", [], undefined), ["before", "same"], "a Saturday evening Mass");
});
