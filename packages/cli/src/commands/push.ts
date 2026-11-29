import { Command } from "@commander-js/extra-typings";
import { defaultAnkiConnectUrl, describeAnkiConnectFailure, type AnkiConnectFailure } from "ankigen";
import { toAnki } from "ankigen/node";
import pc from "picocolors";

import { plural, printFailure, printJson, printWarnings, type OutputFormat } from "../output.ts";
import { loadSpec } from "../spec-input.ts";

function failureCode(failure: AnkiConnectFailure): string {
  return failure.kind === "rejected" ? "anki_rejected" : "anki_unreachable";
}

export function pushCommand(format: OutputFormat) {
  return new Command("push")
    .description("Send the deck a package spec describes to the running Anki, through the AnkiConnect add-on")
    .argument("<spec>", "path to a package spec JSON file, or - to read it from stdin")
    .option("--anki-url <url>", "AnkiConnect address", defaultAnkiConnectUrl)
    .action(async (specPath, options) => {
      const result = await loadSpec(specPath);

      if (!result.ok) {
        printFailure(format, { code: "invalid_spec", message: "The package spec is invalid", issues: result.issues });
        process.exitCode = 1;

        return;
      }

      const pushed = await toAnki(result.package, { url: options.ankiUrl });

      if (!pushed.ok) {
        printFailure(format, { code: failureCode(pushed.failure), message: describeAnkiConnectFailure(pushed.failure) });
        process.exitCode = 1;

        return;
      }

      if (format === "json") {
        printJson(pushed.report);

        return;
      }

      process.stdout.write(`${pc.green("✔")} Sent to Anki (${plural(pushed.report.notes, "note")}, ${plural(pushed.report.cards, "card")})\n`);
      printWarnings(pushed.report.warnings);
    });
}
