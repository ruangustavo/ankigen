import { mkdtemp, readFile, realpath, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";

import { readApkg } from "../../../scripts/test-support/read-apkg.ts";
import { runCli } from "../../../scripts/test-support/run-cli.ts";

const spanishSpec = {
  decks: [{ name: "Spanish", notes: [{ type: "basic", fields: { front: "hablar", back: "to speak" } }] }],
};

test("build writes the apkg a spec file describes and reports what it wrote", async () => {
  const directory = await realpath(await mkdtemp(join(tmpdir(), "ankigen-cli-")));
  await writeFile(join(directory, "spanish.json"), JSON.stringify(spanishSpec));

  const run = await runCli(["build", "spanish.json", "-o", "spanish.apkg", "--format", "json"], { cwd: directory });

  expect(run.exitCode).toBe(0);
  expect(JSON.parse(run.stdout)).toEqual({ path: join(directory, "spanish.apkg"), notes: 1, cards: 1, warnings: [] });

  const apkg = await readApkg(await readFile(join(directory, "spanish.apkg")));
  expect(apkg.cards).toEqual([{ deck: "Spanish", ord: 0, firstField: "hablar" }]);
});

test("build reads the spec from stdin, resolves media paths from the working directory and reports missing media", async () => {
  const directory = await realpath(await mkdtemp(join(tmpdir(), "ankigen-cli-")));
  await writeFile(join(directory, "madrid.png"), new Uint8Array([137, 80, 78, 71]));

  const spec = {
    decks: [
      {
        name: "Geography",
        notes: [{ type: "basic", fields: { front: '<img src="madrid.png">', back: "Madrid [sound:madrid.mp3]" } }],
      },
    ],
    media: [{ path: "madrid.png" }],
  };

  const run = await runCli(["build", "-", "-o", "geography.apkg"], { cwd: directory, stdin: JSON.stringify(spec) });

  expect(run.exitCode).toBe(0);
  expect(JSON.parse(run.stdout)).toEqual({
    path: join(directory, "geography.apkg"),
    notes: 1,
    cards: 1,
    warnings: ['decks[0].notes[0]: uses "madrid.mp3", which is not in the package media'],
  });

  const apkg = await readApkg(await readFile(join(directory, "geography.apkg")));
  expect([...apkg.media.keys()]).toEqual(["madrid.png"]);
});
