import { NextResponse, type NextRequest } from "next/server";
import { isLocale, preferredLocale } from "./lib/i18n/locales";

/** A path without a locale (/, /playground) redirects to the browser's preferred one. */
export const proxy = (request: NextRequest) => {
  const first = request.nextUrl.pathname.split("/")[1] ?? "";
  if (isLocale(first)) return;
  const url = request.nextUrl.clone();
  url.pathname = `/${preferredLocale(request.headers.get("accept-language"))}${request.nextUrl.pathname}`.replace(/\/$/, "");
  return NextResponse.redirect(url);
};

export const config = {
  // Not for Next's own files, the server under /api, the toolchain under /rt, or any other file with an extension.
  matcher: ["/((?!_next/|api/|rt/|.*\\.[^/]*$).*)"],
};
