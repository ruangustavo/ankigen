import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { text } from "node:stream/consumers";

const stdinMarker = "-";

export async function readSpecText(specPath: string): Promise<string> {
  return specPath === stdinMarker ? text(process.stdin) : readFile(resolve(specPath), "utf8");
}
