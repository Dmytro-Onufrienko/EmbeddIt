import type { JudgeResult } from "./judge.ts";

type WithoutArtifact<T> = T extends { compile: infer C } ? Omit<T, "compile"> & { compile: Omit<C, "artifact"> } : never;

/**
 * A judge result that can leave the server: the compiled binary is dropped. Hidden tests already carry only their
 * index, verdict and fault (judge.ts), so nothing else needs hiding.
 */
export type PublicJudgeResult = WithoutArtifact<JudgeResult>;

export const publicResult = (result: JudgeResult): PublicJudgeResult => {
  const { compile, ...rest } = result;
  const { ok, diagnostics, log } = compile;
  return { ...rest, compile: { ok, diagnostics, log } } as PublicJudgeResult;
};
