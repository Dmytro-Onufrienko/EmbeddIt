import { BadRequestException, Body, Controller, HttpException, HttpStatus, Inject, Post, Req, Res, ServiceUnavailableException, UseGuards } from "@nestjs/common";
import type { Response } from "express";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { SessionGuard, type SignedInRequest } from "../auth/session.guard.ts";
import { ChatService } from "./chat.service.ts";
import { buildMessages, chatRequest } from "./context.ts";
import { limitCode } from "./guard.ts";

/**
 * POST /chat: a signed-in learner asks about the lesson or task they are on. The answer streams as plain text.
 * 400 a bad request, 404 an unknown page, 429 the daily limit, 503 no provider answered.
 */
@Controller("chat")
@UseGuards(SessionGuard)
export class ChatController {
  constructor(@Inject(ChatService) private readonly chat: ChatService) {}

  @Post()
  async ask(@Body() body: unknown, @Req() request: SignedInRequest, @Res() response: Response): Promise<void> {
    const parsed = chatRequest.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.issues.map((i) => `${i.path.join(".") || "body"}: ${i.message}`));
    const { page, locale } = parsed.data;
    const pageText = await this.chat.page(page.kind, page.slug, locale);
    if (!(await this.chat.take(request.userId))) throw new HttpException("daily chat limit reached", HttpStatus.TOO_MANY_REQUESTS);

    const answer = await this.chat.start(buildMessages(pageText, parsed.data));
    if (!answer) {
      await this.chat.refund(request.userId);
      throw new ServiceUnavailableException("no AI provider answered");
    }
    response.status(200).set({ "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", "x-ai-provider": answer.provider });
    // On a task, long code blocks are hidden whatever the model wrote (guard.ts).
    const text: ReadableStream<string> = answer.stream.pipeThrough(new TextDecoderStream() as unknown as TransformStream<Uint8Array, string>);
    const shown = (page.kind === "task" ? text.pipeThrough(limitCode(locale)) : text).pipeThrough(new TextEncoderStream());
    // The learner closing the page ends the stream, which aborts the provider's request.
    await pipeline(Readable.fromWeb(shown as import("node:stream/web").ReadableStream), response).catch(() => {});
  }
}
