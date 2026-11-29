import { z } from "zod";

import type { PackageSummary, ToBytesOptions } from "./anki-package.ts";

export const defaultAnkiConnectUrl = "http://127.0.0.1:8765";

const ankiConnectVersion = 6;

const ankiConnectResponse = z.object({ result: z.unknown(), error: z.string().nullable() });

export type AnkiConnectOptions = ToBytesOptions & {
  readonly url?: string;
  readonly key?: string;
};

export type AnkiConnection = {
  readonly url: string;
  readonly key: string | null;
};

export type AnkiConnectFailure =
  | { readonly kind: "unreachable"; readonly url: string }
  | { readonly kind: "not-anki-connect"; readonly url: string }
  | { readonly kind: "rejected"; readonly message: string };

export type PushReport = PackageSummary & {
  readonly warnings: readonly string[];
};

export type PushResult =
  | { readonly ok: true; readonly report: PushReport }
  | { readonly ok: false; readonly failure: AnkiConnectFailure };

export type InvokeResult =
  | { readonly ok: true; readonly result: unknown }
  | { readonly ok: false; readonly failure: AnkiConnectFailure };

export function connectionOf(options: AnkiConnectOptions): AnkiConnection {
  return { url: options.url ?? defaultAnkiConnectUrl, key: options.key ?? null };
}

export type AnkiConnectAction =
  | { readonly action: "version" }
  | { readonly action: "importPackage"; readonly params: { readonly path: string } };

type AnkiConnectRequest = AnkiConnectAction & {
  readonly version: number;
  key?: string;
};

export async function invokeAnkiConnect(connection: AnkiConnection, action: AnkiConnectAction): Promise<InvokeResult> {
  const body: AnkiConnectRequest = { ...action, version: ankiConnectVersion };

  if (connection.key !== null) body.key = connection.key;

  let response: Response;

  try {
    response = await fetch(connection.url, { method: "POST", body: JSON.stringify(body) });
  } catch {
    return { ok: false, failure: { kind: "unreachable", url: connection.url } };
  }

  const parsed = ankiConnectResponse.safeParse(await response.json().catch(() => null));

  if (!parsed.success) {
    return { ok: false, failure: { kind: "not-anki-connect", url: connection.url } };
  }

  return parsed.data.error === null
    ? { ok: true, result: parsed.data.result }
    : { ok: false, failure: { kind: "rejected", message: parsed.data.error } };
}

export function describeAnkiConnectFailure(failure: AnkiConnectFailure): string {
  switch (failure.kind) {
    case "unreachable":
      return `Nothing answered at ${failure.url}. Open Anki and make sure the AnkiConnect add-on (2055492159) is installed`;
    case "not-anki-connect":
      return `${failure.url} answered, but not like AnkiConnect. Check the AnkiConnect url`;
    case "rejected":
      return `AnkiConnect returned an error: ${failure.message}`;
  }
}
