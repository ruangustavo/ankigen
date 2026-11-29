import type { Deck } from "./deck.ts";
import type { MediaFile } from "./apkg/archive.ts";

const soundTagPattern = /\[sound:([^\]]+)\]/gu;
const sourceAttributePattern = /<(?:img|audio|video|source)\b[^>]*?\ssrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/giu;
const externalSourcePattern = /^(?:[a-z][a-z0-9+.-]*:|\/\/)/iu;

export function mediaReferences(html: string): readonly string[] {
  const sounds = [...html.matchAll(soundTagPattern)].map((match) => match[1] ?? "");
  const sources = [...html.matchAll(sourceAttributePattern)].map((match) => match[1] ?? match[2] ?? match[3] ?? "");

  return [...sounds, ...sources].flatMap((reference) => {
    const name = reference.trim();

    return name === "" || externalSourcePattern.test(name) ? [] : [decodeURIComponent(name)];
  });
}

export function missingMediaWarnings(decks: readonly Deck[], media: readonly MediaFile[]): readonly string[] {
  const available = new Set(media.map((file) => file.name));

  return decks.flatMap((deck, deckIndex) =>
    deck.notes.flatMap((note, noteIndex) =>
      [...new Set(note.values.flatMap(mediaReferences))].flatMap((name) =>
        available.has(name)
          ? []
          : [`decks[${String(deckIndex)}].notes[${String(noteIndex)}]: uses "${name}", which is not in the package media`],
      ),
    ),
  );
}
