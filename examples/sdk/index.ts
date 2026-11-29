import { basicReversed, cloze, createPackage, noteType } from "ankigen";
import { toFile } from "ankigen/node";

const flagOfSpain = new TextEncoder().encode(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 3 2"><rect width="3" height="2" fill="#c60b1e"/><rect y="0.5" width="3" height="1" fill="#ffc400"/></svg>',
);

const vocab = noteType({
  name: "Spanish vocab",
  fields: ["Spanish", "English", "Example"],
  templates: [
    {
      name: "Recognition",
      front: "{{Spanish}}",
      back: "{{FrontSide}}<hr id=answer>{{English}}<br><small>{{Example}}</small>",
    },
  ],
});

const spanish = createPackage({
  decks: [
    {
      name: "Spanish::Vocabulary",
      notes: [
        vocab.note({ Spanish: "comer", English: "to eat", Example: "Como pan todos los días." }),
        vocab.note({ Spanish: "vivir", English: "to live", Example: "Vivo en Madrid." }),
        basicReversed({ front: "el banco", back: "the bank" }, { tags: ["nouns"] }),
      ],
    },
    {
      name: "Spanish::Geography",
      notes: [
        cloze({
          text: '{{c1::Madrid}} is the capital of {{c2::Spain}} <img src="spain.svg">',
          backExtra: "Capital since 1561",
        }),
      ],
    },
  ],
  media: [{ name: "spain.svg", data: flagOfSpain }],
});

const outputPath = process.argv[2] ?? "spanish.apkg";

await toFile(spanish, outputPath);

console.log(`Wrote ${outputPath}: ${spanish.summary.notes} notes, ${spanish.summary.cards} cards`);
