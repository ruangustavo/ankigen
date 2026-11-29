import { expect, test } from "vitest";

import { basic, cloze, createPackage, typeIn } from "../src/index.ts";
import { importIntoAnki } from "../../../scripts/test-support/anki.ts";

function visibleText(html: string): string {
  return html.replaceAll(/<[^>]*>/gu, "").trim();
}

test("Anki imports a basic note and renders its card", async () => {
  const spanish = createPackage({
    decks: [{ name: "Spanish", notes: [basic({ front: "hablar", back: "to speak" }, { tags: ["verb"] })] }],
  });

  const anki = await importIntoAnki([await spanish.toBytes()]);

  expect(anki.imports).toEqual([
    { new: 1, updated: 0, duplicate: 0, conflicting: 0, missingNotetype: 0, emptyFirstField: 0 },
  ]);
  expect(anki.notes.map(({ noteType, fields, tags }) => ({ noteType, fields, tags }))).toEqual([
    { noteType: "Basic (ankigen)", fields: { Front: "hablar", Back: "to speak" }, tags: ["verb"] },
  ]);
  expect(anki.cards).toEqual([
    { deck: "Spanish", ord: 0, question: "hablar", answer: "hablar\n\n<hr id=answer>\n\nto speak" },
  ]);
});

test("Anki marks where the reviewer shows the type-in answer box", async () => {
  const spanish = createPackage({ decks: [{ name: "Spanish", notes: [typeIn({ front: "to speak", back: "hablar" })] }] });

  const anki = await importIntoAnki([await spanish.toBytes()]);

  expect(anki.cards.map(({ question }) => question)).toEqual(["to speak\n\n[[type:Back]]"]);
});

test("Anki hides only the deletion that each cloze card asks about", async () => {
  const geography = createPackage({
    decks: [{ name: "Geography", notes: [cloze({ text: "{{c1::Madrid}} is the capital of {{c2::Spain}}" })] }],
  });

  const anki = await importIntoAnki([await geography.toBytes()]);

  const visibleCards = anki.cards.map((card) => ({
    ord: card.ord,
    question: visibleText(card.question),
    answer: visibleText(card.answer),
  }));

  expect(visibleCards).toEqual([
    { ord: 0, question: "[...] is the capital of Spain", answer: "Madrid is the capital of Spain" },
    { ord: 1, question: "Madrid is the capital of [...]", answer: "Madrid is the capital of Spain" },
  ]);
});

test("re-importing a deck with an edited field updates the note instead of duplicating it", async () => {
  const deckWith = (back: string) =>
    createPackage({ decks: [{ name: "Spanish", notes: [basic({ front: "hablar", back })] }] });

  const anki = await importIntoAnki([
    await deckWith("to talk").toBytes({ now: new Date("2026-01-01T00:00:00Z") }),
    await deckWith("to speak").toBytes({ now: new Date("2026-01-02T00:00:00Z") }),
  ]);

  expect(anki.imports.map(({ new: added, updated, duplicate }) => ({ added, updated, duplicate }))).toEqual([
    { added: 1, updated: 0, duplicate: 0 },
    { added: 0, updated: 1, duplicate: 0 },
  ]);
  expect(anki.notes.map(({ fields }) => fields)).toEqual([{ Front: "hablar", Back: "to speak" }]);
  expect(anki.cards).toHaveLength(1);
});

test("Anki imports the media a note uses", async () => {
  const pngSignature = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);

  const spanish = createPackage({
    decks: [{ name: "Spanish", notes: [basic({ front: '<img src="madrid.png">', back: "Madrid" })] }],
    media: [{ name: "madrid.png", data: pngSignature }],
  });

  const anki = await importIntoAnki([await spanish.toBytes()]);

  expect(anki.media).toEqual({ "madrid.png": 8 });
  expect(anki.cards[0]?.question).toBe('<img src="madrid.png">');
});
