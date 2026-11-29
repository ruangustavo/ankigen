import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { afterEach, expect, test } from "vitest";

import { startFakeAnkiConnect, type FakeAnkiConnect } from "../../../scripts/test-support/fake-anki-connect.ts";
import { readApkg } from "../../../scripts/test-support/read-apkg.ts";
import { createServer } from "../src/server.ts";

const spanish = { decks: [{ name: "Spanish", notes: [{ type: "basic", fields: { front: "hablar", back: "to speak" } }] }] };

let anki: FakeAnkiConnect | null = null;

afterEach(async () => {
  await anki?.close();
  anki = null;
});

async function connectedClient(ankiConnectUrl: string): Promise<Client> {
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "ankigen-test", version: "0.0.0" });
  await createServer({ ankiConnectUrl }).connect(serverTransport);
  await client.connect(clientTransport);

  return client;
}

test("push_to_anki sends the deck to the running Anki and returns what it sent", async () => {
  anki = await startFakeAnkiConnect();
  const client = await connectedClient(anki.url);

  const result = await client.callTool({ name: "push_to_anki", arguments: { package: spanish } });

  expect(result.isError).toBeFalsy();
  expect(result.structuredContent).toEqual({ notes: 1, cards: 1, warnings: [] });

  const [imported] = anki.importedPackages;
  expect((await readApkg(imported ?? new Uint8Array())).cards).toEqual([{ deck: "Spanish", ord: 0, firstField: "hablar" }]);
});

test("push_to_anki comes back as a tool error when Anki is not open", async () => {
  const closed = await startFakeAnkiConnect();
  await closed.close();
  const client = await connectedClient(closed.url);

  const result = await client.callTool({ name: "push_to_anki", arguments: { package: spanish } });

  expect(result.isError).toBe(true);
  expect(result.content).toEqual([
    {
      type: "text",
      text: JSON.stringify(
        {
          error: {
            message: `Nothing answered at ${closed.url}. Open Anki and make sure the AnkiConnect add-on (2055492159) is installed`,
            issues: [],
          },
        },
        null,
        2,
      ),
    },
  ]);
});
