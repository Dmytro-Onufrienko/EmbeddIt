/**
 * Toolchain files served by this site under /rt/<name>/<version>/, copied whole from node_modules by
 * scripts/copy-runtime-assets.mjs. Nothing is filtered out: a missing file broke the prototype's editor.
 * The version is part of the URL, so files are cached forever. It must equal the installed package version
 * (checked by the copy script and by assets.test.ts).
 * Plain Node runs this file (type stripping).
 */
export const RUNTIME_ASSETS = {
  clang: { package: "@yowasp/clang", version: "22.0.0-git20542-10", dir: "gen" },
  monaco: { package: "monaco-editor", version: "0.57.0", dir: "min" },
} as const;

export type RuntimeAssetName = keyof typeof RUNTIME_ASSETS;

/** Base URL of a runtime's files, e.g. "/rt/clang/22.0.0-git20542-10/". */
export const runtimeAssetUrl = (name: RuntimeAssetName): string => {
  return `/rt/${name}/${RUNTIME_ASSETS[name].version}/`;
};
