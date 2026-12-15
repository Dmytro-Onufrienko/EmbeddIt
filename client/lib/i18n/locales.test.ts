import { expect, test } from "vitest";
import { preferredLocale } from "./locales";

test.each([
  ["uk-UA,uk;q=0.9,en;q=0.8", "uk"],
  ["en-US,en;q=0.9", "en"],
  ["de-DE,uk;q=0.5", "uk"],
  ["fr", "en"],
  [null, "en"],
])("%s → %s", (header, locale) => expect(preferredLocale(header)).toBe(locale));
