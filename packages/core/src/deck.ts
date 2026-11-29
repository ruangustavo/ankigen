import type { Note } from "./note.ts";

export type Deck = {
  readonly name: string;
  readonly description: string;
  readonly notes: readonly Note[];
};
