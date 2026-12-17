import { Logger } from "@nestjs/common";
import { PublicProtocol } from "paseto";
import { GenerateKeyPairFactory, GetPublicKeyFactory, ImportSecretKeyFactory, SignFactory, VerifyFactory } from "paseto/v4/public";

const v4 = new PublicProtocol(GenerateKeyPairFactory, ImportSecretKeyFactory, GetPublicKeyFactory, SignFactory, VerifyFactory);
type SecretKey = Awaited<ReturnType<typeof v4.ImportSecretKey>>;
type PublicKey = Awaited<ReturnType<typeof v4.GetPublicKey>>;

export const SESSION_COOKIE = "session";
export const SESSION_TTL_SECONDS = 30 * 24 * 60 * 60;

/**
 * Session tokens (ADR-008): PASETO v4.public, signed with Ed25519. The token carries only the user id (`sub`)
 * and its expiry, and lives in an httpOnly cookie. SESSION_KEY is a `k4.secret.` PASERK
 * (`pnpm --filter server session-key`); without it a key is made per process, so sessions end on restart.
 */
export class Sessions {
  private readonly secretKey: SecretKey;
  private readonly publicKey: PublicKey;

  private constructor(secretKey: SecretKey, publicKey: PublicKey) {
    this.secretKey = secretKey;
    this.publicKey = publicKey;
  }

  static async create(paserk = process.env.SESSION_KEY): Promise<Sessions> {
    let secretKey: SecretKey;
    if (paserk) secretKey = await v4.ImportSecretKey(paserk as `k4.secret.${string}`);
    else {
      new Logger("Sessions").warn("SESSION_KEY is not set: sessions end when the server restarts");
      secretKey = (await v4.GenerateKeyPair()).secretKey;
    }
    return new Sessions(secretKey, await v4.GetPublicKey(secretKey));
  }

  issue(userId: string, now?: Date): Promise<string> {
    return v4.Sign(this.secretKey, { sub: userId }, { expiresIn: SESSION_TTL_SECONDS, now });
  }

  /** The user id of a valid token; null for a missing, forged or expired one. */
  async verify(token: string | undefined): Promise<string | null> {
    if (!token) return null;
    try {
      return (await v4.Verify(this.publicKey, token)).claims.sub ?? null;
    } catch {
      return null;
    }
  }
}

export const readCookie = (header: string | undefined, name: string): string | undefined => {
  for (const pair of header?.split(";") ?? []) {
    const at = pair.indexOf("=");
    if (pair.slice(0, at).trim() === name) return decodeURIComponent(pair.slice(at + 1).trim());
  }
};
