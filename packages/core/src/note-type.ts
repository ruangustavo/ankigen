export type NoteField = {
  readonly key: string;
  readonly label: string;
};

export type CardTemplate = {
  readonly name: string;
  readonly front: string;
  readonly back: string;
};

export type NoteType = {
  readonly name: string;
  readonly kind: "standard" | "cloze";
  readonly fields: readonly NoteField[];
  readonly templates: readonly CardTemplate[];
  readonly css: string;
};

export const defaultCss =
  ".card {\n  font-family: arial;\n  font-size: 20px;\n  text-align: center;\n  color: black;\n  background-color: white;\n}\n";

export const basicNoteType: NoteType = {
  name: "Basic (ankigen)",
  kind: "standard",
  fields: [
    { key: "front", label: "Front" },
    { key: "back", label: "Back" },
  ],
  templates: [{ name: "Card 1", front: "{{Front}}", back: "{{FrontSide}}\n\n<hr id=answer>\n\n{{Back}}" }],
  css: defaultCss,
};
