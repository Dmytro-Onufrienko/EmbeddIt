"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLocale, useMessages } from "../lib/i18n/client";
import { LOCALES } from "../lib/i18n/locales";

const NAMES = { en: "English", uk: "Українська" } as const;

/** Links to the same page in each locale. */
export const LanguageSwitcher = () => {
  const current = useLocale();
  const rest = usePathname().split("/").slice(2).join("/");
  return (
    <span className="language-switcher" aria-label={useMessages().nav.language}>
      {LOCALES.map((locale) =>
        locale === current ? (
          <strong key={locale} aria-current="true">
            {NAMES[locale]}
          </strong>
        ) : (
          <Link key={locale} href={`/${locale}/${rest}`} hrefLang={locale} lang={locale}>
            {NAMES[locale]}
          </Link>
        ),
      )}
    </span>
  );
};
