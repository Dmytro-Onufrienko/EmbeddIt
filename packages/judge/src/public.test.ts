import { expect, test } from "vitest";
import type { JudgeResult } from "./judge.ts";
import { publicResult } from "./public.ts";

test("drops the compiled binary and keeps everything else", () => {
  const result: JudgeResult = {
    verdict: "RE",
    compile: { ok: true, artifact: { kind: "wasm", data: new Uint8Array([0, 97, 115, 109]) }, diagnostics: [], log: "" },
    tests: [{ index: 2, hidden: true, verdict: "RE", exitCode: null, fault: { type: "crash", message: "trap" } }],
  };
  const shown = publicResult(result);
  expect(shown).toEqual({ verdict: "RE", compile: { ok: true, diagnostics: [], log: "" }, tests: result.tests });
  expect(JSON.stringify(shown)).not.toContain("artifact");
});
