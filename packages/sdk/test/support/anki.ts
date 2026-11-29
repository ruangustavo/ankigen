import { execFile } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { z } from "zod";

const ankiVersion = "26.9.4";
const importScript = fileURLToPath(new URL("./anki-import.py", import.meta.url));
const run = promisify(execFile);

const importCounts = z.object({
  new: z.number(),
  updated: z.number(),
  duplicate: z.number(),
  conflicting: z.number(),
  missingNotetype: z.number(),
  emptyFirstField: z.number(),
});

const ankiSnapshot = z.object({
  imports: z.array(importCounts),
  notes: z.array(
    z.object({
      guid: z.string(),
      noteType: z.string(),
      fields: z.record(z.string(), z.string()),
      tags: z.array(z.string()),
    }),
  ),
  cards: z.array(z.object({ deck: z.string(), ord: z.number(), question: z.string(), answer: z.string() })),
  media: z.record(z.string(), z.number()),
});

export type AnkiSnapshot = z.infer<typeof ankiSnapshot>;

export async function importIntoAnki(packages: readonly Uint8Array[]): Promise<AnkiSnapshot> {
  const directory = await mkdtemp(join(tmpdir(), "ankigen-anki-"));

  try {
    const paths = await Promise.all(
      packages.map(async (bytes, index) => {
        const path = join(directory, `package-${index}.apkg`);
        await writeFile(path, bytes);

        return path;
      }),
    );

    const { stdout } = await run("uvx", ["--from", `anki==${ankiVersion}`, "python", "-I", importScript, ...paths], {
      maxBuffer: 16 * 1024 * 1024,
    });

    return ankiSnapshot.parse(JSON.parse(stdout));
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}
