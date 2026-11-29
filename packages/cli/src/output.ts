import { determineAgent } from "@vercel/detect-agent";
import type { BuildReport, NoteTypeDescription, PackageSpecJsonSchema, PackageSummary, PushReport } from "ankigen";
import pc from "picocolors";

import type { HelpCatalog } from "./help-catalog.ts";

export const outputFormats = ["text", "json"] as const;

export type OutputFormat = (typeof outputFormats)[number];

export type CliFailure = {
  readonly code: string;
  readonly message: string;
  readonly issues?: readonly { readonly path: string; readonly message: string }[];
};

function explicitFormat(argv: readonly string[]): OutputFormat | null {
  const flagIndex = argv.findIndex((arg) => arg === "--format" || arg.startsWith("--format="));
  const flag = argv[flagIndex];

  if (flag === undefined) return null;

  const value = flag.includes("=") ? flag.slice(flag.indexOf("=") + 1) : argv[flagIndex + 1];

  return outputFormats.find((format) => format === value) ?? null;
}

export async function resolveFormat(argv: readonly string[]): Promise<OutputFormat> {
  const explicit = explicitFormat(argv);

  if (explicit !== null) return explicit;

  if (!process.stdout.isTTY) return "json";

  const { isAgent } = await determineAgent();

  return isAgent ? "json" : "text";
}

export type ValidationReport = PackageSummary & {
  readonly valid: true;
  readonly warnings: readonly string[];
};

export type NoteTypeCatalog = {
  readonly noteTypes: readonly NoteTypeDescription[];
};

export type CliReport = BuildReport | PushReport | ValidationReport | NoteTypeCatalog | PackageSpecJsonSchema | HelpCatalog;

export function printJson(value: CliReport): void {
  process.stdout.write(`${JSON.stringify(value, null, 2)}\n`);
}

export function printFailure(format: OutputFormat, failure: CliFailure): void {
  if (format === "json") {
    process.stderr.write(`${JSON.stringify({ error: failure }, null, 2)}\n`);

    return;
  }

  const issueLines = (failure.issues ?? []).map((issue) => `  ${pc.dim(issue.path || "(root)")} ${issue.message}`);

  process.stderr.write(`${[pc.red(`error: ${failure.message}`), ...issueLines].join("\n")}\n`);
}

export function plural(count: number, noun: string): string {
  return `${String(count)} ${noun}${count === 1 ? "" : "s"}`;
}

export function printWarnings(warnings: readonly string[]): void {
  for (const warning of warnings) process.stderr.write(`${pc.yellow("warning:")} ${warning}\n`);
}
