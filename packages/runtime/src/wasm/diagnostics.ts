import type { Diagnostic } from "../types.ts";

// clang:   main.c:4:3: error: use of undeclared identifier 'x' [-Wflag]
// The file part never starts with a space or contains " | ", which rules out source excerpt lines ("    3 | …").
const LOCATED = /^([^\s|](?:(?! \| ).)*?):(\d+):(\d+): (fatal error|error|warning|note): (.*)$/;
// driver:  error: invalid value 'x' in '-std=x'      linker: wasm-ld: error: /tmp/main-1.o: undefined symbol: foo
const UNLOCATED = /^(?:clang(?:\+\+)?: |wasm-ld: )?(fatal error|error|warning|note): (.*)$/;
// [-Wunused-variable], [-W#warnings], [-Werror,-Wunused-variable] (the real warning, not -Werror)
const FLAGS = / \[(-W[^\][]+)\]$/; // no "[" inside: stays linear on long lines that do not end in "]"
const LINKER_OBJECT = /^\/tmp\/(.+?)-[0-9a-f]+\.o$/;
// The YoWASP driver echoes its version and internal -cc1 command lines on failure; they mean nothing to a learner.
const NOISE = /^( ?"" "|clang version |Target: |Thread model: |InstalledDir: ?|Build config: )/;

const severity = (s: string): Diagnostic["severity"] => (s === "note" ? "note" : s === "warning" ? "warning" : "error");

/** Removes toolchain noise from the raw compiler output shown to the learner. */
export const cleanLog = (log: string): string => {
  return log
    .split("\n")
    .filter((line) => !NOISE.test(line))
    .join("\n")
    .trim();
};

/** Parses clang and wasm-ld output into diagnostics; caret and source excerpt lines are skipped. */
export const parseDiagnostics = (log: string): Diagnostic[] => {
  const result: Diagnostic[] = [];
  for (const raw of log.split("\n")) {
    const line = raw.trimEnd();
    if (NOISE.test(line)) continue;
    const located = LOCATED.exec(line);
    if (located) {
      const [, file, row, column, kind, text] = located;
      const flags = FLAGS.exec(text!);
      const flag = flags?.[1]!.split(",").find((f) => f !== "-Werror") ?? flags?.[1]!.split(",")[0];
      result.push({
        file: file!.replace(/^\.\//, ""),
        line: Number(row),
        column: Number(column),
        severity: severity(kind!),
        message: flags ? text!.slice(0, flags.index) : text!,
        ...(flag ? { flag } : {}),
      });
      continue;
    }
    // wasm-ld: ">>> defined in /tmp/main-62bf3f.o" follows a duplicate symbol; name the source files.
    const definedIn = /^>>> defined in (\S+)/.exec(line);
    const previous = result.at(-1);
    if (definedIn && previous && !previous.file) {
      const name = LINKER_OBJECT.exec(definedIn[1]!)?.[1] ?? definedIn[1]!;
      previous.message += previous.message.includes(" — defined in ") ? `, ${name}` : ` — defined in ${name}`;
      continue;
    }
    const unlocated = UNLOCATED.exec(line);
    if (unlocated) {
      // Linker messages name a temporary object file first ("/tmp/main-62bf3f.o: undefined symbol: foo").
      const message = unlocated[2]!.replace(/^\/tmp\/[^:]+\.o: /, "");
      result.push({ severity: severity(unlocated[1]!), message });
    }
  }
  return result;
};
