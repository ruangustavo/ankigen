import { basic, createPackage } from "ankigen";

const cardSeparator = "::";

function parseCards(lines: string) {
  return lines
    .split("\n")
    .map((line) => line.split(cardSeparator).map((part) => part.trim()))
    .flatMap(([front, back]) => (front && back ? [basic({ front, back })] : []));
}

function download(bytes: Uint8Array<ArrayBuffer>, fileName: string): void {
  const url = URL.createObjectURL(new Blob([bytes], { type: "application/octet-stream" }));
  const link = Object.assign(document.createElement("a"), { href: url, download: fileName });
  link.click();
  URL.revokeObjectURL(url);
}

const form = document.querySelector<HTMLFormElement>("#deck-form");
const status = document.querySelector<HTMLOutputElement>("#status");

form?.addEventListener("submit", async (event) => {
  event.preventDefault();

  const data = new FormData(form);
  const deckName = String(data.get("deck") ?? "").trim();
  const notes = parseCards(String(data.get("cards") ?? ""));
  const pkg = createPackage({ decks: [{ name: deckName, notes }] });
  const fileName = `${deckName.replaceAll("::", "-") || "deck"}.apkg`;

  download(await pkg.toBytes(), fileName);

  if (status) status.textContent = `Downloaded ${fileName} with ${String(pkg.summary.cards)} cards.`;
});
