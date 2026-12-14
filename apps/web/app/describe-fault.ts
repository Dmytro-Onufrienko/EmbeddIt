import type { RunResult } from "../runtime/types.ts";

/** How a run ended, in one line. */
export function describeFault(result: Pick<RunResult, "exitCode" | "fault">): string {
  const { fault } = result;
  if (!fault) return `Exit code ${result.exitCode}`;
  if (fault.type === "undefined-behavior") return `Undefined behavior: ${fault.ub.kind}${fault.ub.line ? ` (line ${fault.ub.line})` : ""}`;
  if (fault.type === "crash") return `Crash: ${fault.message}`;
  return `Stopped: ${fault.type}`;
}

/** A fault or a non-zero exit code: worth describing next to the output. */
export const endedBadly = (result: Pick<RunResult, "exitCode" | "fault">) => result.fault !== null || result.exitCode !== 0;
