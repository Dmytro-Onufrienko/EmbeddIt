import { HttpException } from "@nestjs/common";
import { describe, expect, test } from "vitest";
import { SubmissionsController } from "./submissions.controller.js";
import { SubmissionError, type SubmissionsService } from "./submissions.service.js";

const controller = (judge: SubmissionsService["judge"]) => new SubmissionsController({ judge } as SubmissionsService);
const statusOf = (promise: Promise<unknown>) => promise.then(() => 200, (e: unknown) => (e as HttpException).getStatus());

describe("SubmissionsController", () => {
  const accept = controller(async () => ({ verdict: "AC" }) as never);

  test.each([
    ["no body", undefined],
    ["no files", { task: "a/b/c/d", files: {} }],
    ["an extra field", { task: "a/b/c/d", files: { "main.c": "" }, admin: true }],
    ["a file over 64 KB", { task: "a/b/c/d", files: { "main.c": "x".repeat(64 * 1024 + 1) } }],
  ])("%s is 400", (_name, body) => expect(statusOf(accept.create(body))).resolves.toBe(400));

  test("a valid body is judged", () => expect(accept.create({ task: "a/b/c/d", files: { "main.c": "" } })).resolves.toEqual({ verdict: "AC" }));

  test("a SubmissionError keeps its status", async () => {
    const busy = controller(async () => {
      throw new SubmissionError(503, "busy");
    });
    const error = await busy.create({ task: "a/b/c/d", files: { "main.c": "" } }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(HttpException);
    expect((error as HttpException).getStatus()).toBe(503);
  });
});
