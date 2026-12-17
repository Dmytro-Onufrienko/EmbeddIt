/** UI locales. Content has the same ones (task.ts LOCALES): page-task.ts fails to type-check if they drift apart. */
export const LOCALES = ["en", "uk"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";

export const isLocale = (value: string): value is Locale => (LOCALES as readonly string[]).includes(value);

/** The first supported language in an Accept-Language header ("uk-UA,uk;q=0.9,en;q=0.8" → "uk"); q-values are in order in practice. */
export const preferredLocale = (acceptLanguage: string | null): Locale => {
  for (const part of (acceptLanguage ?? "").split(",")) {
    const language = part.split(";")[0]!.trim().split("-")[0]!.toLowerCase();
    if (isLocale(language)) return language;
  }
  return DEFAULT_LOCALE;
};
