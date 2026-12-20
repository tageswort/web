import assert from "node:assert/strict";
import test from "node:test";

const stored = new Map();
globalThis.localStorage = { getItem: (key) => stored.get(key) ?? null, setItem: (key, value) => stored.set(key, value), removeItem: (key) => stored.delete(key) };
const { makeDraft } = await import("../public/assets/liturgy-plan.js");
const { chooseIntentionDrafts } = await import("../public/assets/preferences.js");

const parts = ["church", "world", "needs", "community"];
const suggestions = { reflection: [], intentions: Object.fromEntries(parts.map((part) => [part, [[`Draft for ${part}`, "why"]]])) };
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
