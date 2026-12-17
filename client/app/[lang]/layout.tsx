import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LanguageSwitcher } from "../../components/LanguageSwitcher";
import { UserMenu } from "../../components/UserMenu";
import { serverGet } from "../../lib/api/server";
import type { Me } from "../../lib/api/types";
import { isLocale, LOCALES } from "../../lib/i18n/locales";
import { MESSAGES } from "../../lib/i18n/messages";
import "./globals.css";

/** Only the listed locales exist; the proxy redirects paths without one. */
export const dynamicParams = false;

export const generateStaticParams = () => {
  return LOCALES.map((lang) => ({ lang }));
};

export const generateMetadata = async ({ params }: LayoutProps<"/[lang]">): Promise<Metadata> => {
  const { lang } = await params;
  return { title: "EmbeddIt", description: isLocale(lang) ? MESSAGES[lang].meta.description : undefined };
};

const RootLayout = async ({ children, params }: LayoutProps<"/[lang]">) => {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const m = MESSAGES[lang];
  const me = await serverGet<Me>("/auth/me");
  return (
    <html lang={lang}>
      <body>
        <header className="site-header">
          <nav aria-label={m.nav.main}>
            <Link href={`/${lang}`} className="brand">
              EmbeddIt
            </Link>
            <Link href={`/${lang}/playground`}>{m.nav.playground}</Link>
            <LanguageSwitcher />
            <UserMenu me={me} />
          </nav>
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
};
export default RootLayout;
