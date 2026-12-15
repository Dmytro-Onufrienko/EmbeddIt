/** Entry for MCP clients over stdio: `node server/src/mcp/main.ts`, from anywhere in the repo. */
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { inProcessRuntime } from "@embeddit/runtime/node";
import { createServer } from "./server.ts";

// stdout carries the protocol: anything logged (e.g. the toolchain's download progress) goes to stderr.
console.log = console.error;

await createServer(inProcessRuntime).connect(new StdioServerTransport());
