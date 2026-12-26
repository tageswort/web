import assert from "node:assert/strict";
import test from "node:test";

const stored = new Map();
globalThis.localStorage = { getItem: (key) => stored.get(key) ?? null, setItem: (key, value) => stored.set(key, value), removeItem: (key) => stored.delete(key) };
const { makeDraft } = await import("../public/assets/liturgy-plan.js");
const { chooseIntentionDrafts } = await import("../public/assets/preferences.js");

const parts = ["church", "world", "needs", "community"];
const suggestions = { reflection: [["Isaiah 40:3", "why"]], intentions: Object.fromEntries(parts.map((part) => [part, [[`Draft for ${part}`, "why"]]])) };
const context = {
  celebration: { season: "ADVENT" }, readingSets: [], songLanguages: [], usualSet: "",
  forSet: () => ({ readings: {}, suggestions, musicFor: () => ({ entrance: [["Song"]], gifts: [], communion: [], closing: [] }) }),
};
const texts = (draft) => parts.map((part) => draft.intentions[part].text);

// The About page promises it: no prayer written with AI is in a plan unless someone asks for it.
test("a new plan holds no drafted prayer until the reader asks for drafts", () => {
  const plan = makeDraft(context, null);
  assert.deepEqual(texts(plan), ["", "", "", ""]);
  assert.equal(plan.music.entrance.text, "Song");

  chooseIntentionDrafts(true);
  assert.deepEqual(texts(makeDraft(context, null)), parts.map((part) => `Draft for ${part}`));
  chooseIntentionDrafts(false);
  assert.deepEqual(texts(makeDraft(context, null)), ["", "", "", ""]);
});

test("a saved plan keeps its prayers either way", () => {
  const saved = { intentions: { church: { text: "Draft for church" }, needs: { text: "For Maria." } } };
  assert.deepEqual(texts(makeDraft(context, saved)), ["Draft for church", "", "For Maria.", ""]);
  chooseIntentionDrafts(true);
  assert.deepEqual(texts(makeDraft(context, saved)), ["Draft for church", "Draft for world", "For Maria.", "Draft for community"]);
});

test("the suggested prayers follow the readings and don't repeat from one Sunday to the next", async () => {
  const { readFileSync } = await import("node:fs");
  const { liturgySuggestions } = await import("../public/assets/liturgy-suggestions.js");
  const { themeVocabulary } = await import("../public/assets/repertoire.js");
  const { default: english } = await import("../public/assets/locales/en.js");
  const read = (path) => JSON.parse(readFileSync(new URL(`../public/api/${path}`, import.meta.url)));
  assert.deepEqual(Object.keys(english.plan.themed).sort(), [...themeVocabulary].sort(), "a prayer for every theme");
  const { celebrations } = read("reading-themes.json");
  let before;
  let sundays = 0;
  const repeated = Object.fromEntries(parts.map((part) => [part, 0]));
  for (const day of [2026, 2027].flatMap((year) => read(`calendar/${year}/us.json`).days)) {
    if (new Date(`${day.date}T00:00:00Z`).getUTCDay() !== 0) continue;
    const event = day.events.reduce((highest, item) => (item.rank > highest.rank ? item : highest));
    const themes = celebrations[event.key][day.sunday_cycle];
    const { intentions } = liturgySuggestions(day.season, { ...event, readings: { gospel: "" } }, { content: english.plan, themes, date: day.date });
    const first = Object.fromEntries(parts.map((part) => [part, intentions[part][0][0]]));
    assert.equal(first.church, english.plan.themed[themes[0]]);
    for (const part of parts) repeated[part] += first[part] === before?.[part];
    before = first;
    sundays += 1;
  }
  assert.deepEqual([repeated.world, repeated.needs, repeated.community], [0, 0, 0]);
  // Some neighbouring Sundays share their main theme.
  assert.ok(repeated.church <= sundays / 8, String(repeated.church));
});

// The homily belongs to the priest or deacon, so no plan fills the place after it on its own.
test("a new plan has no reflection passage, and a saved one stays", () => {
  assert.equal(makeDraft(context, null).reflection.text, "");
  assert.deepEqual(makeDraft(context, { reflection: { text: "Isaiah 40:3" } }).reflection, { text: "Isaiah 40:3", reason: "why" });
});
