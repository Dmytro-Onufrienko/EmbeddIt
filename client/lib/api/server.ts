import { cookies } from "next/headers";
import { notFound } from "next/navigation";

/** Where server components reach the server; the browser goes through the /api rewrite instead. */
export const SERVER_URL = process.env.SERVER_URL ?? "http://localhost:3001";

/** GET from the server with the visitor's session cookie. A 404 there is a 404 here. */
export const serverGet = async <T>(path: string): Promise<T> => {
  const response = await fetch(`${SERVER_URL}${path}`, { headers: { cookie: (await cookies()).toString() }, cache: "no-store" });
  if (response.status === 404) notFound();
  if (!response.ok) throw new Error(`GET ${path}: HTTP ${response.status}`);
  return (await response.json()) as T;
};
