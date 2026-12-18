# Bible index

`public/data/bible-index.json`, served at `https://tageswort.com/data/bible-index.json`, lists the 73 books of the Catholic Bible with the number of verses in each chapter. It doesn't depend on a language or a translation, so any project can use it to check a reference before it looks the text up.

```json
{
  "format": "tageswort.bible-index/1",
  "source": { "name": "...", "url": "...", "license": "CC BY-SA 4.0", "commit": "..." },
  "changes": ["..."],
  "books": [
    { "id": "GEN", "name": "Genesis", "chapters": [31, 25, 24] },
    { "id": "JHN", "name": "John", "chapters": [51, 25, 36] }
  ]
}
```

- `id` is the standard book code of USFM and Paratext, such as `PSA` or `1CO`.
- `name` is the English name the site uses in citations, such as `Psalm` or `1 Corinthians`.
- `chapters[n - 1]` is the last verse of chapter `n`.

Catholic Bibles number some passages differently: the Psalms in Hebrew or Greek counting, with or without their titles, Malachi 3 and 4, Joel 2 to 4, and the Greek parts of Esther and Daniel. The index takes the highest count of the Hebrew (`org`), English (`eng`), Septuagint (`lxx`), and Vulgate (`vul`) versifications for every chapter. A reference that is right in any of them passes, and one past the end of every one, such as John 3:99 or Psalm 151, doesn't.

## Source and license

The index is built from the versification mappings of the Copenhagen Alliance Versification Working Group (United Bible Societies, SIL, Tyndale House, YouVersion, and others) and shares their license, [CC BY-SA 4.0](../public/data/bible-index.LICENSE). The file states the commit it was built from and the changes made. To rebuild it:

```sh
base=https://raw.githubusercontent.com/Copenhagen-Alliance/versification-specification/master/versification-mappings/standard-mappings
mkdir -p /tmp/vrs && for scheme in org eng lxx vul; do curl -sL -o /tmp/vrs/$scheme.json $base/$scheme.json; done
node tools/bible-index.mjs /tmp/vrs <commit> > public/data/bible-index.json
```

## Checking references

`public/assets/references.js` reads references as people type them in the site's languages, such as `Yoh 3:16`, `Joh 3,16`, `Mt 5:1-12a`, `Mzm 23 (22):1`, or `Is 8, 23b – 9, 3`, and reports only clear mistakes:

- A book is matched by its English name, its name in the reader's language, or its standard code. Abbreviations match when their letters appear in order in a name, so `Mt` is Matthew and `Mzm` is Mazmur.
- When an abbreviation fits several books, as `Jn` fits John and Jonah, a reference counts as wrong only if it is wrong for all of them.
- A name with a letter or two wrong, such as `Matius` typed as `Matiuss`, gets a suggestion.
- Text that doesn't look like a reference is left alone.

The Liturgy Helper uses it, together with the song list, to check a plan quietly before it is printed, emailed, or downloaded. Nothing leaves the browser for this.
