import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { connectionOf, invokeAnkiConnect } from "../../core/src/anki-connect.ts";
import type { AnkiConnectOptions, AnkiPackage, PushResult, ToBytesOptions } from "./index.ts";

export async function toFile(pkg: AnkiPackage, path: string, options: ToBytesOptions = {}): Promise<void> {
  await writeFile(path, await pkg.toBytes(options));
}

export async function toAnki(pkg: AnkiPackage, options: AnkiConnectOptions = {}): Promise<PushResult> {
  const connection = connectionOf(options);
  const version = await invokeAnkiConnect(connection, { action: "version" });

  if (!version.ok) return version;

  const directory = await mkdtemp(join(tmpdir(), "ankigen-"));
  const path = join(directory, "package.apkg");

  try {
    await toFile(pkg, path, options);

    const imported = await invokeAnkiConnect(connection, { action: "importPackage", params: { path } });

    if (!imported.ok) return imported;

    return { ok: true, report: { ...pkg.summary, warnings: pkg.warnings } };
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}
