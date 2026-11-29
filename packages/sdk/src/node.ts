import { writeFile } from "node:fs/promises";

import type { AnkiPackage, ToBytesOptions } from "@ankigen/core";

export async function toFile(pkg: AnkiPackage, path: string, options: ToBytesOptions = {}): Promise<void> {
  await writeFile(path, await pkg.toBytes(options));
}
