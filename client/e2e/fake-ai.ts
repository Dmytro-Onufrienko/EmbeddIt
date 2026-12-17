/**
 * A stand-in for an AI provider in e2e: an OpenAI-style streaming endpoint with a fixed answer, and GET /last for the
 * request it got last, so a test can check what the server sent to the model.
 */
import { createServer } from "node:http";

let last: unknown = null;

createServer((request, response) => {
  if (request.method === "GET" && request.url === "/last") {
    response.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(last));
    return;
  }
  let body = "";
  request.on("data", (chunk: Buffer) => (body += chunk));
  request.on("end", () => {
    last = JSON.parse(body || "null");
    response.writeHead(200, { "content-type": "text/event-stream" });
    for (const token of ["Check the ", "loop bound."]) response.write(`data: ${JSON.stringify({ choices: [{ delta: { content: token } }] })}\n\n`);
    response.end("data: [DONE]\n\n");
  });
}).listen(Number(process.env.PORT ?? 3102));
