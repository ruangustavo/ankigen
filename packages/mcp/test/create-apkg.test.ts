import { mkdtemp, readFile, realpath } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { expect, test } from "vitest";

import { readApkg } from "../../../scripts/test-support/read-apkg.ts";
import { createServer } from "../src/server.ts";

async function connectedClient(): Promise<Client> {
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "ankigen-test", version: "0.0.0" });
  await createServer().connect(serverTransport);
  await client.connect(clientTransport);

  return client;
}

test("create_apkg writes the deck to outputPath and returns what it wrote", async () => {
  const directory = await realpath(await mkdtemp(join(tmpdir(), "ankigen-mcp-")));
  const outputPath = join(directory, "spanish.apkg");
  const client = await connectedClient();

  const result = await client.callTool({
    name: "create_apkg",
    arguments: {
      package: { decks: [{ name: "Spanish", notes: [{ type: "basic", fields: { front: "hablar", back: "to speak" } }] }] },
      outputPath,
    },
  });

  expect(result.isError).toBeFalsy();
  expect(result.structuredContent).toEqual({ path: outputPath, notes: 1, cards: 1, warnings: [] });

  const apkg = await readApkg(await readFile(outputPath));
  expect(apkg.cards).toEqual([{ deck: "Spanish", ord: 0, firstField: "hablar" }]);
});

test("an invalid package comes back as a tool error that points at each problem", async () => {
  const client = await connectedClient();

  const result = await client.callTool({
    name: "create_apkg",
    arguments: {
      package: { decks: [{ name: "Spanish", notes: [{ type: "basik", fields: { front: "hablar" } }] }] },
      outputPath: join(tmpdir(), "never-written.apkg"),
    },
  });

  expect(result.isError).toBe(true);
  expect(result.content).toEqual([
    {
      type: "text",
      text: JSON.stringify(
        {
          error: {
            message: "The package spec is invalid",
            issues: [
              { path: "decks[0].notes[0].type", message: 'Unknown note type "basik". Use one of: basic, basic-reversed, type-in, cloze' },
            ],
          },
        },
        null,
        2,
      ),
    },
  ]);
});

test("validate_package checks a package without writing it", async () => {
  const client = await connectedClient();

  const result = await client.callTool({
    name: "validate_package",
    arguments: {
      package: { decks: [{ name: "Spanish", notes: [{ type: "basic-reversed", fields: { front: "hablar", back: "to speak" } }] }] },
    },
  });

  expect(result.structuredContent).toEqual({ valid: true, notes: 1, cards: 2, warnings: [] });
});

test("list_note_types describes the built-in note types", async () => {
  const client = await connectedClient();

  const result = await client.callTool({ name: "list_note_types", arguments: {} });

  expect(result.structuredContent).toEqual({
    noteTypes: [
      { type: "basic", name: "Basic (ankigen)", fields: ["front", "back"], cards: ["Card 1"] },
      { type: "basic-reversed", name: "Basic and reversed card (ankigen)", fields: ["front", "back"], cards: ["Card 1", "Card 2"] },
      { type: "type-in", name: "Basic (type in the answer) (ankigen)", fields: ["front", "back"], cards: ["Card 1"] },
      { type: "cloze", name: "Cloze (ankigen)", fields: ["text", "backExtra"], cards: ["One per {{cN::...}} number"] },
    ],
  });
});
