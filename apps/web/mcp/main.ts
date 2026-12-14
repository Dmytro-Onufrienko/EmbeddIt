/** Entry for MCP clients over stdio: `pnpm --dir apps/web mcp`. */
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { join } from "node:path";
import { nodeRuntime } from "../content/node-runtime";
import { createServer } from "./server";

// stdout carries the protocol: anything logged (e.g. the toolchain's download progress) goes to stderr.
console.log = console.error;
process.chdir(join(import.meta.dirname, "..")); // content paths are relative to apps/web

await createServer(nodeRuntime).connect(new StdioServerTransport());
