import { serverGet } from "./server";
import type { Me, Progress } from "./types";

/** The visitor's finished lessons and solved tasks; empty when nobody is signed in. */
export const progress = async (): Promise<{ lessons: Set<string>; tasks: Set<string> }> => {
  const me = await serverGet<Me>("/auth/me");
  const done = me.user ? await serverGet<Progress>("/progress") : { lessons: [], tasks: [] };
  return { lessons: new Set(done.lessons), tasks: new Set(done.tasks) };
};
