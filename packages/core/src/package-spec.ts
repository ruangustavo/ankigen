import { z } from "zod";

import { createPackage, type AnkiPackage } from "./anki-package.ts";
import { basic } from "./note.ts";

const noteOptionsSpec = {
  tags: z.array(z.string()).optional().describe("Anki tags, without spaces"),
  key: z
    .string()
    .optional()
    .describe("Stable identity for re-imports. Defaults to the note type plus the first field"),
};

const basicNoteSpec = z
  .object({
    type: z.literal("basic"),
    fields: z.object({ front: z.string(), back: z.string() }).strict(),
    ...noteOptionsSpec,
  })
  .strict();

const deckSpec = z
  .object({
    name: z.string().min(1).describe('Deck name. Use "::" for subdecks, e.g. "Spanish::Verbs"'),
    description: z.string().optional(),
    notes: z.array(basicNoteSpec),
  })
  .strict();

export const packageSpecSchema = z
  .object({
    decks: z.array(deckSpec).min(1),
  })
  .strict();

export type PackageSpec = z.infer<typeof packageSpecSchema>;

export type SpecIssue = {
  readonly path: string;
  readonly message: string;
};

export type SpecResult = { readonly ok: true; readonly package: AnkiPackage } | { readonly ok: false; readonly issues: readonly SpecIssue[] };

function formatPath(path: readonly PropertyKey[]): string {
  return path.reduce<string>(
    (formatted, segment) =>
      Number.isInteger(segment) ? `${formatted}[${String(segment)}]` : formatted === "" ? String(segment) : `${formatted}.${String(segment)}`,
    "",
  );
}

export function packageFromSpec(spec: PackageSpec): SpecResult {
  const pkg = createPackage({
    decks: spec.decks.map((deck) => ({
      name: deck.name,
      description: deck.description ?? "",
      notes: deck.notes.map((note) => basic(note.fields, { tags: note.tags, key: note.key })),
    })),
  });

  return { ok: true, package: pkg };
}

export function parsePackageSpec(json: string): SpecResult {
  let raw: ReturnType<typeof JSON.parse>;

  try {
    raw = JSON.parse(json);
  } catch (error) {
    return { ok: false, issues: [{ path: "", message: `Invalid JSON: ${error instanceof Error ? error.message : String(error)}` }] };
  }

  const parsed = packageSpecSchema.safeParse(raw);

  if (!parsed.success) {
    return {
      ok: false,
      issues: parsed.error.issues.map((issue) => ({ path: formatPath(issue.path), message: issue.message })),
    };
  }

  return packageFromSpec(parsed.data);
}
