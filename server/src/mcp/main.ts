/** Entry for MCP clients over stdio: `node <repo>/server/src/mcp/main.ts`, from any working directory. */
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { inProcessRuntime } from "@embeddit/runtime/node";
import { createServer } from "./server.ts";

// stdout carries the protocol: anything logged (e.g. the toolchain's download progress) goes to stderr.
console.log = console.error;

await createServer(inProcessRuntime).connect(new StdioServerTransport());
