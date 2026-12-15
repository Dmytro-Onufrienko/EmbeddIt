import { describe, expect, test } from "vitest";
import { readCookie, Sessions } from "./session.ts";

describe("Sessions (PASETO v4.public)", async () => {
  const sessions = await Sessions.create("");
  const other = await Sessions.create("");

  test("a token it issued names the user", async () => {
    const token = await sessions.issue("u1");
    expect(token).toMatch(/^v4\.public\./);
    await expect(sessions.verify(token)).resolves.toBe("u1");
  });

  test("a forged, foreign, expired or missing token is no session", async () => {
    const token = await sessions.issue("u1");
    await expect(sessions.verify(token.slice(0, -4) + "AAAA")).resolves.toBeNull();
    await expect(other.verify(token)).resolves.toBeNull();
    await expect(sessions.verify(await sessions.issue("u1", new Date(Date.now() - 31 * 24 * 3600 * 1000)))).resolves.toBeNull();
    await expect(sessions.verify(undefined)).resolves.toBeNull();
  });
});

test("readCookie", () => {
  expect(readCookie("a=1; session=v4.public.x%3D; b=2", "session")).toBe("v4.public.x=");
  expect(readCookie("a=1", "session")).toBeUndefined();
  expect(readCookie(undefined, "session")).toBeUndefined();
});
