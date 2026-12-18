import assert from "node:assert/strict";
import { test } from "node:test";
import { furtherLimits, newIntention, validFurther, validOmitted } from "../public/assets/further-intentions.js";

const parts = ["church", "world", "needs", "community"];

test("a plan can leave out usual intentions, and only those", () => {
  assert.deepEqual(validOmitted(["community", "church", "other", "church"], parts), ["church", "community"]);
  for (const broken of [undefined, null, {}, "church"]) assert.deepEqual(validOmitted(broken, parts), []);
});

test("a team's own intentions keep their text and nothing that doesn't belong there", () => {
  const item = { id: "a1", text: "For those who have died" };
  assert.deepEqual(validFurther([{ ...item, extra: 1, source: { url: "javascript:alert(1)" } }]), [item]);
  assert.deepEqual(validFurther([{ id: "<b>", text: "x" }, { id: "a1" }, null, item, item]), [item]);
  assert.equal(validFurther(Array.from({ length: 20 }, (_, id) => ({ ...item, id: `a${id}` }))).length, furtherLimits.items);
  assert.equal(validFurther([{ ...item, text: "x".repeat(9999) }])[0].text.length, furtherLimits.text);
  for (const broken of [undefined, null, {}, "text"]) assert.deepEqual(validFurther(broken), []);
  const fresh = newIntention();
  assert.deepEqual(validFurther([fresh]), [fresh]);
});
