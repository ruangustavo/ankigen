import { tmpdir } from "node:os";
import { expect, test } from "vitest";

import { runCli } from "../../../scripts/test-support/run-cli.ts";

test("schema prints the JSON Schema of a package spec", async () => {
  const run = await runCli(["schema"], { cwd: tmpdir() });
  const schema = JSON.parse(run.stdout);

  expect(run.exitCode).toBe(0);
  expect(schema.$schema).toBe("https://json-schema.org/draft/2020-12/schema");
  expect(schema.required).toEqual(["decks"]);
  expect(Object.keys(schema.properties)).toEqual(["noteTypes", "decks", "media"]);
});

test("note-types lists the built-in note types with their fields and cards", async () => {
  const run = await runCli(["note-types"], { cwd: tmpdir() });

  expect(run.exitCode).toBe(0);
  expect(JSON.parse(run.stdout)).toEqual({
    noteTypes: [
      { type: "basic", name: "Basic (ankigen)", fields: ["front", "back"], cards: ["Card 1"] },
      { type: "basic-reversed", name: "Basic and reversed card (ankigen)", fields: ["front", "back"], cards: ["Card 1", "Card 2"] },
      { type: "type-in", name: "Basic (type in the answer) (ankigen)", fields: ["front", "back"], cards: ["Card 1"] },
      { type: "cloze", name: "Cloze (ankigen)", fields: ["text", "backExtra"], cards: ["One per {{cN::...}} number"] },
    ],
  });
});

test("--help --format json describes every command and option for agents", async () => {
  const run = await runCli(["--help", "--format", "json"], { cwd: tmpdir() });
  const catalog = JSON.parse(run.stdout);

  expect(run.exitCode).toBe(0);
  expect(catalog.name).toBe("ankigen");
  expect(catalog.commands.map((command: { name: string }) => command.name)).toEqual([
    "build",
    "push",
    "validate",
    "schema",
    "note-types",
  ]);
  expect(catalog.commands[0]).toEqual({
    name: "build",
    description: "Build an .apkg from a package spec",
    arguments: [{ name: "spec", required: true, description: "path to a package spec JSON file, or - to read it from stdin" }],
    options: [{ flags: "-o, --output <path>", required: true, description: "where to write the .apkg" }],
  });
});

test("a usage error is reported in the requested format", async () => {
  const json = await runCli(["biuld"], { cwd: tmpdir() });
  const text = await runCli(["biuld", "--format", "text"], { cwd: tmpdir() });

  expect(json.exitCode).toBe(1);
  expect(JSON.parse(json.stderr)).toEqual({
    error: { code: "commander.unknownCommand", message: "unknown command 'biuld'\n(Did you mean build?)" },
  });
  expect(text.exitCode).toBe(1);
  expect(text.stderr).toBe("error: unknown command 'biuld'\n(Did you mean build?)\n");
});
