import { mkdtemp, readFile, realpath } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { expect, test } from "vitest";

import { readApkg } from "../../../test-support/read-apkg.ts";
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
