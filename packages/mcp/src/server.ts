import { isAbsolute } from "node:path";

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { packageFromSpec, packageSpecSchema, type SpecIssue } from "ankigen";
import { toFile } from "ankigen/node";
import { z } from "zod";

const serverVersion = "0.0.0";

const buildReport = {
  path: z.string().describe("Absolute path of the written .apkg"),
  notes: z.number().describe("Number of notes written"),
  cards: z.number().describe("Number of cards Anki will create"),
  warnings: z.array(z.string()),
};

function failure(message: string, issues: readonly SpecIssue[]) {
  return {
    isError: true,
    content: [{ type: "text" as const, text: JSON.stringify({ error: { message, issues } }, null, 2) }],
  };
}

export function createServer(): McpServer {
  const server = new McpServer({ name: "ankigen", version: serverVersion });

  server.registerTool(
    "create_apkg",
    {
      title: "Create Anki deck",
      description:
        "Build an Anki package (.apkg) from a package spec and write it to outputPath. The user imports the file with File > Import in Anki.",
      inputSchema: {
        package: packageSpecSchema,
        outputPath: z
          .string()
          .refine(isAbsolute, "outputPath must be an absolute path")
          .describe("Absolute path where the .apkg is written, e.g. /Users/me/Desktop/spanish.apkg"),
      },
      outputSchema: buildReport,
    },
    async ({ package: spec, outputPath }) => {
      const result = packageFromSpec(spec);

      if (!result.ok) return failure("The package spec is invalid", result.issues);

      await toFile(result.package, outputPath);

      const report = { path: outputPath, ...result.package.summary, warnings: [] };

      return {
        content: [{ type: "text", text: JSON.stringify(report, null, 2) }],
        structuredContent: report,
      };
    },
  );

  return server;
}
