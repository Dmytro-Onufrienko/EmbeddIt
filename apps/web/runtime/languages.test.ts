import { expect, test } from "vitest";
import { checkLanguage, LANGUAGES } from "./languages.ts";

test("every language has a unique id and its default standard among its standards", () => {
  expect(new Set(LANGUAGES.map((l) => l.id)).size).toBe(LANGUAGES.length);
  for (const language of LANGUAGES) expect(language.standards).toContain(language.defaultStandard);
});

test("accepts a known language and standard", () => {
  expect(checkLanguage({ language: "c", std: "c17" })).toBeNull();
  expect(checkLanguage({ language: "cpp", std: "c++20" })).toBeNull();
});

test("rejects an unknown language", () => {
  expect(checkLanguage({ language: "zig", std: "c17" })).toBe("unknown language: zig");
});

test("rejects a standard of another language", () => {
  expect(checkLanguage({ language: "c", std: "c++20" })).toBe("C has no standard c++20");
});
