import { Command, CommanderError, Option } from "@commander-js/extra-typings";

import { buildCommand } from "./commands/build.ts";
import { outputFormats, printFailure, resolveFormat } from "./output.ts";

const format = await resolveFormat(process.argv.slice(2));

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
  .addCommand(buildCommand(format));

try {
  await program.parseAsync();
} catch (error) {
  if (!(error instanceof CommanderError)) throw error;

  if (error.exitCode !== 0 && format === "json") {
    printFailure(format, { code: error.code, message: error.message.replace(/^error: /u, "") });
  }

  process.exitCode = error.exitCode;
}
