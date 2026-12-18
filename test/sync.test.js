import assert from "node:assert/strict";
import { test } from "node:test";
import { accountConfig } from "../public/assets/account.js";
import { syncedDocuments, writeLocal } from "../public/assets/storage.js?v=10";
import { reconcile, sameValue } from "../public/assets/sync.js";

const key = "tageswort.rosary";
const early = "2027-01-01T08:00:00.000Z";
const late = "2027-01-01T09:00:00.000Z";
const local = (value, modified) => new Map([[key, { value, modified }]]);
const remote = (value, modified_at) => [{ key, value, modified_at }];

test("the last edit wins in both directions", () => {
  assert.deepEqual(reconcile(local(1, early), remote(2, late)).apply, remote(2, late));
  assert.deepEqual(reconcile(local(1, late), remote(2, early)).push, remote(1, late));
});

test("server times with another precision and offset compare correctly", () => {
  const { apply, push } = reconcile(local(1, late), remote(2, "2027-01-01T09:30:00.123456+01:00"));
  assert.deepEqual([apply.length, push.length], [0, 1]);
});

test("a new device takes the saved documents and adds its own", () => {
  assert.deepEqual(reconcile(new Map(), remote(2, early)).apply, remote(2, early));
  assert.deepEqual(reconcile(local(1, early), []).push, remote(1, early));
});

test("generated content never replaces an edit", () => {
  const { apply, push } = reconcile(local("draft", undefined), remote("edited", early));
  assert.deepEqual([apply.length, push.length], [1, 0]);
  const [uploaded] = reconcile(local("draft", undefined), []).push;
  assert.ok(Date.parse(uploaded.modified_at) < Date.parse(early));
});

test("equal documents only settle their time", () => {
  const plan = reconcile(local({ group: "joyful", progress: { joyful: 3 } }, late), remote({ progress: { joyful: 3 }, group: "joyful" }, early));
  assert.deepEqual([plan.apply.length, plan.push.length, plan.settle.length], [0, 0, 1]);
});

test("an edit on a slow clock is newer than the copy it changed", () => {
  const storage = Object.create({
    getItem(name) { return this[name] ?? null; },
    setItem(name, value) { this[name] = value; },
  });
  Object.defineProperty(globalThis, "localStorage", { value: storage, configurable: true });
  const ahead = new Date(Date.now() + 3600e3).toISOString();
  writeLocal(key, 1, { modified: ahead, source: "sync" });
  writeLocal(key, 2);
  assert.equal(reconcile(syncedDocuments(), remote(1, ahead)).push[0].value, 2);

  const before = syncedDocuments().get(key).modified;
  writeLocal(key, 2);
  assert.equal(syncedDocuments().get(key).modified, before, "saving the same value is not an edit");
});

test("values compare by content", () => {
  assert.ok(sameValue({ a: [1, { b: 2 }], c: undefined }, { a: [1, { b: 2 }] }));
  assert.ok(!sameValue([1, 2], [2, 1]));
  assert.ok(!sameValue([], {}));
  assert.ok(!sameValue(null, {}));
});

test("accounts need a publishable key and a secure address", (context) => {
  const warning = context.mock.method(console, "error", () => {});
  const config = { url: "https://example.supabase.co/", key: "sb_publishable_x", providers: ["google", "unknown"] };
  assert.deepEqual(accountConfig(config), { url: "https://example.supabase.co", host: "example.supabase.co", key: "sb_publishable_x", providers: ["google"] });
  assert.equal(accountConfig(null), null);
  assert.equal(accountConfig({ url: "", key: "", providers: [] }), null);
  assert.equal(accountConfig({ ...config, url: "http://example.com" }), null);
  assert.equal(accountConfig({ ...config, key: "sb_secret_x" }), null);
  const serviceRole = `e30.${btoa(JSON.stringify({ role: "service_role" }))}.x`;
  assert.equal(accountConfig({ ...config, key: serviceRole }), null);
  assert.equal(warning.mock.callCount(), 2);
});
