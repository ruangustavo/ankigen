import { mkdtemp, realpath, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, expect, test } from "vitest";

import { startFakeAnkiConnect, type FakeAnkiConnect } from "../../../scripts/test-support/fake-anki-connect.ts";
import { readApkg } from "../../../scripts/test-support/read-apkg.ts";
import { runCli } from "../../../scripts/test-support/run-cli.ts";

const spanishSpec = {
  decks: [{ name: "Spanish", notes: [{ type: "basic", fields: { front: "hablar", back: "to speak" } }] }],
};

let anki: FakeAnkiConnect | null = null;

afterEach(async () => {
  await anki?.close();
  anki = null;
});

async function specDirectory(): Promise<string> {
  const directory = await realpath(await mkdtemp(join(tmpdir(), "ankigen-cli-")));
  await writeFile(join(directory, "spanish.json"), JSON.stringify(spanishSpec));

  return directory;
}

test("push sends the deck a spec describes to the running Anki", async () => {
  anki = await startFakeAnkiConnect();
  const directory = await specDirectory();

  const run = await runCli(["push", "spanish.json", "--anki-url", anki.url, "--format", "json"], { cwd: directory });

  expect(run.exitCode).toBe(0);
  expect(JSON.parse(run.stdout)).toEqual({ notes: 1, cards: 1, warnings: [] });

  const [imported] = anki.importedPackages;
  expect((await readApkg(imported ?? new Uint8Array())).cards).toEqual([{ deck: "Spanish", ord: 0, firstField: "hablar" }]);
});

test("push tells the user to open Anki when AnkiConnect does not answer", async () => {
  const closed = await startFakeAnkiConnect();
  await closed.close();
  const directory = await specDirectory();

  const run = await runCli(["push", "spanish.json", "--anki-url", closed.url, "--format", "json"], { cwd: directory });

  expect(run.exitCode).toBe(1);
  expect(JSON.parse(run.stderr)).toEqual({
    error: {
      code: "anki_unreachable",
      message: `Nothing answered at ${closed.url}. Open Anki and make sure the AnkiConnect add-on (2055492159) is installed`,
    },
  });
});

test("push reports the error AnkiConnect returns", async () => {
  anki = await startFakeAnkiConnect({ importError: "collection is not available" });
  const directory = await specDirectory();

  const run = await runCli(["push", "spanish.json", "--anki-url", anki.url, "--format", "json"], { cwd: directory });

  expect(run.exitCode).toBe(1);
  expect(JSON.parse(run.stderr)).toEqual({
    error: { code: "anki_rejected", message: "AnkiConnect returned an error: collection is not available" },
  });
});
