import { HttpException } from "@nestjs/common";
import { describe, expect, it } from "vitest";
import { HealthController } from "./health.controller.js";

describe("HealthController", () => {
  it("reports ok when the database answers", async () => {
    const controller = new HealthController({ query: async () => ({}) } as never);
    await expect(controller.check()).resolves.toEqual({ status: "ok", db: "up" });
  });

  it("returns 503 when the database is down", async () => {
    const controller = new HealthController({ query: async () => { throw new Error("ECONNREFUSED"); } } as never);
    const error = await controller.check().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(HttpException);
    expect((error as HttpException).getStatus()).toBe(503);
  });
});
