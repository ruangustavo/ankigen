import { expectTypeOf, test } from "vitest";

import { basic, cloze, noteType, type FieldValues, type Note } from "../src/index.ts";

const vocab = noteType({
  name: "Vocab",
  fields: ["word", "meaning", "example"],
  templates: [{ name: "Recognition", front: "{{word}}", back: "{{meaning}}" }],
});

test("a custom note type infers its field names without as const", () => {
  expectTypeOf(vocab.note).parameter(0).toEqualTypeOf<FieldValues<"word" | "meaning" | "example">>();
  expectTypeOf(vocab.note({ word: "comer", meaning: "to eat", example: "Como pan" })).toEqualTypeOf<Note>();
});

test("a custom note rejects missing and unknown fields at compile time", () => {
  // @ts-expect-error example is missing
  vocab.note({ word: "comer", meaning: "to eat" });

  // @ts-expect-error meanin is not a field of Vocab
  vocab.note({ word: "comer", meanin: "to eat", example: "Como pan" });
});

test("built-in notes take exactly their own fields", () => {
  // @ts-expect-error back is required
  basic({ front: "hablar" });

  expectTypeOf(cloze).parameter(0).toEqualTypeOf<{ readonly text: string; readonly backExtra?: string }>();
});
