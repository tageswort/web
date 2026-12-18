import assert from "node:assert/strict";
import { test } from "node:test";
import { additionLimits, newAddition, validAdditions, writtenAdditions } from "../public/assets/additions.js";

test("additions keep their text and place, and nothing that doesn't belong there", () => {
  const item = { id: "a1", place: "before", title: { text: "Stations of the Cross" }, notes: { text: "14 stations" } };
  assert.deepEqual(validAdditions([{ ...item, extra: 1 }]), [item]);
  assert.deepEqual(validAdditions([{ ...item, place: "elsewhere" }, { ...item, id: "<b>" }, null, "x", item, item]), [item]);
  assert.deepEqual(validAdditions([{ id: "a2", place: "after" }]), [{ id: "a2", place: "after", title: { text: "" }, notes: { text: "" } }]);
  for (const broken of [undefined, null, {}, "text"]) assert.deepEqual(validAdditions(broken), []);
  assert.equal(validAdditions(Array.from({ length: 50 }, (_, id) => ({ ...item, id: `a${id}` }))).length, additionLimits.items);
  assert.equal(validAdditions([{ ...item, notes: { text: "x".repeat(9999) } }])[0].notes.text.length, additionLimits.notes);
});

test("a new addition is valid, and an empty one isn't shared", () => {
  const item = newAddition();
  assert.deepEqual(validAdditions([item]), [item]);
  assert.deepEqual(writtenAdditions([item, { ...item, title: { text: " Dance " } }]), [{ place: "after", title: "Dance", text: "" }]);
});

test("ten full additions fit into a synced document", () => {
  const full = Array.from({ length: additionLimits.items }, (_, id) => ({ id: `a${id}`, place: "introductory", title: { text: "ñ".repeat(additionLimits.title) }, notes: { text: "한".repeat(additionLimits.notes) } }));
  assert.ok(Buffer.byteLength(JSON.stringify(validAdditions(full))) < 52000, "the account keeps 64 KB for each plan");
});
