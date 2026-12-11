/**
 * Browser Web Worker that owns the clang toolchain (protocol: serve.ts). The toolchain is fetched lazily
 * from /rt/clang/<version>/ (versioned, cached forever) on the first "load" or "compile" message.
 * Progress goes to the request that started the download; a request arriving during it just waits.
 */
import { runtimeAssetUrl } from "../assets.ts";
import type { Toolchain } from "./compile.ts";
import { serveCompiler, type WorkerScope } from "./serve.ts";

const PROGRESS_STEP = 1 << 20; // report about every MiB, not every chunk

serveCompiler(self as unknown as WorkerScope, async (onProgress) => {
  const url = `${runtimeAssetUrl("clang")}bundle.js`;
  const bundle = (await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ url)) as { commands: Toolchain };
  // The toolchain downloads its wasm on the first command; run a trivial one to report progress now.
  let reported = -PROGRESS_STEP;
  await bundle.commands.clang(["--version"], {}, {
    stdout: null,
    fetchProgress: ({ doneLength, totalLength }) => {
      if (doneLength - reported < PROGRESS_STEP && doneLength < totalLength) return;
      reported = doneLength;
      onProgress(doneLength, totalLength);
    },
  });
  return bundle.commands;
});
