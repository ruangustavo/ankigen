# ankigen

Generate Anki decks (`.apkg`) from TypeScript, the command line, or an AI agent over MCP. One core does the work, and three front ends share it:

| Package | What it is |
|---|---|
| `ankigen` | Typed SDK. Runs in Node, Bun, browsers and edge runtimes |
| `@ankigen/cli` | `ankigen` command. Builds decks from a JSON spec |
| `@ankigen/mcp` | `ankigen-mcp` server. Lets an agent build decks |

None of them is on npm yet. To try them, clone the repo and run `bun install && bun run build`.

## Why not genanki

[genanki](https://github.com/kerrickstaley/genanki) works, but it leaves several things to you:

| genanki | ankigen |
|---|---|
| You pick `model_id=1607392319` by hand | IDs come from the note type and deck names |
| A random guid duplicates notes on re-import | The guid comes from the first field (or a `key` you choose), so re-importing updates the note |
| A template typo like `{{Meanin}}` gives you blank cards | `noteType()` throws and names the field |
| You count cloze cards yourself | Card ordinals come from the `{{cN::}}` numbers |
| Output depends on the clock | Same input and same `now` give the same bytes |
| Python, writes to disk | Returns bytes, so it also runs in a browser tab or a Worker |

## SDK

```ts
import { basic, cloze, createPackage, noteType } from "ankigen";
import { toFile } from "ankigen/node";

const vocab = noteType({
  name: "Spanish vocab",
  fields: ["Spanish", "English"],
  templates: [{ name: "Recognition", front: "{{Spanish}}", back: "{{FrontSide}}<hr id=answer>{{English}}" }],
});

const spanish = createPackage({
  decks: [
    {
      name: "Spanish::Verbs",
      notes: [
        basic({ front: "hablar", back: "to speak" }, { tags: ["verbs"] }),
        vocab.note({ Spanish: "comer", English: "to eat" }),
        cloze({ text: "{{c1::Madrid}} is the capital of {{c2::Spain}}" }),
      ],
    },
  ],
});

await toFile(spanish, "spanish.apkg");
```

`vocab.note()` knows its fields from the `fields` array, so a missing or misspelled field fails to compile. You don't need `as const`.

Built-in note types: `basic`, `basicReversed` (one card each way), `typeIn` (you type the answer) and `cloze`. Templates whose front would come out empty make no card, the same as in Anki.

### Errors and warnings

`createPackage` and `noteType` throw an `AnkigenError` whose `issues` say where the problem is:

```ts
[{ path: "decks[1].notes[0]", message: 'Same identity as decks[0].notes[0] (note type "Basic (ankigen)", first field "banco"), so Anki would treat them as one note. Give one of them a distinct key.' }]
```

They reject notes that make no cards, tags with spaces, template fields that don't exist, and two notes that Anki would merge. If a field uses media the package doesn't include, you get it in `pkg.warnings` instead of an error.

### Media

```ts
createPackage({
  decks: [{ name: "Geography", notes: [basic({ front: '<img src="spain.svg">', back: "Spain" })] }],
  media: [{ name: "spain.svg", data: svgBytes }],
});
```

### In the browser

`pkg.toBytes()` returns a `Uint8Array`, and nothing touches the disk. [`examples/browser`](examples/browser) builds a deck from a form and downloads it.

## CLI

```sh
ankigen build spanish.json -o spanish.apkg
cat spanish.json | ankigen build - -o spanish.apkg
ankigen push spanish.json    # straight into the open Anki, see "Send to Anki"
ankigen validate spanish.json
ankigen schema          # JSON Schema of the spec
ankigen note-types      # built-in types and their fields
```

A spec looks like this:

```json
{
  "decks": [
    {
      "name": "Spanish::Verbs",
      "notes": [
        { "type": "basic", "fields": { "front": "hablar", "back": "to speak" }, "tags": ["verbs"] },
        { "type": "cloze", "fields": { "text": "{{c1::Madrid}} is the capital of {{c2::Spain}}" } }
      ]
    }
  ],
  "media": [{ "path": "spain.svg" }]
}
```

Media paths are resolved relative to the spec file. Specs can also declare their own `noteTypes`; `ankigen schema` documents every field.

Output is text when a person runs the command in a terminal. It switches to JSON when stdout is piped or a coding agent runs it, and `--format json|text` picks one explicitly. Errors keep the same format and go to stderr, with the spec path of each issue. `ankigen --help --format json` prints every command and option for agents.

## MCP server

Add it to Claude Code:

```sh
claude mcp add ankigen -- node /path/to/ankigen/packages/mcp/dist/main.js
```

Tools:

- `create_apkg { package, outputPath }` writes the deck and returns the note and card counts.
- `push_to_anki { package }` sends the deck to the open Anki (see "Send to Anki").
- `validate_package { package }` checks a spec without writing anything.
- `list_note_types` lists the built-in types and their fields.

`package` uses the same schema as the CLI spec. `outputPath` and media paths must be absolute.

## Send to Anki

With the [AnkiConnect](https://ankiweb.net/shared/info/2055492159) add-on installed and Anki open, decks skip the File > Import step:

```sh
ankigen push spanish.json                                 # default: http://127.0.0.1:8765
ankigen push spanish.json --anki-url http://127.0.0.1:9000
```

```ts
import { toAnki } from "ankigen/node";

const result = await toAnki(spanish, { url: "http://127.0.0.1:8765", key: "optional api key" });

if (!result.ok) console.error(result.failure.kind); // "unreachable" | "not-anki-connect" | "rejected"
```

The MCP server reads the address from `ANKICONNECT_URL`:

```sh
claude mcp add ankigen -e ANKICONNECT_URL=http://127.0.0.1:8765 -- node /path/to/ankigen/packages/mcp/dist/main.js
```

ankigen builds the same `.apkg` that `build` writes and asks AnkiConnect to import it (`importPackage`), so Anki applies the same rules as a manual import. `toAnki` lives in `ankigen/node` because it writes the package to a temporary file that Anki reads.

## Runtimes

The core runs on Node, Bun, browsers and edge runtimes, because every dependency it uses exists in all four:

| Choice | Why it runs everywhere | Rejected |
|---|---|---|
| sql.js with the WASM embedded | WASM runs everywhere, and the embedded build needs no file to fetch | `node:sqlite`, `bun:sqlite`: server only |
| fflate | Pure JS zip | `node:zlib`: missing in browsers and Workers |
| Web Crypto | Standard web API | `node:crypto` |
| Zod | Pure JS | |

Cloudflare Workers don't allow compiling WASM from bytes at runtime. Import the `.wasm` as a module and pass it in:

```ts
import sqlWasm from "sql.js/dist/sql-wasm.wasm";

const bytes = await pkg.toBytes({ wasm: sqlWasm });
```

This path has no automated test yet.

Disk access lives in `ankigen/node`, so the main entry has no `node:` imports.

## Development

```sh
bun install
bun run test        # Vitest: Node, plus the SDK in headless Chromium
bun run test:anki   # imports generated decks into the real Anki backend (needs uv)
bun run lint
bun run typecheck
bun run build
```

`test:anki` runs `uvx --from anki`. It imports each deck into a temporary collection with the same code Anki desktop uses, then checks the counts, the rendered cards, the media, and that re-imports update notes instead of duplicating them.
