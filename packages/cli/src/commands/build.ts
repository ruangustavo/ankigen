import { resolve } from "node:path";

import { Command } from "@commander-js/extra-typings";
import { toFile } from "ankigen/node";
import pc from "picocolors";

import { plural, printFailure, printJson, printWarnings, type OutputFormat } from "../output.ts";
import { loadSpec } from "../spec-input.ts";

export function buildCommand(format: OutputFormat) {
  return new Command("build")
    .description("Build an .apkg from a package spec")
    .argument("<spec>", "path to a package spec JSON file, or - to read it from stdin")
    .requiredOption("-o, --output <path>", "where to write the .apkg")
    .action(async (specPath, options) => {
      const result = await loadSpec(specPath);

      if (!result.ok) {
        printFailure(format, { code: "invalid_spec", message: "The package spec is invalid", issues: result.issues });
        process.exitCode = 1;

        return;
      }

      const path = resolve(options.output);

      await toFile(result.package, path);

      const report = { path, ...result.package.summary, warnings: result.package.warnings };

      if (format === "json") {
        printJson(report);

        return;
      }

      process.stdout.write(`${pc.green("✔")} Wrote ${path} (${plural(report.notes, "note")}, ${plural(report.cards, "card")})\n`);
      printWarnings(report.warnings);
    });
}
