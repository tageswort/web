import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

class FakeStorage {
  getItem(key) { return Object.hasOwn(this, key) ? this[key] : null; }
  setItem(key, value) { this[key] = String(value); }
  removeItem(key) { delete this[key]; }
}
globalThis.localStorage = new FakeStorage();
const { prayerLimits, removePrayer, savedPrayers, savePrayer } = await import("../public/assets/my-prayers.js");
const { isSynced, prayerPrefix, syncedDocuments } = await import("../public/assets/storage.js");
const { furtherLimits } = await import("../public/assets/further-intentions.js");
const texts = (language = "en") => savedPrayers(language).map(({ text }) => text);

beforeEach(() => {
  for (const key of Object.keys(localStorage)) localStorage.removeItem(key);
});

test("saved prayers come back, the language of the plan first and then the newest", () => {
  assert.equal(savePrayer("  For our choir. ", { language: "en", now: 1000 }), "saved");
  assert.equal(savePrayer("Untuk para katekis.", { language: "id", now: 2000 }), "saved");
  assert.equal(savePrayer("For those who travel.", { language: "en", now: 3000 }), "saved");
  assert.deepEqual(texts(), ["For those who travel.", "For our choir.", "Untuk para katekis."]);
  assert.deepEqual(texts("id"), ["Untuk para katekis.", "For those who travel.", "For our choir."]);
});

test("a prayer that can't be saved says why", () => {
  savePrayer("For our choir.", { language: "en" });
  assert.equal(savePrayer(" \n ", { language: "en" }), "empty");
  assert.equal(savePrayer("For our choir. ", { language: "en" }), "known");
  assert.equal(savePrayer("x".repeat(prayerLimits.text + 1), { language: "en" }), "tooLong");
  assert.deepEqual(texts(), ["For our choir."]);
  assert.equal(prayerLimits.text, furtherLimits.text, "a saved prayer fits into every intention");
});

test("a changed prayer keeps its place, language, and key", () => {
  savePrayer("For our choir.", { language: "id", now: 1000 });
  savePrayer("For those who travel.", { language: "en", now: 2000 });
  const { key } = savedPrayers("id")[0];
  assert.equal(savePrayer("For our choir and organist.", { language: "en", key, now: 5000 }), "saved");
  assert.equal(savePrayer("For our choir and organist.", { language: "en", key }), "saved", "unchanged is fine, too");
  assert.deepEqual(savedPrayers("en")[1], { key, text: "For our choir and organist.", language: "id", added: new Date(1000).toISOString() });
});

test("a removed prayer leaves only a mark, which syncs and makes room again", () => {
  for (let index = 0; index < prayerLimits.items; index++) assert.equal(savePrayer(`Prayer ${index}`, { language: "en", now: 1000 + index }), "saved");
  assert.equal(savePrayer("One more", { language: "en" }), "full");
  const { key } = savedPrayers("en").at(-1);
  removePrayer(key);
  assert.equal(texts().length, prayerLimits.items - 1);
  assert.deepEqual(syncedDocuments().get(key).value, { removed: true });
  assert.equal(savePrayer("One more", { language: "en" }), "saved");
  assert.equal([...syncedDocuments().keys()].filter((name) => name.startsWith(prayerPrefix)).length, prayerLimits.items);
});

test("the account accepts every key, and all prayers together stay well below its limits", () => {
  savePrayer("ä".repeat(prayerLimits.text), { language: "fil" });
  const [[key, { value }]] = [...syncedDocuments()];
  assert.ok(isSynced(key));
  assert.match(key, /^tageswort\.[a-z0-9._-]{1,100}$/);
  assert.ok(new TextEncoder().encode(JSON.stringify(value)).length * prayerLimits.items < 1048576 / 4);
});

test("broken documents are left out", () => {
  const broken = [null, "text", {}, { text: 1 }, { text: " " }, { removed: true }];
  broken.forEach((value, index) => localStorage.setItem(`${prayerPrefix}a${index}`, JSON.stringify(value)));
  localStorage.setItem(`${prayerPrefix}b`, JSON.stringify({ text: "x".repeat(9999), language: "<b>", added: 5 }));
  assert.deepEqual(savedPrayers("en"), [{ key: `${prayerPrefix}b`, text: "x".repeat(prayerLimits.text), language: "", added: "" }]);
});
