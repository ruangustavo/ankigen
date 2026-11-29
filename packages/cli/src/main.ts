import { Command, CommanderError, Option } from "@commander-js/extra-typings";

import { buildCommand } from "./commands/build.ts";
import { noteTypesCommand, schemaCommand } from "./commands/discovery.ts";
import { pushCommand } from "./commands/push.ts";
import { validateCommand } from "./commands/validate.ts";
import { helpCatalog } from "./help-catalog.ts";
import { outputFormats, printFailure, printJson, resolveFormat } from "./output.ts";

const args = process.argv.slice(2);
const format = await resolveFormat(args);
const wantsHelp = args.includes("--help") || args.includes("-h");

const program = new Command("ankigen")
  .description("Generate Anki decks (.apkg) from JSON package specs")
  .addOption(new Option("--format <format>", "output format").choices(outputFormats))
  .showSuggestionAfterError()
  .exitOverride()
  .configureOutput({
    outputError: (message, write) => {
      if (format === "text") write(message);
    },
  })
  .addCommand(buildCommand(format))
  .addCommand(pushCommand(format))
  .addCommand(validateCommand(format))
  .addCommand(schemaCommand())
  .addCommand(noteTypesCommand(format));

if (wantsHelp && format === "json") {
  printJson(helpCatalog(program));
  process.exit(0);
}

try {
  await program.parseAsync();
} catch (error) {
  if (!(error instanceof CommanderError)) throw error;

  if (error.exitCode !== 0 && format === "json") {
    printFailure(format, { code: error.code, message: error.message.replace(/^error: /u, "") });
  }

  process.exitCode = error.exitCode;
}
