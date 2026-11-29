import type { SpecIssue } from "./ankigen-error.ts";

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

const frontAndBack: readonly NoteField[] = [
  { key: "front", label: "Front" },
  { key: "back", label: "Back" },
];

export const basicNoteType: NoteType = {
  name: "Basic (ankigen)",
  kind: "standard",
  fields: frontAndBack,
  templates: [{ name: "Card 1", front: "{{Front}}", back: "{{FrontSide}}\n\n<hr id=answer>\n\n{{Back}}" }],
  css: defaultCss,
};

export const basicReversedNoteType: NoteType = {
  name: "Basic and reversed card (ankigen)",
  kind: "standard",
  fields: frontAndBack,
  templates: [
    { name: "Card 1", front: "{{Front}}", back: "{{FrontSide}}\n\n<hr id=answer>\n\n{{Back}}" },
    { name: "Card 2", front: "{{Back}}", back: "{{FrontSide}}\n\n<hr id=answer>\n\n{{Front}}" },
  ],
  css: defaultCss,
};

export const typeInNoteType: NoteType = {
  name: "Basic (type in the answer) (ankigen)",
  kind: "standard",
  fields: frontAndBack,
  templates: [{ name: "Card 1", front: "{{Front}}\n\n{{type:Back}}", back: "{{Front}}\n\n<hr id=answer>\n\n{{type:Back}}" }],
  css: defaultCss,
};

export const clozeNoteType: NoteType = {
  name: "Cloze (ankigen)",
  kind: "cloze",
  fields: [
    { key: "text", label: "Text" },
    { key: "backExtra", label: "Back Extra" },
  ],
  templates: [{ name: "Cloze", front: "{{cloze:Text}}", back: "{{cloze:Text}}<br>\n{{Back Extra}}" }],
  css: `${defaultCss}\n.cloze {\n  font-weight: bold;\n  color: blue;\n}\n`,
};

const templateTagPattern = /\{\{([^{}]+)\}\}/gu;
const sectionMarkers = new Set(["#", "^", "/"]);
const specialFields = new Set(["FrontSide", "Tags", "Type", "Deck", "Subdeck", "Card", "CardFlag", "CardID"]);

export function referencedFields(template: string): readonly string[] {
  return [...template.matchAll(templateTagPattern)].map((match) => {
    const tag = (match[1] ?? "").trim();
    const withoutSection = sectionMarkers.has(tag.charAt(0)) ? tag.slice(1).trim() : tag;

    return withoutSection.split(":").at(-1)?.trim() ?? "";
  });
}

export function noteTypeIssues(noteType: NoteType): readonly SpecIssue[] {
  const labels = noteType.fields.map((field) => field.label);
  const knownFields = new Set(labels);

  return noteType.templates.flatMap((template, index) =>
    (["front", "back"] as const).flatMap((side) =>
      referencedFields(template[side]).flatMap((field) =>
        knownFields.has(field) || specialFields.has(field)
          ? []
          : [
              {
                path: `templates[${String(index)}].${side}`,
                message: `Unknown field "${field}". Fields of "${noteType.name}": ${labels.join(", ")}`,
              },
            ],
      ),
    ),
  );
}
