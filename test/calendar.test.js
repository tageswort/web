import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import de from "../public/assets/locales/de.js";
import es from "../public/assets/locales/es.js";
import fr from "../public/assets/locales/fr.js";
import id from "../public/assets/locales/id.js";
import it from "../public/assets/locales/it.js";
import nl from "../public/assets/locales/nl.js";
import pt from "../public/assets/locales/pt.js";
import english from "../public/assets/locales/en.js";
import { formatCitation, readingLabel, vulgatePsalm } from "../public/assets/citations.js";
import { chooseLanguage } from "../public/assets/i18n.js";
import { profiles, suggestProfile } from "../public/assets/profiles.js";

test("citations follow the conventions of each language", () => {
  const cases = [
    [english, "Isaiah 63:16b-17, 19b; 64:2b-7", "Isaiah 63:16b-17, 19b; 64:2b-7"],
    [de, "Isaiah 63:16b-17, 19b; 64:2b-7", "Jesaja 63,16b-17.19b; 64,2b-7"],
    [de, "Isaiah 8:23-9:3", "Jesaja 8,23 – 9,3"],
    [de, "Cf. John 1:7; Luke 1:17", "Cf. Johannes 1,7; Lukas 1,17"],
    [de, "Psalm 72:1-2, 7-8", "Psalm 72 (71),1-2.7-8"],
    [de, "Psalm 16:1-2a and 5, 7-8", "Psalm 16 (15),1-2a.5.7-8"],
    [de, "Jude 17, 20b-25", "Judas 17.20b-25"],
    [de, "Matthew 6:1–6, 16–18", "Matthäus 6,1–6.16–18"],
    [fr, "Psalm 72:1-2, 7-8", "Psaume 71 (72), 1-2.7-8"],
    [fr, "Psalm 2", "Psaume 2"],
    [it, "1 Corinthians 5:6b-8", "1 Corinzi 5,6b-8"],
    [it, "Psalm 72:1-2, 7-8", "Salmo 71 (72),1-2.7-8"],
    [nl, "Psalm 85:8", "Psalm 85 (84), 8"],
    [es, "Song of Songs 2:8-14", "Cantar de los Cantares 2, 8-14"],
    [es, "Psalm 42:2, 3; Psalm 43:3, 4", "Salmo 42 (41), 2.3; Salmo 43 (42), 3.4"],
    [pt, "Psalm 42:3, 5; 43:3, 4", "Salmo 41 (42),3.5; 42 (43),3.4"],
    [id, "Psalm 72:1-2, 7-8, 10-11", "Mazmur 72:1-2.7-8.10-11"],
    [id, "Isaiah 8:23-9:3", "Yesaya 8:23 – 9:3"],
  ];
  for (const [locale, citation, expected] of cases) assert.equal(formatCitation(citation, locale), expected);
});

test("psalms convert to the Vulgate numbering", () => {
  const pairs = [[8, 8], [9, 9], [10, 9], [11, 10], [113, 112], [114, 113], [115, 113], [117, 116], [146, 145], [148, 148], [150, 150]];
  for (const [hebrew, vulgate] of pairs) assert.equal(vulgatePsalm(hebrew), vulgate, `Psalm ${hebrew}`);
  assert.deepEqual([vulgatePsalm(116, 1), vulgatePsalm(116, 10), vulgatePsalm(147, 1), vulgatePsalm(147, 12)], [114, 115, 146, 147]);
});

test("the Easter Vigil psalms are numbered", () => {
  assert.equal(readingLabel("responsorial_psalm_3", de), "Antwortpsalm 3");
  assert.equal(readingLabel("responsorial_psalm_epistle", de), "Psalm nach der Epistel");
});

test("the language follows the link, the setting, and then the browser", () => {
  assert.equal(chooseLanguage("fr", "de", ["es-MX"]), "fr");
  assert.equal(chooseLanguage(null, "de", ["es-MX"]), "de");
  assert.equal(chooseLanguage(null, "system", ["pl-PL", "es-MX", "en"]), "es");
  assert.equal(chooseLanguage("xx", undefined, ["pl-PL"]), "en");
});

test("the suggested calendar follows the reader's location", () => {
  assert.equal(suggestProfile("Australia/Sydney", ["en-US"]), "au");
  assert.equal(suggestProfile("Europe/London", ["en-GB"]), "gb-england-wales");
  assert.equal(suggestProfile("America/New_York", ["en-US"]), "us");
  assert.equal(suggestProfile("Asia/Tokyo", ["pt-BR", "en-US"]), "br");
  // Switzerland has a calendar for each language region.
  assert.equal(suggestProfile("Europe/Zurich", ["de-CH", "de"]), "ch");
  assert.equal(suggestProfile("Europe/Zurich", ["fr-CH", "de"]), "ch-fr");
  assert.equal(suggestProfile("Europe/Zurich", ["it", "de"]), "ch-it");
  assert.equal(suggestProfile("Europe/Zurich", ["en-GB"]), "ch");
  assert.equal(suggestProfile("Asia/Tokyo", ["fr-CH"]), "ch-fr");
  // A language code isn't a country: ca is Catalan, ch is Chamorro.
  assert.equal(suggestProfile("Asia/Tokyo", ["ca", "es-ES"]), "es");
  assert.equal(suggestProfile("Pacific/Guam", ["ch", "en-US"]), "us");
  assert.equal(suggestProfile("Asia/Tokyo", ["ja-JP"]), "nz");
  assert.equal(suggestProfile("Asia/Jakarta", ["en-US"]), "id");
  // Indonesians abroad follow the calendar where they go to Mass.
  assert.equal(suggestProfile("Pacific/Auckland", ["id-ID"]), "nz");
  assert.equal(suggestProfile("Europe/Berlin", ["id-ID"]), "de");
});

test("variants of a calendar share the news of a calendar that has its own", () => {
  for (const [id, { country, news }] of Object.entries(profiles)) {
    if (news) assert.ok(profiles[news].country === country && !profiles[news].news, id);
  }
});

test("calendar time zones are valid and belong to one country", () => {
  const zones = Object.values(profiles).flatMap((profile) => profile.zones ?? []);
  assert.equal(new Set(zones).size, zones.length);
  for (const timeZone of zones) assert.doesNotThrow(() => new Intl.DateTimeFormat("en", { timeZone }), timeZone);
});

const exports = new URL("../public/api/calendar/", import.meta.url);
const years = existsSync(exports) ? readdirSync(exports).filter((name) => /^\d{4}$/.test(name)).map(Number).sort() : [];

test("the reader offers exactly the exported years", { skip: !years.length && "export the calendar first" }, () => {
  const source = readFileSync(new URL("../public/assets/calendar.js", import.meta.url), "utf8");
  const [first, last] = ["firstYear", "lastYear"].map((name) => Number(source.match(new RegExp(`const ${name} = (\\d{4});`))[1]));
  assert.deepEqual(years, Array.from({ length: last - first + 1 }, (_, index) => first + index));
});

for (const year of years) {
  const calendars = new URL(`${year}/`, exports);
  const skip = !existsSync(calendars) && "export the calendar first";
  test(`every exported ${year} calendar can be shown in every language`, { skip }, () => {
    const exported = readdirSync(calendars).filter((name) => name.endsWith(".json")).map((name) => name.replace(".json", ""));
    assert.deepEqual(exported.sort(), Object.keys(profiles).sort());
    for (const id of exported) {
      const { country, days, citation_revision: revision, review_url: review } = JSON.parse(readFileSync(new URL(`${id}.json`, calendars)));
      assert.equal(country, profiles[id].country);
      assert.match(revision, /^[0-9a-f]{40}$/, `${id} names the revision of its citations`);
      assert.match(review, /^https:/, id);
      for (const { events } of days) for (const { readings, suggested_readings: suggested } of events) {
        checkReadings(readings ?? {});
        checkReadings(suggested ?? {});
      }
    }
  });
}

function checkReadings(readings) {
  for (const [label, value] of Object.entries(readings)) {
    assert.notEqual(readingLabel(label, english), label.replaceAll("_", " "), `no label for ${label}`);
    if (typeof value === "object") checkReadings(value);
    else for (const citation of value.split("|").map((part) => part.trim())) {
      for (const locale of [de, es, fr, id, it, nl, pt]) {
        const text = formatCitation(citation, locale);
        if (locale.citation.separator !== ":") assert.doesNotMatch(text, /:/, `${locale.code}: ${citation}`);
        assert.ok(Object.values(locale.books).some((book) => text.replace("Cf. ", "").startsWith(book)), `${locale.code}: ${citation}`);
      }
    }
  }
}

test("calendar files carry the release number, so corrected dates aren't kept back by a cache", () => {
  const source = readFileSync(new URL("../public/assets/calendar.js", import.meta.url), "utf8");
  const version = source.match(/i18n\.js\?v=(\d+)/)[1];
  const addresses = source.match(/`\/api\/calendar\/[^`]+`/g);
  assert.equal(addresses.length, 2);
  for (const address of addresses) assert.ok(address.endsWith(`.json?v=${version}\``), address);
});
