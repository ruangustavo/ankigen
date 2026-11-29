import { access } from "node:fs/promises";
import { createServer } from "node:http";

import { afterEach, expect, test } from "vitest";
import { z } from "zod";

import { basic, createPackage } from "../src/index.ts";
import { toAnki } from "../src/node.ts";
import { startFakeAnkiConnect, type FakeAnkiConnect } from "../../../scripts/test-support/fake-anki-connect.ts";
import { readApkg } from "../../../scripts/test-support/read-apkg.ts";

const spanish = createPackage({
  decks: [{ name: "Spanish", notes: [basic({ front: "hablar", back: "to speak" })] }],
});

let anki: FakeAnkiConnect | null = null;

afterEach(async () => {
  await anki?.close();
  anki = null;
});

test("toAnki imports the package into the running Anki and reports what it sent", async () => {
  anki = await startFakeAnkiConnect();

  const result = await toAnki(spanish, { url: anki.url });

  expect(result).toEqual({ ok: true, report: { notes: 1, cards: 1, warnings: [] } });
  expect(anki.requests.map((request) => request.action)).toEqual(["importPackage"]);

  const [imported] = anki.importedPackages;
  expect(imported).toBeDefined();
  expect((await readApkg(imported ?? new Uint8Array())).cards).toEqual([{ deck: "Spanish", ord: 0, firstField: "hablar" }]);

  const importedPath = String(anki.requests[0]?.params?.["path"]);
  await expect(access(importedPath)).rejects.toThrow();
});

test("toAnki says Anki is unreachable when nothing listens at the url", async () => {
  const closed = await startFakeAnkiConnect();
  await closed.close();

  const result = await toAnki(spanish, { url: closed.url });

  expect(result).toEqual({ ok: false, failure: { kind: "unreachable", url: closed.url } });
});

test("toAnki says the url is not AnkiConnect when something else answers there", async () => {
  const other = createServer((_incoming, outgoing) => outgoing.end("<html>hello</html>"));
  await new Promise<void>((resolve) => other.listen(0, "127.0.0.1", resolve));
  const { port } = z.object({ port: z.number() }).parse(other.address());
  const url = `http://127.0.0.1:${String(port)}`;

  try {
    const result = await toAnki(spanish, { url });

    expect(result).toEqual({ ok: false, failure: { kind: "not-anki-connect", url } });
  } finally {
    await new Promise((resolve) => other.close(resolve));
  }
});

test("toAnki passes on the error AnkiConnect returns", async () => {
  anki = await startFakeAnkiConnect({ importError: "collection is not available" });

  const result = await toAnki(spanish, { url: anki.url });

  expect(result).toEqual({ ok: false, failure: { kind: "rejected", message: "collection is not available" } });
});

test("toAnki sends the api key on every request when one is given", async () => {
  anki = await startFakeAnkiConnect();

  await toAnki(spanish, { url: anki.url, key: "secret" });

  expect(anki.requests.map((request) => request.key)).toEqual(["secret"]);
});
