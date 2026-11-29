import { buildArchive, type MediaFile } from "./apkg/archive.ts";
import { buildCollection } from "./apkg/collection.ts";
import type { WasmSource } from "./apkg/wasm-source.ts";
import type { Deck } from "./deck.ts";
import { missingMediaWarnings } from "./media.ts";
import { AnkigenError, type SpecIssue } from "./ankigen-error.ts";
import { cardOrdinals, describeIdentity, identityOf, type Note } from "./note.ts";

export type DeckInput = {
  readonly name: string;
  readonly description?: string;
  readonly notes: readonly Note[];
};

export type PackageInput = {
  readonly decks: readonly DeckInput[];
  readonly media?: readonly MediaFile[];
};

export type ToBytesOptions = {
  readonly now?: Date;
  readonly wasm?: WasmSource;
};

export type PackageSummary = {
  readonly notes: number;
  readonly cards: number;
};

export type BuildReport = PackageSummary & {
  readonly path: string;
  readonly warnings: readonly string[];
};

export type AnkiPackage = {
  readonly decks: readonly Deck[];
  readonly summary: PackageSummary;
  readonly warnings: readonly string[];
  readonly media: readonly MediaFile[];
  readonly toBytes: (options?: ToBytesOptions) => Promise<Uint8Array<ArrayBuffer>>;
};

function noCardHint(note: Note): string {
  return note.noteType.kind === "cloze"
    ? `add a cloze deletion such as {{c1::answer}} to ${note.noteType.fields[0]?.label ?? "the text field"}`
    : "fill in a field that a card template shows on its front";
}

function cardlessNoteIssues(decks: readonly Deck[]): readonly SpecIssue[] {
  return decks.flatMap((deck, deckIndex) =>
    deck.notes.flatMap((note, noteIndex) =>
      cardOrdinals(note).length > 0
        ? []
        : [{ path: `decks[${String(deckIndex)}].notes[${String(noteIndex)}]`, message: `Makes no cards: ${noCardHint(note)}` }],
    ),
  );
}

const whitespacePattern = /\s+/gu;

function tagIssues(decks: readonly Deck[]): readonly SpecIssue[] {
  return decks.flatMap((deck, deckIndex) =>
    deck.notes.flatMap((note, noteIndex) =>
      note.tags.flatMap((tag, tagIndex) => {
        const words = tag.trim().split(whitespacePattern);

        return words.length > 1
          ? [
              {
                path: `decks[${String(deckIndex)}].notes[${String(noteIndex)}].tags[${String(tagIndex)}]`,
                message: `Tags cannot contain spaces: "${tag}". Use "${words.join("_")}", or "${words.join("::")}" for a hierarchy`,
              },
            ]
          : [];
      }),
    ),
  );
}

function duplicateIdentityIssues(decks: readonly Deck[]): readonly SpecIssue[] {
  const firstPathByIdentity = new Map<string, string>();
  const issues: SpecIssue[] = [];

  for (const [deckIndex, deck] of decks.entries()) {
    for (const [noteIndex, note] of deck.notes.entries()) {
      const path = `decks[${String(deckIndex)}].notes[${String(noteIndex)}]`;
      const identity = identityOf(note);
      const firstPath = firstPathByIdentity.get(identity);

      if (firstPath === undefined) {
        firstPathByIdentity.set(identity, path);
        continue;
      }

      issues.push({
        path,
        message: `Same identity as ${firstPath} (${describeIdentity(note)}), so Anki would treat them as one note. Give one of them a distinct key.`,
      });
    }
  }

  return issues;
}

export function createPackage(input: PackageInput): AnkiPackage {
  const decks = input.decks.map((deck) => ({
    name: deck.name,
    description: deck.description ?? "",
    notes: deck.notes,
  }));

  const issues = [...cardlessNoteIssues(decks), ...tagIssues(decks), ...duplicateIdentityIssues(decks)];

  if (issues.length > 0) throw new AnkigenError(issues);

  const media = input.media ?? [];
  const notes = decks.flatMap((deck) => deck.notes);
  const summary = { notes: notes.length, cards: notes.flatMap(cardOrdinals).length };

  return {
    decks,
    summary,
    warnings: missingMediaWarnings(decks, media),
    media,
    async toBytes(options = {}) {
      const now = options.now ?? new Date();
      const collection = await buildCollection(decks, { now, wasm: options.wasm ?? null });

      return buildArchive(collection, media, now);
    },
  };
}
