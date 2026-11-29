import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";

import { createServer } from "./server.ts";

await createServer({ ankiConnectUrl: process.env["ANKICONNECT_URL"] }).connect(new StdioServerTransport());
