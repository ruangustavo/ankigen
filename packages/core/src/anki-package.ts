import { buildArchive, type MediaFile } from "./apkg/archive.ts";
import { buildCollection } from "./apkg/collection.ts";
import type { WasmSource } from "./apkg/sql.ts";
import type { Deck } from "./deck.ts";
import { cardOrdinals, type Note } from "./note.ts";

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
  readonly media: readonly MediaFile[];
  readonly toBytes: (options?: ToBytesOptions) => Promise<Uint8Array<ArrayBuffer>>;
};

export function createPackage(input: PackageInput): AnkiPackage {
  const decks = input.decks.map((deck) => ({
    name: deck.name,
    description: deck.description ?? "",
    notes: deck.notes,
  }));

  const media = input.media ?? [];
  const notes = decks.flatMap((deck) => deck.notes);
  const summary = { notes: notes.length, cards: notes.flatMap(cardOrdinals).length };

  return {
    decks,
    summary,
    media,
    async toBytes(options = {}) {
      const collection = await buildCollection(decks, {
        now: options.now ?? new Date(),
        wasm: options.wasm ?? null,
      });

      return buildArchive(collection, media);
    },
  };
}
