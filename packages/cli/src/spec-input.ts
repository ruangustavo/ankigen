import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { text } from "node:stream/consumers";

import { parsePackageSpec, type SpecResult } from "ankigen";

const stdinMarker = "-";

export async function loadSpec(specPath: string): Promise<SpecResult> {
  const fromStdin = specPath === stdinMarker;
  const specText = fromStdin ? await text(process.stdin) : await readFile(resolve(specPath), "utf8");
  const mediaRoot = fromStdin ? process.cwd() : dirname(resolve(specPath));

  return parsePackageSpec(specText, {
    readMediaFile: async (mediaPath) => new Uint8Array(await readFile(resolve(mediaRoot, mediaPath))),
  });
}
