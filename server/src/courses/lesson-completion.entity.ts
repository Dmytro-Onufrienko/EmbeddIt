import { CreateDateColumn, Entity, PrimaryColumn } from "typeorm";

/** A lesson the learner finished: every quiz question answered right once. */
@Entity("lesson_completions")
export class LessonCompletion {
  @PrimaryColumn({ name: "user_id", type: "uuid" })
  userId!: string;

  /** <course>/<level>/<section>/<module> */
  @PrimaryColumn({ type: "varchar", length: 200 })
  lesson!: string;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;
}
