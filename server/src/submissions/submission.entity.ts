import type { PublicJudgeResult } from "@embeddit/judge";
import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from "typeorm";

/** A judged submission: the learner's files and the result they saw. A task is solved once one is AC. */
@Entity("submissions")
export class Submission {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ name: "user_id", type: "uuid" })
  userId!: string;

  @Column({ type: "varchar", length: 200 })
  task!: string;

  @Column({ type: "jsonb" })
  files!: Record<string, string>;

  @Column({ type: "varchar", length: 8 })
  verdict!: string;

  @Column({ type: "jsonb" })
  result!: PublicJudgeResult;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;
}
