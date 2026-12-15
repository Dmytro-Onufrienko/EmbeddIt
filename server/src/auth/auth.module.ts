import { Global, Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { User } from "../users/user.entity.ts";
import { AuthController } from "./auth.controller.ts";
import { SessionGuard } from "./session.guard.ts";
import { Sessions } from "./session.ts";

@Global()
@Module({
  imports: [TypeOrmModule.forFeature([User])],
  controllers: [AuthController],
  providers: [{ provide: Sessions, useFactory: () => Sessions.create() }, SessionGuard],
  exports: [Sessions, SessionGuard, TypeOrmModule],
})
export class AuthModule {}
