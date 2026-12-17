import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { Submission } from "../submissions/submission.entity.ts";
import { User } from "../users/user.entity.ts";
import { LessonCompletion } from "../courses/lesson-completion.entity.ts";
import { Init1765800000000 } from "./migrations/1765800000000-init.ts";
import { LessonCompletions1765900000000 } from "./migrations/1765900000000-lesson-completions.ts";
import { ChatUsage1766000000000 } from "./migrations/1766000000000-chat-usage.ts";

/** PostgreSQL through TypeORM. The schema comes from migrations only, applied at startup. */
@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      useFactory: () => {
        const url = process.env.DATABASE_URL;
        if (!url) throw new Error("DATABASE_URL is not set (see .env.example)");
        return { type: "postgres", url, entities: [User, Submission, LessonCompletion], migrations: [Init1765800000000, LessonCompletions1765900000000, ChatUsage1766000000000], migrationsRun: true, synchronize: false };
      },
    }),
  ],
})
export class DbModule {}
