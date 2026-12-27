import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { citationSpans, selectVerses } from "../public/assets/bible-text.js";
import { lectionaryReference } from "../public/assets/numbering.js";

const read = (path) => JSON.parse(readFileSync(new URL(`../public/${path}`, import.meta.url)));
const numbering = read("data/numbering-web-catholic.json");
const web = "World English Bible (Catholic)";
const counted = (reference) => lectionaryReference(reference, web, numbering);

test("a daily verse gets the lectionary's number where it differs", () => {
  assert.equal(counted("Psalm 46:10"), "Psalm 46:11");
  assert.equal(counted("Psalm 34:18"), "Psalm 34:19");
  assert.equal(counted("Isaiah 9:2"), "Isaiah 9:1");
  assert.equal(counted("Psalm 51:10-12"), "Psalm 51:12-14");
  assert.equal(counted("Genesis 31:54-55"), "Genesis 31:54-32:1");
  for (const same of ["John 3:16", "Psalm 23:4", "Isaiah 40:30-31", "Romans 15:13", "not a reference"]) assert.equal(counted(same), null, same);
  assert.equal(lectionaryReference("Psalm 46:10", "Another Bible", numbering), null);
  assert.equal(lectionaryReference("Psalm 46:10", web, null), null);
});

test("a range gets one number only when its verses stay together", () => {
  assert.equal(counted("2 Corinthians 13:12-14"), "2 Corinthians 13:12-13");
  assert.equal(counted("2 Corinthians 13:14"), "2 Corinthians 13:13");
  const moved = { format: "tageswort.numbering/1", translation: web, books: { Daniel: [[3, 70, 71, 3, 90], [3, 72, 72, 3, 40], [3, 73, 73, 3, 40]] } };
  const there = (reference) => lectionaryReference(reference, web, moved);
  assert.equal(there("Daniel 3:70-71"), "Daniel 3:90-91");
  assert.equal(there("Daniel 3:71-72"), null, "the verses stand apart");
  assert.equal(there("Daniel 3:72-73"), "Daniel 3:40", "both are one verse");
});

const psalm = "bible/web-catholic/PSA/46.json";
test("the two numbers lead to the same words", { skip: !existsSync(new URL(`../public/${psalm}`, import.meta.url)) && "public/bible isn't built" }, () => {
  const codes = Object.fromEntries(read("data/bible-index.json").books.map((book) => [book.name, book.id]));
  const words = (reference) => {
    const spans = citationSpans(reference, codes);
    return selectVerses(spans, new Map(spans.map(({ book, chapter }) => [`${book} ${chapter}`, read(`bible/web-catholic/${book}/${chapter}.json`)]))).map((verse) => verse.text).join(" ");
  };
  assert.match(words(counted("Psalm 46:10")), /^“Be still, and know that I am God/);
  assert.match(words(counted("Isaiah 9:2")), /^The people who walked in darkness/);
  assert.match(words("John 3:16"), /^For God so loved the world/);
});
