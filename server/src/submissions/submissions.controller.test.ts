import { HttpException, ServiceUnavailableException } from "@nestjs/common";
import { describe, expect, test } from "vitest";
import type { SignedInRequest } from "../auth/session.guard.ts";
import { SubmissionsController } from "./submissions.controller.ts";
import type { SubmissionsService } from "./submissions.service.ts";

const request = { userId: "u1" } as SignedInRequest;
const body = { task: "a/b/c/d", files: { "main.c": "" } };
const statusOf = (promise: Promise<unknown>) => promise.then(() => 200, (e: unknown) => (e as HttpException).getStatus());

const setup = (judge: SubmissionsService["judge"]) => {
  const saved: unknown[] = [];
  const records = { save: async (record: unknown) => saved.push(record) };
  return { saved, controller: new SubmissionsController({ judge } as SubmissionsService, records as never) };
};

describe("SubmissionsController", () => {
  const { controller: accept, saved } = setup(async () => ({ verdict: "AC" }) as never);

  test.each([
    ["no body", undefined],
    ["no files", { task: "a/b/c/d", files: {} }],
    ["an extra field", { ...body, admin: true }],
    ["a file over 64 KB", { task: "a/b/c/d", files: { "main.c": "x".repeat(64 * 1024 + 1) } }],
  ])("%s is 400", (_name, bad) => expect(statusOf(accept.create(bad, request))).resolves.toBe(400));

  test("a valid body is judged, and the result is stored for the user", async () => {
    await expect(accept.create(body, request)).resolves.toEqual({ verdict: "AC" });
    expect(saved).toEqual([{ userId: "u1", task: "a/b/c/d", files: { "main.c": "" }, verdict: "AC", result: { verdict: "AC" } }]);
  });

  test("a second submission while the first is judged is 429; then the user can submit again", async () => {
    let finish!: () => void;
    const { controller } = setup(() => new Promise((resolve) => (finish = () => resolve({ verdict: "AC" } as never))));
    const first = controller.create(body, request);
    await expect(statusOf(controller.create(body, request))).resolves.toBe(429);
    finish();
    await first;
    const second = controller.create(body, request);
    finish();
    await expect(second).resolves.toEqual({ verdict: "AC" });
  });

  test("a failed judging is not stored and keeps its status", async () => {
    const { controller, saved: none } = setup(async () => {
      throw new ServiceUnavailableException();
    });
    await expect(statusOf(controller.create(body, request))).resolves.toBe(503);
    expect(none).toEqual([]);
  });
});
