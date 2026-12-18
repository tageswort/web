import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

// A browser storage that can refuse to save, for everything or for one key.
class FakeStorage {
  refuse(check) { Object.defineProperty(this, "check", { value: check, enumerable: false, configurable: true }); }
  getItem(key) { return Object.hasOwn(this, key) ? this[key] : null; }
  setItem(key, value) {
    if (this.check?.(key)) throw new Error("QuotaExceededError");
    this[key] = String(value);
  }
  removeItem(key) { delete this[key]; }
}
globalThis.localStorage = new FakeStorage();
const { onUnsavedChange, planPrefix, readLocal, removeLocal, saveAgain, settingsKey, syncedDocuments, unsavedKeys, writeLocal } = await import("../public/assets/storage.js");
const key = `${planPrefix}nz.2026-12-20`;

beforeEach(() => {
  localStorage.refuse(() => false);
  for (const name of [...unsavedKeys(), ...Object.keys(localStorage)]) removeLocal(name);
});

test("an edit that can't be saved waits, is still read here, and is saved later", () => {
  writeLocal(key, { service: "8:00" });
  const seen = [];
  onUnsavedChange((keys) => seen.push(keys.length));
  localStorage.refuse(() => true);
  assert.equal(writeLocal(key, { service: "10:30" }), false);
  assert.deepEqual(readLocal(key), { service: "10:30" });
  assert.deepEqual(syncedDocuments().get(key).value, { service: "8:00" }, "sync only sees what is stored");
  assert.equal(saveAgain(), false);
  localStorage.refuse(() => false);
  assert.equal(saveAgain(), true);
  assert.deepEqual(syncedDocuments().get(key).value, { service: "10:30" });
  assert.equal(seen[0], 1);
  assert.equal(seen.at(-1), 0);
});

test("a document and the time of its edit are saved together or not at all", () => {
  writeLocal(key, { service: "8:00" });
  const before = syncedDocuments().get(key);
  localStorage.refuse((name) => name === "tageswort.modified");
  assert.equal(writeLocal(key, { service: "10:30" }), false);
  assert.deepEqual(syncedDocuments().get(key), before);
  const other = `${planPrefix}nz.2026-12-27`;
  writeLocal(other, { service: "new" });
  assert.equal(syncedDocuments().has(other), false);
});

test("generated drafts, settings, and documents from sync don't wait as edits", () => {
  localStorage.refuse(() => true);
  assert.equal(writeLocal(key, {}, { modified: null }), false);
  assert.equal(writeLocal(settingsKey, {}), false);
  assert.equal(writeLocal(key, {}, { modified: "2026-12-18T00:00:00Z", source: "sync" }), false);
  assert.deepEqual(unsavedKeys(), []);
});
