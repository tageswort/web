import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

test("a deploy never replaces what the recipes published", () => {
  const root = mkdtempSync(join(tmpdir(), "tageswort-deploy-"));
  const put = (path, text) => {
    mkdirSync(join(root, path, ".."), { recursive: true });
    writeFileSync(join(root, path), text);
  };
  const site = (path) => readFileSync(join(root, "site", path), "utf8");
  mkdirSync(join(root, "tools"));
  cpSync(new URL("../tools/deploy.sh", import.meta.url), join(root, "tools/deploy.sh"));
  for (const path of ["reflections/nz/en/2026-12-20.json", "intentions/nz/id/2026-12-20.json", "reflection.id.json", "account.json"]) {
    put(`public/api/${path}`, "old preview");
    put(`site/api/${path}`, "live");
  }
  put("public/api/reflections/nz/en/2026-12-21.json", "preview of another day");
  put("public/api/reading-themes.json", "new");
  put("site/api/reading-themes.json", "an older file");
  put("public/api/reflection.nl.json", "a file the site lacks");
  put("public/index.html", "new page");
  const result = spawnSync("sh", [join(root, "tools/deploy.sh"), join(root, "site")], { encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
  for (const path of ["reflections/nz/en/2026-12-20.json", "intentions/nz/id/2026-12-20.json", "reflection.id.json", "account.json"]) assert.equal(site(`api/${path}`), "live", path);
  assert.equal(existsSync(join(root, "site/api/reflections/nz/en/2026-12-21.json")), false);
  assert.equal(site("api/reading-themes.json"), "new");
  assert.equal(site("api/reflection.nl.json"), "a file the site lacks");
  assert.equal(site("index.html"), "new page");
});
