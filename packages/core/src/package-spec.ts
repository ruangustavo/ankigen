import { z } from "zod";

import { createPackage, type AnkiPackage } from "./anki-package.ts";
import { AnkigenError, prefixIssues, type SpecIssue } from "./ankigen-error.ts";
import type { MediaFile } from "./apkg/archive.ts";
import { noteOf, type Note } from "./note.ts";
import {
  basicNoteType,
  basicReversedNoteType,
  clozeNoteType,
  defaultCss,
  noteTypeIssues,
  typeInNoteType,
  type NoteType,
} from "./note-type.ts";

export const builtInNoteTypes = {
  basic: basicNoteType,
  "basic-reversed": basicReversedNoteType,
  "type-in": typeInNoteType,
  cloze: clozeNoteType,
} as const satisfies Readonly<Record<string, NoteType>>;

const builtInNames = Object.keys(builtInNoteTypes);

const noteSpec = z
  .object({
    type: z
      .string()
      .min(1)
      .describe(
        'Note type: "basic" (front, back), "basic-reversed" (front, back; one card each way), "type-in" (front, back; the answer is typed), "cloze" (text, backExtra; use {{c1::...}} deletions), or the name of a type in noteTypes',
      ),
    fields: z
      .record(z.string(), z.string())
      .describe("Field values keyed by field name. HTML is allowed. Missing fields are empty"),
    tags: z.array(z.string()).optional().describe("Anki tags. No spaces; use :: for hierarchy, e.g. spanish::verbs"),
    key: z
      .string()
      .optional()
      .describe("Stable identity for re-imports. Defaults to the note type plus the first field"),
  })
  .strict();

const deckSpec = z
  .object({
    name: z.string().min(1).describe('Deck name. Use "::" for subdecks, e.g. "Spanish::Verbs"'),
    description: z.string().optional(),
    notes: z.array(noteSpec),
  })
  .strict();

const noteTypeSpec = z
  .object({
    name: z.string().min(1),
    kind: z.enum(["standard", "cloze"]).optional().describe('"cloze" types make one card per {{cN::...}} number'),
    fields: z.array(z.string().min(1)).min(1).describe("Field names, in order. The first one identifies the note"),
    templates: z
      .array(
        z
          .object({
            name: z.string().min(1),
            front: z.string().describe("Question HTML, e.g. {{Word}}"),
            back: z.string().describe("Answer HTML, e.g. {{FrontSide}}<hr id=answer>{{Meaning}}"),
          })
          .strict(),
      )
      .min(1),
    css: z.string().optional(),
  })
  .strict();

const mediaSpec = z.union([
  z.object({ name: z.string().min(1), base64: z.string().describe("File contents, base64-encoded") }).strict(),
  z
    .object({
      path: z.string().min(1).describe("File path, resolved relative to the spec file (CLI) or absolute (MCP)"),
      name: z.string().min(1).optional().describe("Name used in fields. Defaults to the file name"),
    })
    .strict(),
]);

export const packageSpecSchema = z
  .object({
    noteTypes: z.array(noteTypeSpec).optional().describe("Custom note types, used by name in notes[].type"),
    decks: z.array(deckSpec).min(1),
    media: z
      .array(mediaSpec)
      .optional()
      .describe('Files referenced from fields, e.g. <img src="madrid.png"> or [sound:hola.mp3]'),
  })
  .strict();

export type PackageSpec = z.infer<typeof packageSpecSchema>;

type NoteSpec = z.infer<typeof noteSpec>;

type MediaSpec = z.infer<typeof mediaSpec>;

export type ReadMediaFile = (path: string) => Promise<Uint8Array>;

export type SpecOptions = {
  readonly readMediaFile?: ReadMediaFile;
};

export type SpecResult =
  | { readonly ok: true; readonly package: AnkiPackage }
  | { readonly ok: false; readonly issues: readonly SpecIssue[] };

function formatPath(path: readonly PropertyKey[]): string {
  return path.reduce<string>((formatted, segment) => {
    if (Number.isInteger(segment)) return `${formatted}[${String(segment)}]`;

    return formatted === "" ? String(segment) : `${formatted}.${String(segment)}`;
  }, "");
}

type CustomNoteTypes = {
  readonly types: ReadonlyMap<string, NoteType>;
  readonly issues: readonly SpecIssue[];
};

function customNoteTypes(spec: PackageSpec): CustomNoteTypes {
  const types = new Map<string, NoteType>();
  const issues: SpecIssue[] = [];

  for (const [index, definition] of (spec.noteTypes ?? []).entries()) {
    const path = `noteTypes[${String(index)}]`;

    const noteType: NoteType = {
      name: definition.name,
      kind: definition.kind ?? "standard",
      fields: definition.fields.map((field) => ({ key: field, label: field })),
      templates: definition.templates,
      css: definition.css ?? defaultCss,
    };

    if (builtInNames.includes(definition.name) || types.has(definition.name)) {
      issues.push({ path: `${path}.name`, message: `The note type name "${definition.name}" is already taken` });
      continue;
    }

    issues.push(...prefixIssues(path, noteTypeIssues(noteType)));
    types.set(definition.name, noteType);
  }

  return { types, issues };
}

function noteFromSpec(
  note: NoteSpec,
  path: string,
  noteTypes: ReadonlyMap<string, NoteType>,
): { readonly note: Note } | { readonly issues: readonly SpecIssue[] } {
  const noteType = noteTypes.get(note.type);

  if (noteType === undefined) {
    return {
      issues: [
        { path: `${path}.type`, message: `Unknown note type "${note.type}". Use one of: ${[...noteTypes.keys()].join(", ")}` },
      ],
    };
  }

  const fieldKeys = noteType.fields.map((field) => field.key);

  const unknownFieldIssues = Object.keys(note.fields).flatMap((field) =>
    fieldKeys.includes(field)
      ? []
      : [
          {
            path: `${path}.fields.${field}`,
            message: `Unknown field "${field}" for note type "${note.type}". Fields: ${fieldKeys.join(", ")}`,
          },
        ],
  );

  if (unknownFieldIssues.length > 0) return { issues: unknownFieldIssues };

  return {
    note: noteOf(
      noteType,
      fieldKeys.map((field) => note.fields[field] ?? ""),
      { tags: note.tags, key: note.key },
    ),
  };
}

function bytesFromBase64(base64: string): Uint8Array {
  return Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
}

function fileNameOf(path: string): string {
  return path.split(/[\\/]/u).at(-1) ?? path;
}

async function mediaFromSpec(media: MediaSpec, path: string, options: SpecOptions): Promise<MediaFile | SpecIssue> {
  if ("base64" in media) return { name: media.name, data: bytesFromBase64(media.base64) };

  if (options.readMediaFile === undefined) {
    return { path: `${path}.path`, message: "Media paths need file access (CLI or MCP). Embed the file with base64 instead" };
  }

  try {
    return { name: media.name ?? fileNameOf(media.path), data: await options.readMediaFile(media.path) };
  } catch (error) {
    return { path: `${path}.path`, message: `Cannot read "${media.path}": ${error instanceof Error ? error.message : String(error)}` };
  }
}

function isIssue(value: MediaFile | SpecIssue): value is SpecIssue {
  return "message" in value;
}

export async function packageFromSpec(spec: PackageSpec, options: SpecOptions = {}): Promise<SpecResult> {
  const custom = customNoteTypes(spec);
  const noteTypes = new Map<string, NoteType>([...Object.entries(builtInNoteTypes), ...custom.types]);
  const issues: SpecIssue[] = [...custom.issues];

  const decks = spec.decks.map((deck, deckIndex) => ({
    name: deck.name,
    description: deck.description ?? "",
    notes: deck.notes.flatMap((note, noteIndex) => {
      const built = noteFromSpec(note, `decks[${String(deckIndex)}].notes[${String(noteIndex)}]`, noteTypes);

      if ("issues" in built) {
        issues.push(...built.issues);

        return [];
      }

      return [built.note];
    }),
  }));

  const media = await Promise.all((spec.media ?? []).map((file, index) => mediaFromSpec(file, `media[${String(index)}]`, options)));

  issues.push(...media.flatMap((file) => (isIssue(file) ? [file] : [])));

  if (issues.length > 0) return { ok: false, issues };

  try {
    return { ok: true, package: createPackage({ decks, media: media.flatMap((file) => (isIssue(file) ? [] : [file])) }) };
  } catch (error) {
    if (error instanceof AnkigenError) return { ok: false, issues: error.issues };
    throw error;
  }
}

export async function parsePackageSpec(json: string, options: SpecOptions = {}): Promise<SpecResult> {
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

  return packageFromSpec(parsed.data, options);
}

export type PackageSpecJsonSchema = z.core.JSONSchema.BaseSchema;

export function packageSpecJsonSchema(): PackageSpecJsonSchema {
  return z.toJSONSchema(packageSpecSchema, { io: "input" });
}

export type NoteTypeDescription = {
  readonly type: string;
  readonly name: string;
  readonly fields: readonly string[];
  readonly cards: readonly string[];
};

const clozeCardsDescription = "One per {{cN::...}} number";

export function describeBuiltInNoteTypes(): readonly NoteTypeDescription[] {
  return Object.entries(builtInNoteTypes).map(([type, noteType]) => ({
    type,
    name: noteType.name,
    fields: noteType.fields.map((field) => field.key),
    cards: noteType.kind === "cloze" ? [clozeCardsDescription] : noteType.templates.map((template) => template.name),
  }));
}
