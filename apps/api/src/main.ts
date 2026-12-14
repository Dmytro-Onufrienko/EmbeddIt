import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module.js";

const app = await NestFactory.create(AppModule);
app.enableShutdownHooks();
// The web app calls POST /submissions from the browser.
app.enableCors({ origin: (process.env.WEB_ORIGIN ?? "http://localhost:3000").split(",") });
await app.listen(Number(process.env.PORT ?? 3001));
