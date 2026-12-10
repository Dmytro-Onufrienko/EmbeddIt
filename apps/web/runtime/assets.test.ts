import { readdirSync, readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { expect, test } from "vitest";
import { RUNTIME_ASSETS } from "./assets.ts";

const nodeModules = new URL("../node_modules/", import.meta.url);

test.each(Object.entries(RUNTIME_ASSETS))("%s: the pinned version is the installed one", (_name, asset) => {
  const installed = JSON.parse(readFileSync(new URL(`${asset.package}/package.json`, nodeModules), "utf8")).version;
  expect(asset.version).toBe(installed);
});

test("the copy script puts every toolchain file into public/", () => {
  execFileSync(process.execPath, [new URL("../scripts/copy-runtime-assets.mjs", import.meta.url).pathname]);
  for (const [name, asset] of Object.entries(RUNTIME_ASSETS)) {
    const source = readdirSync(new URL(`${asset.package}/${asset.dir}/`, nodeModules), { recursive: true }).sort();
    const copied = readdirSync(new URL(`../public/rt/${name}/${asset.version}/`, import.meta.url), { recursive: true }).sort();
    expect(copied).toEqual(source);
  }
});
