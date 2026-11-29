import { mkdtemp, realpath, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { PackageSpec } from "ankigen";
import { expect, test } from "vitest";

import { runCli } from "../../../scripts/test-support/run-cli.ts";

async function specDirectory(spec: PackageSpec): Promise<string> {
  const directory = await realpath(await mkdtemp(join(tmpdir(), "ankigen-cli-")));
  await writeFile(join(directory, "spec.json"), JSON.stringify(spec));

  return directory;
}

test("validate reports every issue in an invalid spec and exits with 1", async () => {
  const directory = await specDirectory({
    decks: [{ name: "Spanish", notes: [{ type: "basik", fields: { front: "hablar", back: "to speak" } }] }],
  });

  const run = await runCli(["validate", "spec.json"], { cwd: directory });

  expect(run.exitCode).toBe(1);
  expect(JSON.parse(run.stderr)).toEqual({
    error: {
      code: "invalid_spec",
      message: "The package spec is invalid",
      issues: [
        { path: "decks[0].notes[0].type", message: 'Unknown note type "basik". Use one of: basic, basic-reversed, type-in, cloze' },
      ],
    },
  });
});

test("validate summarizes a valid spec without writing anything", async () => {
  const directory = await specDirectory({
    decks: [{ name: "Spanish", notes: [{ type: "basic-reversed", fields: { front: "hablar", back: "to speak" } }] }],
  });

  const run = await runCli(["validate", "spec.json"], { cwd: directory });

  expect(run.exitCode).toBe(0);
  expect(JSON.parse(run.stdout)).toEqual({ valid: true, notes: 1, cards: 2, warnings: [] });
});
