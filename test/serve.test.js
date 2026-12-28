import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { languages } from "../public/assets/i18n.js";

const site = mkdtempSync(join(tmpdir(), "tageswort-site-"));
const port = 8900 + Math.floor(Math.random() * 90);
const base = `http://127.0.0.1:${port}`;
let server;
let log = "";

before(async () => {
  for (const folder of ["api/reflections", "assets", ".git", "bible/web-catholic/JHN"]) mkdirSync(join(site, folder), { recursive: true });
  writeFileSync(join(site, "bible/web-catholic/JHN/3.json"), JSON.stringify({ 16: "For God so loved the world" }));
  writeFileSync(join(site, "index.html"), "<!doctype html><title>Tageswort</title>");
  writeFileSync(join(site, "assets/site.js"), "export {};");
  mkdirSync(join(site, "about"));
  writeFileSync(join(site, "about/index.html"), "<!doctype html><title>About</title>");
  mkdirSync(join(site, "novenas"), { recursive: true });
  writeFileSync(join(site, "novenas/index.json"), "{}");
  writeFileSync(join(site, ".git/HEAD"), "secret");
  writeFileSync(join(site, ".env"), "secret");
  writeFileSync(join(site, "api/account.json"), JSON.stringify({ url: "https://example.supabase.co", key: "k", providers: ["google"] }));
  server = spawn("python3", ["serve.py", "--port", String(port), "--directory", site]);
  server.stderr.on("data", (chunk) => { log += chunk; });
  for (let attempt = 0; attempt < 50; attempt++) {
    if (await fetch(base).then(() => true, () => false)) return;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error("serve.py didn't start");
});
after(() => server.kill());

test("pages carry a strict content security policy", async () => {
  const response = await fetch(`${base}/`);
  assert.equal(response.status, 200);
  const policy = response.headers.get("content-security-policy");
  assert.match(policy, /script-src 'self';/);
  assert.match(policy, /connect-src 'self' https:\/\/example\.supabase\.co;/);
  assert.match(policy, /frame-ancestors 'none'/);
  for (const name of ["strict-transport-security", "x-content-type-options", "x-frame-options", "referrer-policy", "permissions-policy"]) {
    assert.ok(response.headers.get(name), name);
  }
  assert.equal(response.headers.get("cache-control"), "no-cache, no-transform");
  assert.doesNotMatch(response.headers.get("server"), /Python/);
});

// Without this, a search engine takes the home page in German for a copy of the English one and leaves it out.
test("each page names the one address that search engines should list", async () => {
  const link = async (path, options) => (await fetch(base + path, { redirect: "manual", ...options })).headers.get("link");
  const names = (url) => `<https://tageswort.com/${url}>; rel="canonical"`;
  for (const code of Object.keys(languages)) {
    const own = names(code === "en" ? "" : `?lang=${code}`);
    assert.equal(await link(`/?lang=${code}`), own, code);
    assert.equal(await link(`/?calendar=nz&lang=${code}&repertoire=default-de`), own, `a community link in ${code}`);
  }
  for (const path of ["/", "/index.html", "/?calendar=ie", "/?code=one-time", "/?lang=xx", "/?lang=%0d%0aX-Evil:1"]) assert.equal(await link(path), names(""), path);
  assert.equal(await link("/?lang=tl"), names("?lang=fil"));
  for (const path of ["/about/", "/about/index.html", "/about/?lang=de", "/x/../about/"]) assert.equal(await link(path), names("about/"), path);
  const modified = (await fetch(`${base}/`)).headers.get("last-modified");
  assert.equal(await link("/?lang=de", { headers: { "If-Modified-Since": modified } }), names("?lang=de"));
  for (const path of ["/about", "/assets/site.js", "/api/account.json", "/api/", "/missing/", "/.git/HEAD"]) assert.equal(await link(path), null, path);
});

test("versioned assets are cached for a year", async () => {
  const versioned = await fetch(`${base}/assets/site.js?v=10`);
  assert.match(versioned.headers.get("cache-control"), /max-age=31536000, immutable/);
  const plain = await fetch(`${base}/assets/site.js`);
  assert.equal(plain.headers.get("cache-control"), "public, max-age=86400");
});

test("data files may be kept for ten minutes, pages not at all", async () => {
  for (const path of ["/api/account.json", "/novenas/index.json"]) {
    const response = await fetch(base + path);
    assert.equal(response.status, 200, path);
    assert.equal(response.headers.get("cache-control"), "public, max-age=600", path);
  }
  assert.equal((await fetch(`${base}/`)).headers.get("cache-control"), "no-cache, no-transform");
  assert.equal((await fetch(`${base}/bible/web-catholic/JHN/3.json`)).headers.get("cache-control"), "public, max-age=86400", "Bible texts change only when rebuilt");
});

test("directories, hidden files and other folders stay private", async () => {
  for (const path of ["/api/", "/api/reflections/", "/assets/", "/.git/HEAD", "/.env", "/api/.env", "/../../etc/passwd", "/missing.json"]) {
    const response = await fetch(base + path);
    assert.equal(response.status, 404, path);
    assert.equal(response.headers.get("cache-control"), "no-store", path);
    assert.doesNotMatch(await response.text(), /secret|Directory listing|root:/, path);
  }
});

test("the log leaves out sign-in codes", async () => {
  await fetch(`${base}/?code=one-time-code&state=x`);
  await new Promise((resolve) => setTimeout(resolve, 200));
  assert.match(log, /"GET \/" 200/);
  assert.doesNotMatch(log, /one-time-code/);
});
