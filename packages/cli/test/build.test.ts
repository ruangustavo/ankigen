import { mkdtemp, readFile, realpath, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";

import { readApkg } from "../../../test-support/read-apkg.ts";
import { runCli } from "../../../test-support/run-cli.ts";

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
