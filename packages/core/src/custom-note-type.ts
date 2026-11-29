import { AnkigenError } from "./ankigen-error.ts";
import { noteOf, type Note, type NoteOptions } from "./note.ts";
import { defaultCss, noteTypeIssues, type CardTemplate, type NoteType } from "./note-type.ts";

export type NoteTypeDefinition<FieldName extends string> = {
  readonly name: string;
  readonly fields: readonly FieldName[];
  readonly templates: readonly CardTemplate[];
  readonly kind?: NoteType["kind"];
  readonly css?: string;
};

export type FieldValues<FieldName extends string> = { readonly [Name in FieldName]: string };

export type CustomNoteType<FieldName extends string> = NoteType & {
  readonly note: (fields: FieldValues<FieldName>, options?: NoteOptions) => Note;
};

export function noteType<const FieldName extends string>(
  definition: NoteTypeDefinition<FieldName>,
): CustomNoteType<FieldName> {
  const built: NoteType = {
    name: definition.name,
    kind: definition.kind ?? "standard",
    fields: definition.fields.map((field) => ({ key: field, label: field })),
    templates: definition.templates,
    css: definition.css ?? defaultCss,
  };

  const issues = noteTypeIssues(built);

  if (issues.length > 0) throw new AnkigenError(issues);

  return {
    ...built,
    note: (fields, options = {}) => noteOf(built, definition.fields.map((field) => fields[field]), options),
  };
}
