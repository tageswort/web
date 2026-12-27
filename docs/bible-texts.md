# Bible texts for the readings

Daily Readings can show the text of each reading. Readers choose the translation in Settings; the default is a translation in their language when one is available, and otherwise the references alone.

| Folder | Translation | Language | License | Numbering of the source |
|---|---|---|---|---|
| `web-catholic` | World English Bible (Catholic) | English | public domain | English (`eng`) |
| `douay-rheims` | Douay-Rheims (1899) | English | public domain | Vulgate (`vul`) |
| `vulgate` | Biblia Sacra Vulgata (Clementina, 1598) | Latin | public domain | Vulgate (`vul`) |

Only translations with all 73 books of the Catholic Bible are offered, since many readings come from Sirach, Wisdom, Tobit, Baruch, or Maccabees. No free translation of that kind was found for German, Italian, or Indonesian; readers there see the references and can choose the English or Latin text.

## Building

The texts come from eBible.org through the [Free Use Bible API](https://bible.helloao.org) and are served from this site, so readers' browsers don't contact anyone else. They aren't kept in Git. To build `public/bible`:

```sh
tools/bible-texts.sh
npm test
```

The script checks every download against a checksum and stops when a source has changed. With the texts built, the tests look up every reading of the bundled calendars in every edition; the few that an edition can't match are listed in `test/bible-text.test.js`, and any other fails the test. On GitHub the workflow "Bible texts" does both when the texts, the calendars' revision, or the tests change.

## Numbering

The calendar cites readings as the lectionary numbers them: the Psalms in Hebrew counting with their titles, Malachi 3:19-24, Joel in four chapters, and Daniel with its Greek parts (3:24-90, 13, and 14). `tools/bible-texts.mjs` renumbers every translation that way, so `/bible/<folder>/<BOOK>/<chapter>.json` holds `{ "<verse>": "<text>" }` with standard book codes and lectionary verse numbers:

- English numbering is mapped with the versification data of the Copenhagen Alliance, the same source as the [Bible index](bible-index.md). The doxology at the end of Romans 14 in some editions moves to Romans 16:25-27.
- The Vulgate's Psalms follow the Greek numbering, which `hebrewPsalm` converts; its other books use the Copenhagen Alliance's Vulgate mapping.
- Where the lectionary counts two verses of an edition as one, such as John 6:51, which is 6:51-52 in the Vulgate, that verse has the words of both. `corrections` lists the three places where the versification data doesn't fit these editions.

The lectionary sometimes divides a verse between two stanzas of a Psalm, as in Psalm 23:1-3a, 3b-4. The editions don't mark the halves, so the whole verse is shown, once. An ellipsis marks verses the lectionary leaves out, but not a number the edition doesn't have, such as Acts 8:37 in the World English Bible.

`public/data/numbering-web-catholic.json` lists the verses of the World English Bible that the lectionary counts differently, such as Psalm 46:10, which is 46:11 there. The daily verse keeps the number of its Bible, and the home page adds the lectionary's where they differ. The file comes from the same build as the texts, and the workflow checks that the two match.

Of the 2,066 readings in the 2026 and 2027 calendars, the World English Bible shows all. The Douay-Rheims and the Vulgate follow the Latin text, whose verses differ slightly in a few places, such as Psalm 16 in the Clementine edition; a reading they can't match says so instead of showing other verses. Esther's lettered chapters, such as Esther C:12, aren't numbered in any free edition and show the reference only.
