const smallestModelId = 1 << 30;
const modelIdRange = 1 << 30;
const guidAlphabet = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!#$%&()*+,-./:;<=>?@[]^_`{|}~";
const guidByteLength = 8;

async function digest(algorithm: "SHA-1" | "SHA-256", text: string): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest(algorithm, new TextEncoder().encode(text)));
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function sha1Hex(text: string): Promise<string> {
  return toHex(await digest("SHA-1", text));
}

export async function stableId(name: string): Promise<number> {
  const hex = await sha1Hex(name);

  return smallestModelId + (Number.parseInt(hex.slice(0, 8), 16) % modelIdRange);
}

export async function stableGuid(key: string): Promise<string> {
  const bytes = (await digest("SHA-256", key)).slice(0, guidByteLength);
  let value = bytes.reduce((accumulated, byte) => (accumulated << 8n) | BigInt(byte), 0n);
  const base = BigInt(guidAlphabet.length);
  let guid = "";

  while (value > 0n) {
    guid = guidAlphabet.charAt(Number(value % base)) + guid;
    value /= base;
  }

  return guid || guidAlphabet.charAt(0);
}
