import { BadRequestException, Controller, Get, HttpCode, Inject, NotFoundException, Post, Query, Req, Res } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import type { CookieOptions, Request, Response } from "express";
import { randomBytes, randomUUID } from "node:crypto";
import type { Repository } from "typeorm";
import { User } from "../users/user.entity.ts";
import { authorizeUrl, githubConfigured, githubUser } from "./github.ts";
import { readCookie, SESSION_COOKIE, SESSION_TTL_SECONDS, Sessions } from "./session.ts";

const STATE_COOKIE = "oauth_state";
/** The site's own address: the browser reaches the server through its /api rewrite, so cookies are first-party. */
const publicUrl = () => process.env.PUBLIC_URL ?? "http://localhost:3000";
const guestAllowed = () => process.env.AUTH_GUEST === "true";

const cookie = (request: Request, maxAgeSeconds: number): CookieOptions => ({
  httpOnly: true,
  sameSite: "lax",
  secure: request.headers["x-forwarded-proto"] === "https",
  path: "/",
  maxAge: maxAgeSeconds * 1000,
});

export type Me = {
  user: Pick<User, "id" | "name" | "avatarUrl" | "provider"> | null;
  /** The sign-in methods this server offers. */
  providers: { github: boolean; guest: boolean };
};

@Controller("auth")
export class AuthController {
  constructor(
    @Inject(Sessions) private readonly sessions: Sessions,
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {}

  @Get("me")
  async me(@Req() request: Request): Promise<Me> {
    const id = await this.sessions.verify(readCookie(request.headers.cookie, SESSION_COOKIE));
    const user = id ? await this.users.findOne({ where: { id }, select: { id: true, name: true, avatarUrl: true, provider: true } }) : null;
    return { user, providers: { github: githubConfigured(), guest: guestAllowed() } };
  }

  /** A new account without a provider, for trying the site; only where AUTH_GUEST=true. */
  @Post("guest")
  @HttpCode(204)
  async guest(@Req() request: Request, @Res({ passthrough: true }) response: Response): Promise<void> {
    if (!guestAllowed()) throw new NotFoundException();
    const id = randomUUID();
    const user = await this.users.save(this.users.create({ provider: "guest", providerId: id, name: `Guest ${id.slice(0, 4)}` }));
    response.cookie(SESSION_COOKIE, await this.sessions.issue(user.id), cookie(request, SESSION_TTL_SECONDS));
  }

  @Get("github")
  github(@Req() request: Request, @Res() response: Response): void {
    if (!githubConfigured()) throw new NotFoundException("GitHub sign-in is not configured");
    const state = randomBytes(16).toString("base64url");
    response.cookie(STATE_COOKIE, state, cookie(request, 600));
    response.redirect(authorizeUrl(`${publicUrl()}/api/auth/github/callback`, state));
  }

  @Get("github/callback")
  async callback(@Query("code") code: unknown, @Query("state") state: unknown, @Req() request: Request, @Res() response: Response): Promise<void> {
    if (typeof code !== "string" || typeof state !== "string" || state !== readCookie(request.headers.cookie, STATE_COOKIE)) {
      throw new BadRequestException("invalid OAuth callback");
    }
    const account = await githubUser(code);
    const profile = { provider: "github" as const, providerId: String(account.id), name: (account.name ?? account.login).slice(0, 100), avatarUrl: account.avatar_url };
    await this.users.upsert(profile, ["provider", "providerId"]);
    const user = await this.users.findOneByOrFail({ provider: "github", providerId: profile.providerId });
    response.clearCookie(STATE_COOKIE, { path: "/" });
    response.cookie(SESSION_COOKIE, await this.sessions.issue(user.id), cookie(request, SESSION_TTL_SECONDS));
    response.redirect(`${publicUrl()}/`);
  }

  @Post("logout")
  @HttpCode(204)
  logout(@Res({ passthrough: true }) response: Response): void {
    response.clearCookie(SESSION_COOKIE, { path: "/" });
  }
}
