import { expect, test } from "vitest";

import { basic, createPackage } from "../src/index.ts";
import { readApkg } from "../../../test-support/read-apkg.ts";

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
