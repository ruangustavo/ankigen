import { strToU8, zipSync, type Zippable } from "fflate";

export type MediaFile = {
  readonly name: string;
  readonly data: Uint8Array;
};

export function buildArchive(collection: Uint8Array, media: readonly MediaFile[], now: Date): Uint8Array<ArrayBuffer> {
  const manifest = Object.fromEntries(media.map((file, index) => [String(index), file.name]));

  const entries: Zippable = {
    "collection.anki2": collection,
    media: strToU8(JSON.stringify(manifest)),
  };

  for (const [index, file] of media.entries()) {
    entries[String(index)] = [file.data, { level: 0 }];
  }

  return new Uint8Array(zipSync(entries, { mtime: now }));
}
