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
  const [opened] = savedPrayers("id");
  assert.equal(savePrayer("For our choir and organist.", { language: "en", opened, now: 5000 }), "saved");
  const [, changed] = savedPrayers("en");
  assert.deepEqual(changed, { key: opened.key, text: "For our choir and organist.", language: "id", added: new Date(1000).toISOString() });
  assert.equal(savePrayer(changed.text, { language: "en", opened: changed }), "saved", "unchanged is fine, too");
});

test("a prayer changed or removed elsewhere while it is open here isn't replaced", () => {
  savePrayer("For our choir.", { language: "id", now: 1000 });
  const [opened] = savedPrayers("id");
  savePrayer("For our choir and its conductor.", { language: "id", opened });
  assert.equal(savePrayer("For our choir and organist.", { language: "en", opened, now: 2000 }), "separate");
  assert.deepEqual(savedPrayers("id").map(({ text, language }) => [text, language]),
    [["For our choir and organist.", "id"], ["For our choir and its conductor.", "id"]]);

  const [removed] = savedPrayers("id");
  removePrayer(removed);
  assert.equal(savePrayer("For our choir at Easter.", { language: "en", opened: removed, now: 3000 }), "separate");
  assert.deepEqual(syncedDocuments().get(removed.key).value.text, undefined, "the removed one stays removed");
});

test("a key that belongs to another prayer by now is left alone", () => {
  const key = `${prayerPrefix}a`;
  const opened = { key, text: "Old", language: "en", added: "2026-01-01T00:00:00.000Z" };
  localStorage.setItem(key, JSON.stringify({ ...opened, key: undefined, text: "Another prayer", added: "2026-12-20T00:00:00.000Z" }));
  assert.equal(savePrayer("Old, changed", { language: "en", opened }), "separate");
  removePrayer(opened);
  assert.deepEqual(texts().sort(), ["Another prayer", "Old, changed"]);
});

test("a removed prayer leaves only a mark, which syncs and gives way late", () => {
  for (let index = 0; index < prayerLimits.items; index++) assert.equal(savePrayer(`Prayer ${index}`, { language: "en", now: 1000 + index }), "saved");
  assert.equal(savePrayer("One more", { language: "en" }), "full");
  const first = savedPrayers("en").at(-1);
  removePrayer(first, 5000);
  assert.equal(texts().length, prayerLimits.items - 1);
  assert.deepEqual(syncedDocuments().get(first.key).value, { removed: new Date(5000).toISOString() });
  assert.equal(savePrayer("One more", { language: "en", now: 6000 }), "saved");
  assert.ok(syncedDocuments().get(first.key).value.removed, "its key isn't used again at once");

  // After a hundred removals the oldest mark gives way, so the documents never fill the account.
  for (let index = 0; index < 150; index++) {
    removePrayer(savedPrayers("en").at(-1), 10000 + index);
    assert.equal(savePrayer(`Next ${index}`, { language: "en", now: 20000 + index }), "saved");
  }
  assert.equal(syncedDocuments().size, prayerLimits.items * 2);
  assert.equal(texts().length, prayerLimits.items);
  assert.ok(syncedDocuments().get(first.key).value.text, "the oldest mark");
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
