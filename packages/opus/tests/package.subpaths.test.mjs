import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import test from "node:test";

const manifest = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));
const families = (await readdir(new URL("../src/exports/", import.meta.url))).map(file => file.replace(/\.ts$/, "")).sort();

test("every family module is a public subpath with types and the same runtime file", () => {
  const subpaths = Object.entries(manifest.exports)
    .filter(([, target]) => typeof target === "object" && target.import.startsWith("./dist/exports/"))
    .map(([subpath, target]) => {
      const family = subpath.slice(2);
      assert.deepEqual(target, {
        types: `./dist/exports/${family}.d.ts`, import: `./dist/exports/${family}.js`, default: `./dist/exports/${family}.js`,
      });
      return family;
    })
    .sort();
  assert.deepEqual(subpaths, families);
});

test("the root re-exports each family, and each public name belongs to one family", async () => {
  const root = await import("@sectile/opus");
  const owners = new Map();
  for (const family of families) {
    const entry = await import(`@sectile/opus/${family}`);
    assert.ok(Object.keys(entry).length > 0, `${family} exports values`);
    for (const [name, value] of Object.entries(entry)) {
      assert.equal(owners.get(name), undefined, `${name} is exported by ${owners.get(name)} and ${family}`);
      owners.set(name, family);
      assert.equal(root[name], value, `${name} from ${family} is the root export`);
    }
  }
  assert.deepEqual(Object.keys(root).sort(), [...owners.keys()].sort());
});
