import type { RunResult } from "@embeddit/runtime";
import type { Messages } from "./i18n/messages";

type Ended = Pick<RunResult, "exitCode" | "fault">;

/** How a run ended, in one line. */
export const describeFault = (result: Ended, m: Messages["fault"]): string => {
  const { fault } = result;
  if (!fault) return m.exitCode(result.exitCode);
  if (fault.type === "undefined-behavior") return m.undefinedBehavior(fault.ub.kind, fault.ub.line);
  if (fault.type === "crash") return m.crash(fault.message);
  return m.stopped(fault.type);
};

/** A fault or a non-zero exit code: worth describing next to the output. */
export const endedBadly = (result: Ended) => result.fault !== null || result.exitCode !== 0;
