export { createPackage } from "./anki-package.ts";

export type { AnkiPackage, DeckInput, PackageInput, ToBytesOptions } from "./anki-package.ts";

export type { MediaFile } from "./apkg/archive.ts";

export type { WasmSource } from "./apkg/wasm-source.ts";

export type { Deck } from "./deck.ts";

export { basic, basicReversed, cloze, typeIn } from "./note.ts";

export type { BasicFields, ClozeFields, Note, NoteOptions } from "./note.ts";

export type { CardTemplate, NoteField, NoteType } from "./note-type.ts";

export {
  builtInNoteTypes,
  describeBuiltInNoteTypes,
  packageFromSpec,
  packageSpecJsonSchema,
  packageSpecSchema,
  parsePackageSpec,
} from "./package-spec.ts";

export type {
  NoteTypeDescription,
  PackageSpec,
  PackageSpecJsonSchema,
  ReadMediaFile,
  SpecOptions,
  SpecResult,
} from "./package-spec.ts";

export { AnkigenError } from "./ankigen-error.ts";

export type { SpecIssue } from "./ankigen-error.ts";

export type { BuildReport, PackageSummary } from "./anki-package.ts";

export { noteType } from "./custom-note-type.ts";

export type { CustomNoteType, FieldValues, NoteTypeDefinition } from "./custom-note-type.ts";

export { defaultAnkiConnectUrl, describeAnkiConnectFailure } from "./anki-connect.ts";

export type { AnkiConnectFailure, AnkiConnectOptions, PushReport, PushResult } from "./anki-connect.ts";
