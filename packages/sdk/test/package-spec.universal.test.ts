import { expect, test } from "vitest";

import { parsePackageSpec, type SpecResult } from "../src/index.ts";

function issuesOf(result: SpecResult) {
  return result.ok ? [] : result.issues;
}

test("a spec can use every built-in note type", async () => {
  const result = await parsePackageSpec(
    JSON.stringify({
      decks: [
        {
          name: "Spanish",
          notes: [
            { type: "basic", fields: { front: "hablar", back: "to speak" } },
            { type: "basic-reversed", fields: { front: "comer", back: "to eat" } },
            { type: "type-in", fields: { front: "to live", back: "vivir" } },
            { type: "cloze", fields: { text: "{{c1::Madrid}} is in Spain", backExtra: "Capital since 1561" } },
          ],
        },
      ],
    }),
  );

  expect(issuesOf(result)).toEqual([]);
  expect(result.ok && result.package.summary).toEqual({ notes: 4, cards: 5 });
});

test("a note with an unknown type or field points at the exact spot in the spec", async () => {
  const result = await parsePackageSpec(
    JSON.stringify({
      decks: [
        {
          name: "Spanish",
          notes: [
            { type: "basik", fields: { front: "hablar", back: "to speak" } },
            { type: "basic", fields: { front: "comer", answer: "to eat" } },
          ],
        },
      ],
    }),
  );

  expect(issuesOf(result)).toEqual([
    { path: "decks[0].notes[0].type", message: 'Unknown note type "basik". Use one of: basic, basic-reversed, type-in, cloze' },
    { path: "decks[0].notes[1].fields.answer", message: 'Unknown field "answer" for note type "basic". Fields: front, back' },
  ]);
});

test("a spec can define its own note type and use it by name", async () => {
  const result = await parsePackageSpec(
    JSON.stringify({
      noteTypes: [
        {
          name: "Vocab",
          fields: ["Word", "Meaning"],
          templates: [{ name: "Recognition", front: "{{Word}}", back: "{{FrontSide}}<hr id=answer>{{Meaning}}" }],
        },
      ],
      decks: [{ name: "Spanish", notes: [{ type: "Vocab", fields: { Word: "comer", Meaning: "to eat" } }] }],
    }),
  );

  expect(issuesOf(result)).toEqual([]);
  expect(result.ok && result.package.decks[0]?.notes[0]?.noteType.name).toBe("Vocab");
});

test("a broken template in a spec note type is reported under noteTypes", async () => {
  const result = await parsePackageSpec(
    JSON.stringify({
      noteTypes: [{ name: "Vocab", fields: ["Word"], templates: [{ name: "Recognition", front: "{{Wrd}}", back: "{{Word}}" }] }],
      decks: [{ name: "Spanish", notes: [{ type: "Vocab", fields: { Word: "comer" } }] }],
    }),
  );

  expect(issuesOf(result)).toEqual([
    { path: "noteTypes[0].templates[0].front", message: 'Unknown field "Wrd". Fields of "Vocab": Word' },
  ]);
});

test("rules the SDK enforces come back as spec issues", async () => {
  const result = await parsePackageSpec(
    JSON.stringify({ decks: [{ name: "Geography", notes: [{ type: "cloze", fields: { text: "Madrid is in Spain" } }] }] }),
  );

  expect(issuesOf(result)).toEqual([
    { path: "decks[0].notes[0]", message: "Makes no cards: add a cloze deletion such as {{c1::answer}} to Text" },
  ]);
});

test("structural problems and invalid JSON are reported, not thrown", async () => {
  expect(issuesOf(await parsePackageSpec("{ decks: "))).toEqual([
    { path: "", message: expect.stringMatching(/^Invalid JSON: /u) },
  ]);
  expect(issuesOf(await parsePackageSpec(JSON.stringify({ decks: [] })))).toEqual([
    { path: "decks", message: "Too small: expected array to have >=1 items" },
  ]);
});

test("media embedded as base64 ends up in the package", async () => {
  const result = await parsePackageSpec(
    JSON.stringify({
      decks: [{ name: "Spanish", notes: [{ type: "basic", fields: { front: '<img src="dot.png">', back: "dot" } }] }],
      media: [{ name: "dot.png", base64: "iVBORw==" }],
    }),
  );

  expect(result.ok && result.package.media).toEqual([{ name: "dot.png", data: new Uint8Array([137, 80, 78, 71]) }]);
  expect(result.ok && result.package.warnings).toEqual([]);
});

test("media given by path cannot be read without file access", async () => {
  const result = await parsePackageSpec(
    JSON.stringify({
      decks: [{ name: "Spanish", notes: [{ type: "basic", fields: { front: "hola", back: "hello" } }] }],
      media: [{ path: "hola.mp3" }],
    }),
  );

  expect(issuesOf(result)).toEqual([
    { path: "media[0].path", message: "Media paths need file access (CLI or MCP). Embed the file with base64 instead" },
  ]);
});
