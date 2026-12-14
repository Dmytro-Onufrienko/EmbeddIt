import { expect, test } from "vitest";
import { utf16Column } from "./markers.ts";

test.each([
  ["int x;", 5, 5],
  ['puts("привіт"); x', 23, 17],
  ["/* 😀 */ y", 12, 10],
])("byte column in %j → %i UTF-16 column", (line, bytes, units) => {
  expect(utf16Column(line, bytes)).toBe(units);
});
