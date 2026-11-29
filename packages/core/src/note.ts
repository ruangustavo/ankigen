import {
  basicNoteType,
  basicReversedNoteType,
  clozeNoteType,
  referencedFields,
  typeInNoteType,
  type NoteType,
} from "./note-type.ts";

const clozeNumberPattern = /\{\{c(\d+)::/gu;

export type NoteOptions = {
  readonly tags?: readonly string[] | undefined;
  readonly key?: string | undefined;
};

export type Note = {
  readonly noteType: NoteType;
  readonly values: readonly string[];
  readonly tags: readonly string[];
  readonly key: string | null;
};

export type BasicFields = {
  readonly front: string;
  readonly back: string;
};

export function noteOf(noteType: NoteType, values: readonly string[], options: NoteOptions): Note {
  return { noteType, values, tags: options.tags ?? [], key: options.key ?? null };
}

export function basic(fields: BasicFields, options: NoteOptions = {}): Note {
  return noteOf(basicNoteType, [fields.front, fields.back], options);
}

export function basicReversed(fields: BasicFields, options: NoteOptions = {}): Note {
  return noteOf(basicReversedNoteType, [fields.front, fields.back], options);
}

export function typeIn(fields: BasicFields, options: NoteOptions = {}): Note {
  return noteOf(typeInNoteType, [fields.front, fields.back], options);
}

export type ClozeFields = {
  readonly text: string;
  readonly backExtra?: string;
};

export function cloze(fields: ClozeFields, options: NoteOptions = {}): Note {
  return noteOf(clozeNoteType, [fields.text, fields.backExtra ?? ""], options);
}

function clozeOrdinals(values: readonly string[]): readonly number[] {
  const clozeNumbers = values.flatMap((value) => [...value.matchAll(clozeNumberPattern)].map((match) => Number(match[1])));

  return [...new Set(clozeNumbers)].filter((clozeNumber) => clozeNumber > 0).sort((left, right) => left - right).map((clozeNumber) => clozeNumber - 1);
}

function standardOrdinals(note: Note): readonly number[] {
  const valueByLabel = new Map(note.noteType.fields.map((field, index) => [field.label, note.values[index] ?? ""]));

  return note.noteType.templates.flatMap((template, ord) =>
    referencedFields(template.front).some((field) => (valueByLabel.get(field) ?? "").trim() !== "") ? [ord] : [],
  );
}

export function cardOrdinals(note: Note): readonly number[] {
  return note.noteType.kind === "cloze" ? clozeOrdinals(note.values) : standardOrdinals(note);
}

const identitySeparator = "\u001f";

export function identityOf(note: Note): string {
  return note.key ?? `${note.noteType.name}${identitySeparator}${note.values[0] ?? ""}`;
}

export function describeIdentity(note: Note): string {
  return note.key === null
    ? `note type "${note.noteType.name}", first field "${note.values[0] ?? ""}"`
    : `key "${note.key}"`;
}
