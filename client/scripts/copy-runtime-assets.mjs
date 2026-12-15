// Copies toolchain files whole into public/rt/<name>/<version>/ (see @embeddit/runtime assets.ts). No filtering on purpose.
import { cpSync, existsSync, readFileSync } from "node:fs";
import { RUNTIME_ASSETS } from "@embeddit/runtime";

for (const [name, asset] of Object.entries(RUNTIME_ASSETS)) {
  const root = new URL(`../node_modules/${asset.package}/`, import.meta.url);
  const installed = JSON.parse(readFileSync(new URL("package.json", root), "utf8")).version;
  if (installed !== asset.version) throw new Error(`${asset.package}: installed ${installed}, @embeddit/runtime pins ${asset.version}`);
  const target = new URL(`../public/rt/${name}/${asset.version}/`, import.meta.url);
  if (existsSync(target)) continue;
  cpSync(new URL(`${asset.dir}/`, root), target, { recursive: true });
  console.log(`copied ${asset.package}@${asset.version} to public/rt/${name}/${asset.version}/`);
}
