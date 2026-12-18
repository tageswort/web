import assert from "node:assert/strict";
import { test } from "node:test";
import { newsIntentions } from "../public/assets/intentions.js";

const where = { calendar: "nz", language: "id", date: "2026-12-20" };
const entry = { text: "Bagi saudara-saudari kita di Gisborne, semoga mereka pulih dari kerusakan badai.", source: { outlet: "RNZ", title: "Storm damage", url: "https://www.rnz.co.nz/x" } };

test("news intentions are shown only for their calendar, language, and date", () => {
  const data = { format: "tageswort.intentions/1", ...where, world: [entry], needs: [entry] };
  assert.deepEqual(newsIntentions(data, where), { world: [entry], needs: [entry] });
  for (const other of [{ calendar: "de" }, { language: "en" }, { date: "2026-12-27" }]) {
    assert.deepEqual(newsIntentions(data, { ...where, ...other }), { world: [], needs: [] });
  }
  assert.deepEqual(newsIntentions(null, where), { world: [], needs: [] });
});

test("malformed or unsafe entries are left out", () => {
  const bad = [
    { ...entry, text: 42 },
    { ...entry, text: "Too short" },
    { ...entry, source: { ...entry.source, url: "javascript:alert(1)" } },
    { ...entry, source: { ...entry.source, url: "http://example.org" } },
    { text: entry.text },
  ];
  const data = { format: "tageswort.intentions/1", ...where, world: [...bad, entry], needs: "not a list" };
  assert.deepEqual(newsIntentions(data, where), { world: [entry], needs: [] });
});
