import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { easter, novenaStatus, orderNovenas, validNovena } from "../public/assets/novenas.js";

const folder = new URL("../public/novenas/", import.meta.url);
const read = (name) => JSON.parse(readFileSync(new URL(name, folder)));
const day = (text) => Date.parse(`${text}T00:00:00Z`);
const iso = (time) => new Date(time).toISOString().slice(0, 10);
const index = read("index.json");
const rule = (id) => index.novenas.find((novena) => novena.id === id).rule;

test("Easter falls on the right Sunday", () => {
  assert.deepEqual([2024, 2025, 2026, 2027, 2028].map((year) => iso(easter(year))),
    ["2024-03-31", "2025-04-20", "2026-04-05", "2027-03-28", "2028-04-16"]);
});

test("each novena takes the nine days before its feast", () => {
  const window = (id, today) => {
    const status = novenaStatus(rule(id), day(today));
    return [status.kind, iso(status.start), iso(status.end)];
  };
  assert.deepEqual(window("holy-spirit", "2027-01-01"), ["upcoming", "2027-05-07", "2027-05-15"], "Friday after the Ascension to the eve of Pentecost");
  assert.deepEqual(window("sacred-heart", "2027-01-01"), ["upcoming", "2027-05-26", "2027-06-03"]);
  assert.deepEqual(window("anthony", "2026-06-07"), ["now", "2026-06-04", "2026-06-12"]);
  assert.equal(novenaStatus(rule("anthony"), day("2026-06-07")).day, 4);
  assert.deepEqual(window("immaculate-conception", "2026-12-18"), ["upcoming", "2027-11-29", "2027-12-07"], "after the feast, next year's");
  assert.deepEqual(window("lourdes", "2026-12-18"), ["upcoming", "2027-02-02", "2027-02-10"]);
  assert.equal(novenaStatus(rule("three-hail-marys"), day("2026-12-18")).kind, "any");
});

test("novenas often prayed in the reader's community come first, then by date", () => {
  const ids = (language, calendar, today) => orderNovenas(index.novenas, { language, calendar, today: day(today) })
    .map(({ novena, popular }) => `${popular ? "+" : ""}${novena.id}`);
  const indonesian = ids("id", "nz", "2026-12-18");
  assert.equal(indonesian[0], "+lourdes", "the next to begin");
  assert.ok(indonesian.indexOf("+three-hail-marys") < indonesian.indexOf("rita"), "popular any-time before other novenas");
  assert.ok(ids("en", "ph", "2026-12-18").includes("+perpetual-help"), "the Philippines calendar");
  assert.ok(!ids("en", "nz", "2026-12-18").includes("+perpetual-help"));
  assert.deepEqual(ids("en", "nz", "2026-06-07").slice(0, 2), ["+sacred-heart", "+anthony"], "novenas prayed now come first; in 2026 these two overlap");
});

test("every novena has its names and valid texts", () => {
  const languages = ["de", "en", "es", "fil", "fr", "id", "it", "nl", "pt"];
  assert.equal(index.novenas.length, 10);
  assert.ok(!index.novenas.some((novena) => novena.id === "divine-mercy"), "only texts that need no permission");
  for (const novena of index.novenas) {
    assert.deepEqual(Object.keys(novena.names).sort(), languages, novena.id);
    assert.ok(novena.languages.includes("en"), novena.id);
    for (const language of novena.languages) {
      const texts = read(`${novena.id}.${language}.json`);
      assert.ok(validNovena(texts, novena.id, language), `${novena.id}.${language}`);
      assert.equal(texts.name, novena.names[language]);
      // The prayer to the Holy Spirit asks for the Spirit himself; the others leave room for a request.
      if (texts.prayer && novena.id !== "holy-spirit") assert.ok(/…/.test(texts.prayer), `${novena.id}.${language} leaves room for a request`);
    }
  }
});

test("novena files in an unexpected shape are refused", () => {
  const good = read("anthony.en.json");
  assert.ok(validNovena(good, "anthony", "en"));
  for (const bad of [
    { ...good, id: "jude" },
    { ...good, days: good.days.slice(0, 8) },
    { ...good, closing: ["unknown"] },
    { ...good, prayer: undefined },
    { ...good, about: 42 },
  ]) assert.equal(validNovena(bad, "anthony", "en"), false);
});

test("prayers have a source, and none of them was written by AI", () => {
  for (const novena of index.novenas) {
    for (const language of novena.languages) {
      const { source, prayer } = read(`${novena.id}.${language}.json`);
      assert.ok(source && prayer, `${novena.id}.${language}`);
      // A translation may have had help, and then says so.
      if (/\b(AI|KI)\b/.test(source)) assert.match(source, /übersetzt|diterjemahkan/, `${novena.id}.${language}: ${source}`);
      assert.doesNotMatch(source, /Tageswort/, `${novena.id}.${language}`);
    }
  }
});
