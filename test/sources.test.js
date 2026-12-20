import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { bibleEditions } from "../public/assets/bible-text.js";
import { profiles } from "../public/assets/profiles.js";

const page = readFileSync(new URL("../public/sources/index.html", import.meta.url), "utf8");
const links = new Set([...page.matchAll(/href="(https:[^"]+)"/g)].map(([, url]) => url.replaceAll("&amp;", "&")));

// People check here where the content comes from, so a changed source has to change the page, too.
test("the sources page names the calendar and the readings of every country", () => {
  for (const [id, { online, publisher }] of Object.entries(profiles)) {
    const { review_url } = JSON.parse(readFileSync(new URL(`../public/api/calendar/2027/${id}.json`, import.meta.url)));
    assert.ok(links.has(online), `${id}: ${online}`);
    assert.ok(page.includes(publisher.replaceAll("&", "&amp;")), `${id}: ${publisher}`);
    assert.ok(links.has(review_url), `${id}: ${review_url}`);
  }
  const countries = new Set(Object.values(profiles).map(({ country }) => country));
  assert.equal(page.match(/<details>/g).length, countries.size);
});

test("the sources page names every Bible", () => {
  for (const name of ["World English Bible (Catholic)", "Douay-Rheims", "Vulgate"]) assert.ok(page.includes(name), name);
  assert.equal(Object.keys(bibleEditions).length, 3, "a new Bible belongs on the sources page");
});
