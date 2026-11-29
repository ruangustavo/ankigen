import { Command } from "@commander-js/extra-typings";
import { describeBuiltInNoteTypes, packageSpecJsonSchema } from "ankigen";
import pc from "picocolors";

import { printJson, type OutputFormat } from "../output.ts";

export function schemaCommand() {
  return new Command("schema")
    .description("Print the JSON Schema of a package spec")
    .action(() => printJson(packageSpecJsonSchema()));
}

export function noteTypesCommand(format: OutputFormat) {
  return new Command("note-types").description("List the built-in note types and their fields").action(() => {
    const noteTypes = describeBuiltInNoteTypes();

    if (format === "json") {
      printJson({ noteTypes });

      return;
    }

    for (const noteType of noteTypes) {
      process.stdout.write(
        `${pc.bold(noteType.type)}  fields: ${noteType.fields.join(", ")}  ${pc.dim(`cards: ${noteType.cards.join(", ")}`)}\n`,
      );
    }
  });
}
