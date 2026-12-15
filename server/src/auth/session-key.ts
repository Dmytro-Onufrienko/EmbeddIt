/** Prints a new SESSION_KEY: `pnpm --filter server session-key`. */
import { PublicProtocol } from "paseto";
import { ExportSecretKeyFactory, GenerateKeyPairFactory } from "paseto/v4/public";

const v4 = new PublicProtocol(GenerateKeyPairFactory, ExportSecretKeyFactory);
console.log(await v4.ExportSecretKey((await v4.GenerateKeyPair({ extractable: true })).secretKey));
