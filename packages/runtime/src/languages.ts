import type { CompileRequest, RuntimeKind } from "./types.ts";

/** A language course content can use (ADR-002). UI and judge read these fields, never branch on `id`. */
export type LanguagePlugin = {
  id: string;
  name: string;
  /** Values for `-std=`. */
  standards: readonly string[];
  defaultStandard: string;
  fileExtensions: readonly string[];
  monacoLanguage: string;
  targets: readonly RuntimeKind[];
};

const C_STANDARDS = ["c89", "c90", "c99", "c11", "c17", "c18", "c23", "gnu89", "gnu99", "gnu11", "gnu17", "gnu23"] as const;
const CPP_STANDARDS = ["c++98", "c++03", "c++11", "c++14", "c++17", "c++20", "c++23", "gnu++11", "gnu++14", "gnu++17", "gnu++20", "gnu++23"] as const;

export const LANGUAGES: readonly LanguagePlugin[] = [
  { id: "c", name: "C", standards: C_STANDARDS, defaultStandard: "c17", fileExtensions: [".c", ".h"], monacoLanguage: "c", targets: ["wasm"] },
  { id: "cpp", name: "C++", standards: CPP_STANDARDS, defaultStandard: "c++20", fileExtensions: [".cpp", ".hpp", ".h"], monacoLanguage: "cpp", targets: ["wasm"] },
];

/** Returns a problem with the request's language or standard, or null when both are valid. */
export const checkLanguage = (request: Pick<CompileRequest, "language" | "std">): string | null => {
  const language = LANGUAGES.find((l) => l.id === request.language);
  if (!language) return `unknown language: ${request.language}`;
  if (!language.standards.includes(request.std)) return `${language.name} has no standard ${request.std}`;
  return null;
};
