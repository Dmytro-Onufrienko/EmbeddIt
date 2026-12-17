import { notFound } from "next/navigation";
import { isLocale } from "./locales";
import { MESSAGES } from "./messages";

/** The route's locale and its messages, for server components; 404 for anything else. */
export const localeParam = async (params: Promise<{ lang: string }>) => {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  return { lang, m: MESSAGES[lang] };
};
