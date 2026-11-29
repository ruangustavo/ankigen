import type { Deck } from "../deck.ts";
import { cardOrdinals, identityOf } from "../note.ts";
import type { NoteType } from "../note-type.ts";
import { sha1Hex, stableGuid, stableId } from "../stable-id.ts";
import { stripHtml } from "./html.ts";
import {
  collectionConfig,
  collectionSchemaSql,
  collectionSchemaVersion,
  deckConfigs,
  defaultDeckConfigId,
  defaultDeckId,
  latexPostamble,
  latexPreamble,
} from "./schema.ts";
import { loadSql } from "./sql.ts";
import type { WasmSource } from "./wasm-source.ts";

const fieldSeparator = "\u001f";
const unsyncedUsn = -1;
const newCardType = 0;
const csumHexLength = 8;

type DeckEntry = {
  readonly id: number;
  readonly name: string;
  readonly description: string;
};

function secondsOf(now: Date): number {
  return Math.floor(now.getTime() / 1000);
}

async function modelIdOf(noteType: NoteType): Promise<number> {
  return stableId(`note-type:${noteType.name}`);
}

async function deckEntryOf(deck: Deck): Promise<DeckEntry> {
  return { id: await stableId(`deck:${deck.name}`), name: deck.name, description: deck.description };
}

function deckJson(entry: DeckEntry, modifiedAt: number) {
  return {
    id: entry.id,
    name: entry.name,
    desc: entry.description,
    mod: modifiedAt,
    usn: unsyncedUsn,
    conf: defaultDeckConfigId,
    dyn: 0,
    collapsed: false,
    browserCollapsed: false,
    extendNew: 10,
    extendRev: 50,
    newToday: [0, 0],
    revToday: [0, 0],
    lrnToday: [0, 0],
    timeToday: [0, 0],
  };
}

function modelJson(noteType: NoteType, modelId: number, modifiedAt: number) {
  return {
    id: modelId,
    name: noteType.name,
    type: noteType.kind === "cloze" ? 1 : 0,
    mod: modifiedAt,
    usn: unsyncedUsn,
    sortf: 0,
    did: defaultDeckId,
    css: noteType.css,
    latexPre: latexPreamble,
    latexPost: latexPostamble,
    tags: [],
    vers: [],
    req: noteType.templates.map((_template, ord) => [ord, "any", [0]]),
    flds: noteType.fields.map((field, ord) => ({
      name: field.label,
      ord,
      sticky: false,
      rtl: false,
      font: "Arial",
      size: 20,
      media: [],
    })),
    tmpls: noteType.templates.map((template, ord) => ({
      name: template.name,
      ord,
      qfmt: template.front,
      afmt: template.back,
      bqfmt: "",
      bafmt: "",
      did: null,
    })),
  };
}

function tagsColumn(tags: readonly string[]): string {
  return tags.length === 0 ? "" : ` ${tags.join(" ")} `;
}

export type CollectionOptions = {
  readonly now: Date;
  readonly wasm: WasmSource | null;
};

export async function buildCollection(decks: readonly Deck[], options: CollectionOptions): Promise<Uint8Array> {
  const SQL = await loadSql(options.wasm);
  const database = new SQL.Database();
  const modifiedAt = secondsOf(options.now);
  const firstId = options.now.getTime();
  const deckEntries = await Promise.all(decks.map(deckEntryOf));
  const modelIds = new Map<NoteType, number>();

  for (const note of decks.flatMap((deck) => deck.notes)) {
    if (!modelIds.has(note.noteType)) modelIds.set(note.noteType, await modelIdOf(note.noteType));
  }

  database.run(collectionSchemaSql);

  const decksColumn = Object.fromEntries([
    [defaultDeckId, deckJson({ id: defaultDeckId, name: "Default", description: "" }, modifiedAt)],
    ...deckEntries.map((entry) => [entry.id, deckJson(entry, modifiedAt)]),
  ]);

  const modelsColumn = Object.fromEntries(
    [...modelIds].map(([noteType, modelId]) => [modelId, modelJson(noteType, modelId, modifiedAt)]),
  );

  database.run("INSERT INTO col VALUES (1, ?, ?, ?, ?, 0, 0, 0, ?, ?, ?, ?, '{}')", [
    modifiedAt,
    firstId,
    firstId,
    collectionSchemaVersion,
    JSON.stringify(collectionConfig),
    JSON.stringify(modelsColumn),
    JSON.stringify(decksColumn),
    JSON.stringify(deckConfigs),
  ]);

  database.run("BEGIN");

  const insertNote = database.prepare("INSERT INTO notes VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, '')");
  const insertCard = database.prepare("INSERT INTO cards VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, 0, 0, 0, 0, 0, 0, 0, 0, '')");

  let noteId = firstId;
  let cardId = firstId;
  let due = 0;

  for (const [deckIndex, deck] of decks.entries()) {
    const deckId = deckEntries[deckIndex]?.id ?? defaultDeckId;

    for (const note of deck.notes) {
      noteId += 1;
      const sortField = stripHtml(note.values[0] ?? "");
      const checksum = Number.parseInt((await sha1Hex(sortField)).slice(0, csumHexLength), 16);

      insertNote.run([
        noteId,
        await stableGuid(identityOf(note)),
        modelIds.get(note.noteType) ?? 0,
        modifiedAt,
        unsyncedUsn,
        tagsColumn(note.tags),
        note.values.join(fieldSeparator),
        sortField,
        checksum,
      ]);

      for (const ord of cardOrdinals(note)) {
        cardId += 1;
        due += 1;
        insertCard.run([
          cardId,
          noteId,
          deckId,
          ord,
          modifiedAt,
          unsyncedUsn,
          newCardType,
          due,
        ]);
      }
    }
  }

  insertNote.free();
  insertCard.free();
  database.run("COMMIT");

  const bytes = database.export();
  database.close();

  return bytes;
}
