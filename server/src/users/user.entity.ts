import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from "typeorm";

/** A learner: signed in with GitHub, or a guest where AUTH_GUEST allows it (ADR-008). */
@Entity("users")
export class User {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ type: "varchar", length: 16 })
  provider!: "github" | "guest";

  /** The account id at the provider; unique together with `provider`. */
  @Column({ name: "provider_id", type: "varchar", length: 64 })
  providerId!: string;

  @Column({ type: "varchar", length: 100 })
  name!: string;

  @Column({ name: "avatar_url", type: "varchar", length: 500, nullable: true })
  avatarUrl!: string | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;
}
