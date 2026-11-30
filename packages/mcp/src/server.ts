import { readFile } from "node:fs/promises";
import { isAbsolute } from "node:path";

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import {
  defaultAnkiConnectUrl,
  describeAnkiConnectFailure,
  describeBuiltInNoteTypes,
  packageFromSpec,
  packageSpecSchema,
  type SpecIssue,
} from "ankigen";
import { toAnki, toFile } from "ankigen/node";
import { z } from "zod";

import packageJson from "../package.json" with { type: "json" };

const buildReport = {
  path: z.string().describe("Absolute path of the written .apkg"),
  notes: z.number().describe("Number of notes written"),
  cards: z.number().describe("Number of cards Anki will create"),
  warnings: z.array(z.string()),
};

const pushReport = {
  notes: z.number().describe("Number of notes sent to Anki"),
  cards: z.number().describe("Number of cards Anki will create"),
  warnings: z.array(z.string()),
};

const validationReport = {
  valid: z.literal(true),
  notes: z.number(),
  cards: z.number(),
  warnings: z.array(z.string()),
};

const noteTypeCatalog = {
  noteTypes: z.array(
    z.object({ type: z.string(), name: z.string(), fields: z.array(z.string()), cards: z.array(z.string()) }),
  ),
};

async function readAbsoluteMediaFile(path: string): Promise<Uint8Array> {
  if (!isAbsolute(path)) throw new Error("media paths must be absolute");

  return new Uint8Array(await readFile(path));
}

function failure(message: string, issues: readonly SpecIssue[]) {
  return {
    isError: true,
    content: [{ type: "text" as const, text: JSON.stringify({ error: { message, issues } }, null, 2) }],
  };
}

export type ServerOptions = {
  readonly ankiConnectUrl?: string | undefined;
};

export function createServer(options: ServerOptions = {}): McpServer {
  const server = new McpServer({ name: "ankigen", version: packageJson.version });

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
      const result = await packageFromSpec(spec, { readMediaFile: readAbsoluteMediaFile });

      if (!result.ok) return failure("The package spec is invalid", result.issues);

      await toFile(result.package, outputPath);

      const report = { path: outputPath, ...result.package.summary, warnings: result.package.warnings };

      return {
        content: [{ type: "text", text: JSON.stringify(report, null, 2) }],
        structuredContent: report,
      };
    },
  );

  server.registerTool(
    "push_to_anki",
    {
      title: "Send deck to Anki",
      description:
        "Send a package spec straight into the user's running Anki through the AnkiConnect add-on. Anki must be open with AnkiConnect installed. If Anki is not reachable, offer create_apkg instead.",
      inputSchema: { package: packageSpecSchema },
      outputSchema: pushReport,
    },
    async ({ package: spec }) => {
      const result = await packageFromSpec(spec, { readMediaFile: readAbsoluteMediaFile });

      if (!result.ok) return failure("The package spec is invalid", result.issues);

      const pushed = await toAnki(result.package, { url: options.ankiConnectUrl ?? defaultAnkiConnectUrl });

      if (!pushed.ok) return failure(describeAnkiConnectFailure(pushed.failure), []);

      return { content: [{ type: "text", text: JSON.stringify(pushed.report, null, 2) }], structuredContent: pushed.report };
    },
  );

  server.registerTool(
    "validate_package",
    {
      title: "Validate Anki deck",
      description: "Check a package spec without writing anything. Returns the note and card counts, or every problem with its path.",
      inputSchema: { package: packageSpecSchema },
      outputSchema: validationReport,
    },
    async ({ package: spec }) => {
      const result = await packageFromSpec(spec, { readMediaFile: readAbsoluteMediaFile });

      if (!result.ok) return failure("The package spec is invalid", result.issues);

      const report = { valid: true, ...result.package.summary, warnings: result.package.warnings };

      return { content: [{ type: "text", text: JSON.stringify(report, null, 2) }], structuredContent: report };
    },
  );

  server.registerTool(
    "list_note_types",
    {
      title: "List note types",
      description: "List the built-in note types, their fields and the cards each one makes.",
      outputSchema: noteTypeCatalog,
    },
    () => {
      const catalog = { noteTypes: [...describeBuiltInNoteTypes()] };

      return { content: [{ type: "text", text: JSON.stringify(catalog, null, 2) }], structuredContent: catalog };
    },
  );

  return server;
}
