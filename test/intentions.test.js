import assert from "node:assert/strict";
import { test } from "node:test";
import { draftDate, newsIntentions } from "../public/assets/intentions.js";

const where = { calendar: "nz", language: "id", date: "2026-12-20" };
const entry = { text: "Bagi saudara-saudari kita di Gisborne, semoga mereka pulih dari kerusakan badai.", source: { outlet: "RNZ", title: "Storm damage", url: "https://www.rnz.co.nz/x" } };

const checked = { world: { checked: true }, needs: { checked: true } };

test("news intentions are shown only for their calendar, language, and date", () => {
  const data = { format: "tageswort.intentions/1", ...where, world: [entry], needs: [entry], sections: checked };
  assert.deepEqual(newsIntentions(data, where), { world: [entry], needs: [entry] });
  for (const other of [{ calendar: "de" }, { language: "en" }, { date: "2026-12-27" }]) {
    assert.deepEqual(newsIntentions(data, { ...where, ...other }), { world: [], needs: [] });
  }
  assert.deepEqual(newsIntentions(null, where), { world: [], needs: [] });
});

test("a section that wasn't checked is never shown", () => {
  const data = { format: "tageswort.intentions/1", ...where, world: [entry], needs: [entry] };
  for (const sections of [undefined, {}, { world: { outcome: "new" } }, { world: { checked: "yes" } }]) {
    assert.deepEqual(newsIntentions({ ...data, sections }, where), { world: [], needs: [] });
  }
  assert.deepEqual(newsIntentions({ ...data, sections: { needs: { checked: true } } }, where), { world: [], needs: [entry] });
});

test("malformed or unsafe entries are left out", () => {
  const bad = [
    { ...entry, text: 42 },
    { ...entry, text: "Too short" },
    { ...entry, source: { ...entry.source, url: "javascript:alert(1)" } },
    { ...entry, source: { ...entry.source, url: "http://example.org" } },
    { text: entry.text },
  ];
  const data = { format: "tageswort.intentions/1", ...where, world: [...bad, entry], needs: "not a list", sections: checked };
  assert.deepEqual(newsIntentions(data, where), { world: [entry], needs: [] });
});

test("each section carries the time it was drafted, and a broken one is left out", () => {
  const data = { format: "tageswort.intentions/1", ...where, generated: "2026-12-18T13:30:00Z", world: [entry], needs: [entry],
    sections: { world: { outcome: "new", generated: "2026-12-18T13:30:00Z", checked: true }, needs: { outcome: "kept", generated: "2026-12-16T13:30:00Z", checked: true } } };
  const { world, needs } = newsIntentions(data, where);
  assert.equal(world[0].source.generated, "2026-12-18T13:30:00Z");
  assert.equal(needs[0].source.generated, "2026-12-16T13:30:00Z", "an earlier draft that stayed keeps its date");
  assert.equal(newsIntentions({ ...data, sections: checked, generated: "soon" }, where).world[0].source.generated, undefined);
  assert.match(draftDate("2026-12-16T13:30:00Z"), /^2026-12-1[67]$/);
  assert.equal(draftDate(undefined), undefined);
});
