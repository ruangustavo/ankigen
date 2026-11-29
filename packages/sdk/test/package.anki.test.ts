import { expect, test } from "vitest";

import { basic, createPackage } from "../src/index.ts";
import { importIntoAnki } from "../../../test-support/anki.ts";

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
