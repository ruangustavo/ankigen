import { readFile } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import { text } from "node:stream/consumers";

import { z } from "zod";

const ankiConnectRequest = z.object({
  action: z.string(),
  version: z.number(),
  params: z.record(z.string(), z.unknown()).optional(),
  key: z.string().optional(),
});

export type AnkiConnectRequest = z.infer<typeof ankiConnectRequest>;

export type FakeAnkiConnect = {
  readonly url: string;
  readonly requests: readonly AnkiConnectRequest[];
  readonly importedPackages: readonly Uint8Array[];
  readonly close: () => Promise<void>;
};

export type FakeAnkiConnectOptions = {
  readonly importError?: string;
};

function closeServer(server: Server): Promise<void> {
  return new Promise((resolve, reject) => {
    server.close((error) => (error === undefined ? resolve() : reject(error)));
  });
}

export async function startFakeAnkiConnect(options: FakeAnkiConnectOptions = {}): Promise<FakeAnkiConnect> {
  const requests: AnkiConnectRequest[] = [];
  const importedPackages: Uint8Array[] = [];

  const server = createServer(async (incoming, outgoing) => {
    const request = ankiConnectRequest.parse(JSON.parse(await text(incoming)));
    requests.push(request);

    if (request.action === "importPackage") {
      const path = z.string().parse(request.params?.["path"]);
      importedPackages.push(new Uint8Array(await readFile(path)));
    }

    const result = request.action === "version" ? 6 : true;
    const error = request.action === "importPackage" ? (options.importError ?? null) : null;
    const body = error === null ? { result, error: null } : { result: null, error };

    outgoing.setHeader("Content-Type", "application/json");
    outgoing.end(JSON.stringify(body));
  });

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));

  const { port } = z.object({ port: z.number() }).parse(server.address());

  return { url: `http://127.0.0.1:${String(port)}`, requests, importedPackages, close: () => closeServer(server) };
}
