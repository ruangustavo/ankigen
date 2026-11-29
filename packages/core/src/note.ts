import { basicNoteType, type NoteType } from "./note-type.ts";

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

export function basic(fields: BasicFields, options: NoteOptions = {}): Note {
  return {
    noteType: basicNoteType,
    values: [fields.front, fields.back],
    tags: options.tags ?? [],
    key: options.key ?? null,
  };
}

export function cardOrdinals(note: Note): readonly number[] {
  return [...note.noteType.templates.keys()];
}
