import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

class FakeStorage {
  getItem(key) { return Object.hasOwn(this, key) ? this[key] : null; }
  setItem(key, value) { this[key] = String(value); }
  removeItem(key) { delete this[key]; }
}
globalThis.localStorage = new FakeStorage();
const { prayerLimits, removePrayer, savedPrayers, savePrayer } = await import("../public/assets/my-prayers.js");
const { isSynced, prayerPrefix, syncedDocuments, writeLocal } = await import("../public/assets/storage.js");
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

test("a changed prayer keeps its place and language, and the old text goes", () => {
  savePrayer("For our choir.", { language: "id", now: 1000 });
  savePrayer("For those who travel.", { language: "en", now: 2000 });
  const [opened] = savedPrayers("id");
  assert.equal(savePrayer("For our choir and organist.", { language: "en", opened, now: 5000 }), "saved");
  const [, changed] = savedPrayers("en");
  assert.deepEqual({ ...changed, key: "" }, { key: "", text: "For our choir and organist.", language: "id", added: new Date(1000).toISOString() });
  assert.deepEqual(syncedDocuments().get(opened.key).value, { removed: new Date(5000).toISOString() });
  assert.equal(savePrayer(`${changed.text} `, { language: "en", opened: changed }), "saved", "unchanged is fine, too");
  assert.equal(texts().length, 2);
});

test("a prayer changed or removed elsewhere while it is open here isn't replaced", () => {
  savePrayer("For our choir.", { language: "id", now: 1000 });
  const [opened] = savedPrayers("id");
  savePrayer("For our choir and its conductor.", { language: "id", opened });
  assert.equal(savePrayer("For our choir and organist.", { language: "en", opened, now: 2000 }), "separate");
  assert.deepEqual(savedPrayers("id").map(({ text, language }) => [text, language]),
    [["For our choir and organist.", "id"], ["For our choir and its conductor.", "id"]]);
});

// Each device works on a copy of its own, and neither knows what the other one does.
test("two devices that change the same prayer before they sync keep both texts", async () => {
  const { reconcile } = await import("../public/assets/sync.js");
  const account = new Map();
  const devices = [{}, {}];
  const on = (device, action) => {
    for (const key of Object.keys(localStorage)) localStorage.removeItem(key);
    Object.assign(localStorage, devices[device]);
    const result = action();
    devices[device] = { ...localStorage };
    return result;
  };
  const sync = () => {
    const { apply, push } = reconcile(syncedDocuments(), [...account.values()]);
    for (const { key, value, modified_at: modified } of apply) writeLocal(key, value, { modified, source: "sync" });
    for (const row of push) account.set(row.key, row);
  };
  const change = (text, now) => savePrayer(text, { language: "en", now, opened: savedPrayers("en").find((prayer) => prayer.text.startsWith("For our choir")) });

  on(0, () => { savePrayer("For our choir.", { language: "en", now: 1000 }); sync(); });
  on(1, sync);
  assert.equal(on(0, () => change("For our choir and organist.", 2000)), "saved");
  assert.equal(on(1, () => change("For our choir and its conductor.", 3000)), "saved");
  on(1, sync); on(0, sync); on(1, sync);
  const both = ["For our choir and its conductor.", "For our choir and organist."];
  assert.deepEqual([on(0, texts).sort(), on(1, texts).sort()], [both, both]);

  // One device changes a prayer, the other removes it: the change stays. The same change on both appears once.
  on(0, () => { removePrayer("For our choir and organist."); change("For our singers.", 5000); });
  on(1, () => { savePrayer("For our organist.", { language: "en", opened: { text: "For our choir and organist." }, now: 6000 }); change("For our singers.", 7000); });
  on(0, sync); on(1, sync); on(0, sync);
  const after = ["For our organist.", "For our singers."];
  assert.deepEqual([on(0, texts).sort(), on(1, texts).sort()], [after, after]);
  on(0, () => { removePrayer("For our singers."); sync(); });
  on(1, sync);
  assert.deepEqual([on(0, texts), on(1, texts)], [["For our organist."], ["For our organist."]]);
});

test("a removed prayer leaves only a mark, which syncs and gives way late", () => {
  for (let index = 0; index < prayerLimits.items; index++) assert.equal(savePrayer(`Prayer ${index}`, { language: "en", now: 1000 + index }), "saved");
  assert.equal(savePrayer("One more", { language: "en" }), "full");
  const first = savedPrayers("en").at(-1);
  removePrayer(first.text, 5000);
  assert.equal(texts().length, prayerLimits.items - 1);
  assert.deepEqual(syncedDocuments().get(first.key).value, { removed: new Date(5000).toISOString() });
  assert.equal(savePrayer("One more", { language: "en", now: 6000 }), "saved");
  assert.ok(syncedDocuments().get(first.key).value.removed, "its key isn't used again at once");

  // After a hundred removals the oldest mark gives way, so the documents never fill the account.
  for (let index = 0; index < 150; index++) {
    removePrayer(savedPrayers("en").at(-1).text, 10000 + index);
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
