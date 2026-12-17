import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";

const assets = new URL("../public/assets/", import.meta.url);
const html = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
const codes = readdirSync(new URL("locales/", assets)).map((name) => name.replace(".js", ""));
const locales = await Promise.all(codes.map(async (code) => (await import(new URL(`locales/${code}.js`, assets))).default));
const english = locales.find(({ code }) => code === "en");
const translations = locales.filter((locale) => locale !== english);
const { languages } = await import(new URL("i18n.js", assets));
const { liturgySuggestions } = await import(new URL("liturgy-suggestions.js", assets));

/** Describes the keys and list lengths of a value, leaving out its text. */
function shape(value) {
  if (Array.isArray(value)) return value.map(shape);
  if (value && typeof value === "object") return Object.fromEntries(Object.keys(value).sort().map((key) => [key, shape(value[key])]));
  return typeof value;
}

test("the language menu offers every locale", () => {
  assert.deepEqual(Object.keys(languages).sort(), codes.toSorted());
  locales.forEach((locale, index) => assert.equal(locale.code, codes[index]));
});

for (const locale of translations) {
  test(`${locale.code} translates everything`, () => {
    for (const part of ["ui", "readings", "mysteries", "prayers", "novena"]) {
      assert.deepEqual(shape(locale[part]), shape(english[part]), part);
    }
    // Hymns follow the local repertoire, so their lists can differ in length or be empty.
    const hymns = ["entrance", "celebrations", "gifts", "communion", "easterCommunion", "closing"];
    const withoutHymns = (plan) => Object.fromEntries(Object.entries(plan).filter(([key]) => !hymns.includes(key)));
    assert.deepEqual(shape(withoutHymns(locale.plan)), shape(withoutHymns(english.plan)), "plan");
    assert.deepEqual(Object.keys(locale.plan.entrance).sort(), Object.keys(english.plan.entrance).sort());
    const lists = [...Object.values(locale.plan.entrance), ...Object.values(locale.plan.celebrations),
      locale.plan.gifts, locale.plan.communion, locale.plan.easterCommunion, locale.plan.closing];
    for (const hymn of lists.flatMap((list) => Array.isArray(list[0]) ? list : [list]).filter((item) => item.length)) {
      assert.ok(hymn.length === 2 && hymn.every((text) => typeof text === "string" && text.trim()), String(hymn));
    }
  });

  test(`${locale.code} keeps the placeholders`, () => {
    for (const [key, text] of Object.entries(english.ui)) {
      const placeholders = (value) => (value.match(/\{\w+\}/g) ?? []).sort();
      assert.deepEqual(placeholders(locale.ui[key]), placeholders(text), key);
    }
  });

  test(`${locale.code} names the same Bible books`, () => {
    assert.deepEqual(Object.keys(locale.books).sort(), Object.keys(translations[0].books).sort());
    assert.equal(new Set(Object.values(locale.books)).size, 73);
  });
}

test("each season has suggestions in every language", () => {
  for (const locale of locales) {
    for (const season of Object.keys(english.plan.church)) {
      const event = { key: "Epiphany", readings: { gospel: "Matthew 2:1-12" } };
      const { reflection, music, intentions } = liturgySuggestions(season, event, locale.plan);
      for (const options of Object.values(music)) assert.ok(Array.isArray(options));
      for (const options of [reflection, ...Object.values(intentions)]) {
        assert.ok(options.length, `${locale.code} ${season}`);
        for (const [text, reason] of options) assert.ok(text?.trim() && reason?.trim(), `${locale.code} ${season}`);
      }
    }
  }
});

test("the page text matches the English locale", () => {
  const texts = [...html.matchAll(/data-i18n="([^"]+)"[^>]*>([^<]+)</g)];
  assert.ok(texts.length > 40);
  for (const [, key, text] of texts) assert.equal(text.trim(), english.ui[key], key);
  for (const [, label, key] of html.matchAll(/aria-label="([^"]+)" data-i18n-label="([^"]+)"/g)) assert.equal(label, english.ui[key]);
});

test("the code only asks for text that exists", () => {
  for (const name of readdirSync(assets).filter((name) => name.endsWith(".js"))) {
    const source = readFileSync(new URL(name, assets), "utf8");
    for (const [, key] of source.matchAll(/["'`]((?:nav|home|field|footer|celebration|liturgy|readings|scope|calendar|novena|rosary|settings|account|plan)\.[a-zA-Z]+)["'`]/g)) {
      assert.ok(Object.hasOwn(english.ui, key), `${name}: ${key}`);
    }
  }
});

// Mixed versions would load a module twice and serve stale files from a cache.
test("every asset is requested with one version", () => {
  const pages = ["privacy", "datenschutz", "terms", "nutzungsbedingungen"].map((name) => readFileSync(new URL(`../public/${name}/index.html`, import.meta.url), "utf8"));
  const sources = [html, ...pages, ...readdirSync(assets).filter((name) => name.endsWith(".js")).map((name) => readFileSync(new URL(name, assets), "utf8"))];
  const requests = sources.flatMap((source) => [...source.matchAll(/(?:from |import\(|src=|href=)["'`]((?:\.\/|\/assets\/)[^"'`]+)["'`]/g)].map(([, url]) => url));
  assert.ok(requests.length > 20);
  const versions = new Set(requests.map((url) => url.split("?v=")[1]));
  assert.equal(versions.size, 1, [...versions].join(", "));
  assert.ok(!versions.has(undefined));
});
