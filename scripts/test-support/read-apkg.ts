import { unzipSync, strFromU8 } from "fflate";
import initSqlJs from "sql.js/dist/sql-wasm-inline.js";
import type { Database, SqlValue } from "sql.js";
import { z } from "zod";

const fieldSeparator = "\u001f";

const modelsColumn = z.record(
  z.string(),
  z.object({
    name: z.string(),
    type: z.number(),
    flds: z.array(z.object({ name: z.string(), ord: z.number() })),
    tmpls: z.array(z.object({ name: z.string(), ord: z.number(), qfmt: z.string(), afmt: z.string() })),
  }),
);

const decksColumn = z.record(z.string(), z.object({ name: z.string(), id: z.number() }));

const mediaManifest = z.record(z.string(), z.string());

export type ApkgNote = {
  readonly guid: string;
  readonly noteType: string;
  readonly fields: readonly string[];
  readonly tags: readonly string[];
};

export type ApkgCard = {
  readonly deck: string;
  readonly ord: number;
  readonly firstField: string;
};

export type Apkg = {
  readonly notes: readonly ApkgNote[];
  readonly cards: readonly ApkgCard[];
  readonly deckNames: readonly string[];
  readonly noteTypes: z.infer<typeof modelsColumn>;
  readonly media: ReadonlyMap<string, Uint8Array>;
};

function rows(database: Database, sql: string): SqlValue[][] {
  return database.exec(sql)[0]?.values ?? [];
}

function textAt(row: readonly SqlValue[], index: number): string {
  return z.string().parse(row[index]);
}

function numberAt(row: readonly SqlValue[], index: number): number {
  return z.number().parse(row[index]);
}

function splitTags(tags: string): string[] {
  return tags.split(" ").filter((tag) => tag.length > 0);
}

export async function readApkg(bytes: Uint8Array): Promise<Apkg> {
  const files = unzipSync(bytes);
  const collectionFile = files["collection.anki2"];
  const manifestFile = files["media"];

  if (collectionFile === undefined || manifestFile === undefined) {
    throw new Error(`apkg is missing collection.anki2 or media; found ${Object.keys(files).join(", ")}`);
  }

  const SQL = await initSqlJs();
  const database = new SQL.Database(collectionFile);
  const [colRow] = rows(database, "SELECT models, decks FROM col");

  if (colRow === undefined) {
    throw new Error("apkg has no col row");
  }

  const noteTypes = modelsColumn.parse(JSON.parse(textAt(colRow, 0)));
  const decks = decksColumn.parse(JSON.parse(textAt(colRow, 1)));
  const deckNameById = new Map(Object.values(decks).map((deck) => [deck.id, deck.name]));

  const notes = rows(database, "SELECT guid, mid, flds, tags FROM notes ORDER BY id").map((row) => ({
    guid: textAt(row, 0),
    noteType: noteTypes[String(numberAt(row, 1))]?.name ?? "<unknown note type>",
    fields: textAt(row, 2).split(fieldSeparator),
    tags: splitTags(textAt(row, 3)),
  }));

  const cards = rows(
    database,
    "SELECT cards.did, cards.ord, notes.flds FROM cards JOIN notes ON notes.id = cards.nid ORDER BY cards.id",
  ).map((row) => ({
    deck: deckNameById.get(numberAt(row, 0)) ?? "<unknown deck>",
    ord: numberAt(row, 1),
    firstField: textAt(row, 2).split(fieldSeparator)[0] ?? "",
  }));

  const manifest = mediaManifest.parse(JSON.parse(strFromU8(manifestFile)));

  const media = new Map(
    Object.entries(manifest).map(([entryName, fileName]) => [fileName, files[entryName] ?? new Uint8Array()]),
  );

  database.close();

  return { notes, cards, deckNames: [...deckNameById.values()], noteTypes, media };
}
