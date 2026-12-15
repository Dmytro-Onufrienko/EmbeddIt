import { type CanActivate, type ExecutionContext, Inject, Injectable, UnauthorizedException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import type { Request } from "express";
import type { Repository } from "typeorm";
import { User } from "../users/user.entity.ts";
import { readCookie, SESSION_COOKIE, Sessions } from "./session.ts";

export type SignedInRequest = Request & { userId: string };

/** Lets a request through only with a valid session of an existing user, and puts the user id on it. */
@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    @Inject(Sessions) private readonly sessions: Sessions,
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<SignedInRequest>();
    const userId = await this.sessions.verify(readCookie(request.headers.cookie, SESSION_COOKIE));
    if (!userId || !(await this.users.existsBy({ id: userId }))) throw new UnauthorizedException("sign in first");
    request.userId = userId;
    return true;
  }
}
