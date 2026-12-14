import type { RunResult } from "../runtime/types.ts";

/** How a run ended, in one line. */
export function describeFault(result: Pick<RunResult, "exitCode" | "fault">): string {
  const { fault } = result;
  if (!fault) return `Exit code ${result.exitCode}`;
  if (fault.type === "undefined-behavior") return `Undefined behavior: ${fault.ub.kind}${fault.ub.line ? ` (line ${fault.ub.line})` : ""}`;
  if (fault.type === "crash") return `Crash: ${fault.message}`;
  return `Stopped: ${fault.type}`;
}
