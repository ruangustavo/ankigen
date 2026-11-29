import json
import os
import re
import sys
import tempfile

from anki.collection import Collection, ImportAnkiPackageOptions, ImportAnkiPackageRequest

STYLE_BLOCK = re.compile(r"<style>.*?</style>", re.DOTALL)


def without_style(html):
    return STYLE_BLOCK.sub("", html).strip()


def log_counts(log):
    return {
        "new": len(log.new),
        "updated": len(log.updated),
        "duplicate": len(log.duplicate),
        "conflicting": len(log.conflicting),
        "missingNotetype": len(log.missing_notetype),
        "emptyFirstField": len(log.empty_first_field),
    }


def snapshot(col):
    notes = []
    for note_id in col.find_notes(""):
        note = col.get_note(note_id)
        notes.append({
            "guid": note.guid,
            "noteType": note.note_type()["name"],
            "fields": dict(note.items()),
            "tags": note.tags,
        })
    cards = []
    for card_id in col.find_cards(""):
        card = col.get_card(card_id)
        cards.append({
            "deck": col.decks.name(card.did),
            "ord": card.ord,
            "question": without_style(card.question()),
            "answer": without_style(card.answer()),
        })
    media_dir = col.media.dir()
    media = {name: os.path.getsize(os.path.join(media_dir, name)) for name in sorted(os.listdir(media_dir))}
    return {"notes": notes, "cards": cards, "media": media}


def main(package_paths):
    with tempfile.TemporaryDirectory() as directory:
        col = Collection(os.path.join(directory, "collection.anki2"))
        imports = []
        for path in package_paths:
            request = ImportAnkiPackageRequest(package_path=path, options=ImportAnkiPackageOptions())
            imports.append(log_counts(col.import_anki_package(request).log))
        result = {"imports": imports, **snapshot(col)}
        col.close()
    json.dump(result, sys.stdout, ensure_ascii=False)


main(sys.argv[1:])
