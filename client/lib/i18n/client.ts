"use client";

import { useParams } from "next/navigation";
import { DEFAULT_LOCALE, isLocale, type Locale } from "./locales";
import { MESSAGES } from "./messages";

/** The locale of the current route (/[lang]/…). */
export const useLocale = (): Locale => {
  const { lang } = useParams<{ lang?: string }>();
  return lang && isLocale(lang) ? lang : DEFAULT_LOCALE;
};

export const useMessages = () => MESSAGES[useLocale()];
