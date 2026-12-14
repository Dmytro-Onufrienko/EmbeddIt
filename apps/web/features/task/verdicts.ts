import type { JudgeTask, Verdict } from "@embeddit/judge";
import type { PageTask } from "./page-task";

export const VERDICTS: Record<Verdict, string> = {
  AC: "Accepted",
  WA: "Wrong answer",
  CE: "Compilation error",
  RE: "Runtime error",
  MLE: "Memory limit exceeded",
  TLE: "Time limit exceeded",
};

/** The judge's input in the browser: generated cases come with the page instead of being generated there. */
export function clientJudgeTask({ complexity, ...rest }: PageTask["judge"]): JudgeTask {
  if (!complexity) return rest;
  const { cases, ...declared } = complexity;
  return { ...rest, complexity: { ...declared, generate: (n) => cases.find((c) => c.n === n)! } };
}
