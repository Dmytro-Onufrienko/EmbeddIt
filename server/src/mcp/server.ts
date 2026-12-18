/**
 * MCP server over the content and the judge (ADR-005): an agent can browse lessons and tasks, run code, judge a
 * solution the way the site does, and check a lesson or a task it is writing.
 *
 * Each kind is a list of definitions in its own file; this file only registers them:
 * - tools.ts: actions the model calls (run, judge, verify);
 * - resources.ts: read-only text the client can attach as context (lessons, task statements, the formats);
 * - prompts.ts: ready-made instructions the user picks (write a lesson, write a task, practise a task in an IDE).
 */
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { Runtime } from "@embeddit/runtime";
import { prompts } from "./prompts.ts";
import { resources } from "./resources.ts";
import { tools } from "./tools.ts";

export const createServer = (runtime: Runtime): McpServer => {
  const server = new McpServer({ name: "embeddit", version: "0.1.0" });

  for (const { name, description, inputSchema, handler } of tools) {
    if (inputSchema) server.registerTool(name, { description, inputSchema }, (args) => handler(args as never, runtime));
    else server.registerTool(name, { description }, () => handler({} as never, runtime));
  }

  for (const r of resources) {
    if ("uri" in r) server.registerResource(r.name, r.uri, r.metadata, r.read);
    else server.registerResource(r.name, r.template, r.metadata, r.read);
  }

  for (const { name, title, description, argsSchema, text } of prompts) {
    server.registerPrompt(name, { title, description, argsSchema }, (args) => ({
      messages: [{ role: "user", content: { type: "text", text: text(args as never) } }],
    }));
  }

  return server;
};
