import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { languages } from "../public/assets/i18n.js";

const read = (path) => readFileSync(new URL(`../public/${path}`, import.meta.url), "utf8");
const site = "https://tageswort.com/";
const home = (code) => (code === "en" ? site : `${site}?lang=${code}`);

test("the sitemap names every page and the home page in every language", () => {
  const listed = [...read("sitemap.xml").matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) => url.replaceAll("&amp;", "&"));
  const pages = readdirSync(new URL("../public/", import.meta.url), { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && existsSync(new URL(`../public/${entry.name}/index.html`, import.meta.url)))
    .map(({ name }) => `${site}${name}/`);
  assert.deepEqual(listed.toSorted(), [...Object.keys(languages).map(home), ...pages].toSorted());
  assert.match(read("robots.txt"), new RegExp(`^Sitemap: ${site}sitemap.xml$`, "m"));
});

test("the home page names its versions in every language", () => {
  const alternates = [...read("index.html").matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)">/g)];
  assert.deepEqual(alternates.map(([, code, url]) => [code, url]), [...Object.keys(languages).map((code) => [code, home(code)]), ["x-default", site]]);
});

test("every page that search engines list describes itself", () => {
  for (const page of ["index.html", "about/index.html", "sources/index.html"]) assert.match(read(page), /<meta name="description" content="[^"]{60,170}">/, page);
});
