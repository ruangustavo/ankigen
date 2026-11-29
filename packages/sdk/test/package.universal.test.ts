import { expect, test } from "vitest";

import { AnkigenError, basic, basicReversed, cloze, createPackage, noteType, type SpecIssue } from "../src/index.ts";
import { readApkg } from "../../../scripts/test-support/read-apkg.ts";

test("a basic note becomes one note with one card in its deck", async () => {
  const spanish = createPackage({
    decks: [{ name: "Spanish", notes: [basic({ front: "hablar", back: "to speak" })] }],
  });

  const apkg = await readApkg(await spanish.toBytes());

  expect(apkg.notes.map(({ noteType, fields, tags }) => ({ noteType, fields, tags }))).toEqual([
    { noteType: "Basic (ankigen)", fields: ["hablar", "to speak"], tags: [] },
  ]);
  expect(apkg.cards).toEqual([{ deck: "Spanish", ord: 0, firstField: "hablar" }]);
});

test("a reversed note gets a card for each direction", async () => {
  const spanish = createPackage({
    decks: [{ name: "Spanish", notes: [basicReversed({ front: "hablar", back: "to speak" })] }],
  });

  const apkg = await readApkg(await spanish.toBytes());

  expect(apkg.cards).toEqual([
    { deck: "Spanish", ord: 0, firstField: "hablar" },
    { deck: "Spanish", ord: 1, firstField: "hablar" },
  ]);
});

test("a cloze note gets one card per distinct deletion number", async () => {
  const geography = createPackage({
    decks: [
      {
        name: "Geography",
        notes: [cloze({ text: "{{c1::Madrid}} is the capital of {{c2::Spain}}, and {{c2::Spain}} is in {{c3::Europe::continent}}" })],
      },
    ],
  });

  const apkg = await readApkg(await geography.toBytes());

  expect(apkg.cards.map(({ ord }) => ord)).toEqual([0, 1, 2]);
  expect(apkg.notes.map(({ noteType, fields }) => ({ noteType, fields }))).toEqual([
    {
      noteType: "Cloze (ankigen)",
      fields: ["{{c1::Madrid}} is the capital of {{c2::Spain}}, and {{c2::Spain}} is in {{c3::Europe::continent}}", ""],
    },
  ]);
});

test("a custom note type keeps its own fields and templates", async () => {
  const vocab = noteType({
    name: "Vocab",
    fields: ["word", "meaning", "example"],
    templates: [{ name: "Recognition", front: "{{word}}", back: "{{FrontSide}}<hr>{{meaning}}<br>{{example}}" }],
  });

  const spanish = createPackage({
    decks: [{ name: "Spanish", notes: [vocab.note({ word: "comer", meaning: "to eat", example: "Como pan" })] }],
  });

  const apkg = await readApkg(await spanish.toBytes());
  const [vocabType] = Object.values(apkg.noteTypes);

  expect(apkg.notes.map(({ noteType, fields }) => ({ noteType, fields }))).toEqual([
    { noteType: "Vocab", fields: ["comer", "to eat", "Como pan"] },
  ]);
  expect(vocabType?.flds.map(({ name }) => name)).toEqual(["word", "meaning", "example"]);
  expect(vocabType?.tmpls.map(({ name, qfmt, afmt }) => ({ name, qfmt, afmt }))).toEqual([
    { name: "Recognition", qfmt: "{{word}}", afmt: "{{FrontSide}}<hr>{{meaning}}<br>{{example}}" },
  ]);
});

function issuesThrownBy(build: () => void): readonly SpecIssue[] {
  try {
    build();
  } catch (error) {
    if (error instanceof AnkigenError) return error.issues;
    throw error;
  }

  throw new Error("expected an AnkigenError");
}

test("a template that references a field the note type does not have is rejected", () => {
  const issues = issuesThrownBy(() =>
    noteType({
      name: "Vocab",
      fields: ["word", "meaning"],
      templates: [{ name: "Recognition", front: "{{word}}", back: "{{FrontSide}}<hr>{{meanin}}" }],
    }),
  );

  expect(issues).toEqual([
    { path: "templates[0].back", message: 'Unknown field "meanin". Fields of "Vocab": word, meaning' },
  ]);
});

test("two notes that would share an identity in Anki are rejected", () => {
  const issues = issuesThrownBy(() =>
    createPackage({
      decks: [
        { name: "Spanish", notes: [basic({ front: "banco", back: "bank" })] },
        { name: "Spanish::Furniture", notes: [basic({ front: "banco", back: "bench" })] },
      ],
    }),
  );

  expect(issues).toEqual([
    {
      path: "decks[1].notes[0]",
      message:
        'Same identity as decks[0].notes[0] (note type "Basic (ankigen)", first field "banco"), so Anki would treat them as one note. Give one of them a distinct key.',
    },
  ]);
});

test("a key tells apart notes that share a first field", async () => {
  const spanish = createPackage({
    decks: [
      {
        name: "Spanish",
        notes: [basic({ front: "banco", back: "bank" }), basic({ front: "banco", back: "bench" }, { key: "banco-bench" })],
      },
    ],
  });

  const apkg = await readApkg(await spanish.toBytes());

  expect(new Set(apkg.notes.map(({ guid }) => guid)).size).toBe(2);
});

test("a cloze note without deletions is rejected because Anki would make no card for it", () => {
  const issues = issuesThrownBy(() =>
    createPackage({ decks: [{ name: "Geography", notes: [cloze({ text: "Madrid is the capital of Spain" })] }] }),
  );

  expect(issues).toEqual([
    { path: "decks[0].notes[0]", message: "Makes no cards: add a cloze deletion such as {{c1::answer}} to Text" },
  ]);
});

test("a template whose front would be empty makes no card, as in Anki", async () => {
  const spanish = createPackage({
    decks: [{ name: "Spanish", notes: [basicReversed({ front: "hablar", back: "" })] }],
  });

  const apkg = await readApkg(await spanish.toBytes());

  expect(apkg.cards.map(({ ord }) => ord)).toEqual([0]);
  expect(spanish.summary).toEqual({ notes: 1, cards: 1 });
});

test("media referenced by a note but not added to the package is reported as a warning", () => {
  const spanish = createPackage({
    decks: [
      {
        name: "Spanish",
        notes: [basic({ front: '<img src="madrid.png">', back: "Madrid [sound:madrid.mp3]" })],
      },
    ],
    media: [{ name: "madrid.png", data: new Uint8Array([137, 80, 78, 71]) }],
  });

  expect(spanish.warnings).toEqual([
    'decks[0].notes[0]: uses "madrid.mp3", which is not in the package media',
  ]);
});

test("a tag with a space is rejected because Anki would split it into two tags", () => {
  const issues = issuesThrownBy(() =>
    createPackage({
      decks: [{ name: "English", notes: [basic({ front: "give up", back: "desistir" }, { tags: ["phrasal verb"] })] }],
    }),
  );

  expect(issues).toEqual([
    {
      path: "decks[0].notes[0].tags[0]",
      message: 'Tags cannot contain spaces: "phrasal verb". Use "phrasal_verb", or "phrasal::verb" for a hierarchy',
    },
  ]);
});

test("the same package built at the same instant produces identical bytes", async () => {
  const build = () => createPackage({ decks: [{ name: "Spanish", notes: [basic({ front: "hablar", back: "to speak" })] }] });
  const now = new Date("2026-03-01T12:00:00Z");

  const first = await build().toBytes({ now });
  await new Promise((resolve) => setTimeout(resolve, 2100));
  const second = await build().toBytes({ now });

  expect(second).toEqual(first);
}, 10_000);
