import { buildArchive, type MediaFile } from "./apkg/archive.ts";
import { buildCollection } from "./apkg/collection.ts";
import type { WasmSource } from "./apkg/sql.ts";
import type { Deck } from "./deck.ts";
import type { Note } from "./note.ts";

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

export type AnkiPackage = {
  readonly decks: readonly Deck[];
  readonly media: readonly MediaFile[];
  readonly toBytes: (options?: ToBytesOptions) => Promise<Uint8Array>;
};

export function createPackage(input: PackageInput): AnkiPackage {
  const decks = input.decks.map((deck) => ({
    name: deck.name,
    description: deck.description ?? "",
    notes: deck.notes,
  }));

  const media = input.media ?? [];

  return {
    decks,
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
