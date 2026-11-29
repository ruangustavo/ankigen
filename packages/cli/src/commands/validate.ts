import { Command } from "@commander-js/extra-typings";
import pc from "picocolors";

import { plural, printFailure, printJson, printWarnings, type OutputFormat } from "../output.ts";
import { loadSpec } from "../spec-input.ts";

export function validateCommand(format: OutputFormat) {
  return new Command("validate")
    .description("Check a package spec without writing an .apkg")
    .argument("<spec>", "path to a package spec JSON file, or - to read it from stdin")
    .action(async (specPath) => {
      const result = await loadSpec(specPath);

      if (!result.ok) {
        printFailure(format, { code: "invalid_spec", message: "The package spec is invalid", issues: result.issues });
        process.exitCode = 1;

        return;
      }

      const report = { valid: true as const, ...result.package.summary, warnings: result.package.warnings };

      if (format === "json") {
        printJson(report);

        return;
      }

      process.stdout.write(`${pc.green("✔")} Valid (${plural(report.notes, "note")}, ${plural(report.cards, "card")})\n`);
      printWarnings(report.warnings);
    });
}
