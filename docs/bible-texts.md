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

The script checks every download against a checksum and stops when a source has changed. With the texts built, the tests look up every reading of the bundled calendars in every edition. They also compare the first and last words of readings that an edition counts or divides in its own way, because finding every number doesn't prove that the words are the right ones. On GitHub the workflow "Bible texts" does both when the texts, the table of passages, the calendars' revision, or the tests change.

## Numbering

The calendar cites readings as the lectionary numbers them: the Psalms in Hebrew counting with their titles, Malachi 3:19-24, Joel in four chapters, and Daniel with its Greek parts (3:24-90, 13, and 14). `tools/bible-texts.mjs` renumbers every translation that way, so `/bible/<folder>/<BOOK>/<chapter>.json` holds `{ "<verse>": "<text>" }` with standard book codes and lectionary verse numbers:

- English numbering is mapped with the versification data of the Copenhagen Alliance, the same source as the [Bible index](bible-index.md). The doxology at the end of Romans 14 in some editions moves to Romans 16:25-27.
- The Vulgate's Psalms follow the Greek numbering, which `hebrewPsalm` converts; its other books use the Copenhagen Alliance's Vulgate mapping.
- Where the lectionary counts two verses of an edition as one, such as John 6:51, which is 6:51-52 in the Vulgate, that verse has the words of both. `corrections` lists the places where the versification data doesn't fit these editions. Most belong to the Greek part of Daniel in the World English Bible, whose verses stand in another order.
- Where an edition writes two verses as one, such as Psalm 16:10-11 in the Vulgate, the second number has an empty text (`joined`). The site shows the verse before it, once.

Sirach, Tobit, and Judith come down in versions of different length and order, so no rule leads from one count to the other. `public/assets/bible-passages.js` names the verses of each edition for every reading of the calendars from these books, and for a few others where an edition puts the last idea into the next verse. For example, Sirach 17:20-24 is 17:24-29 in the World English Bible and 17:20-28 in the Vulgate. A reading from these books that isn't in the table says that no text is available, and a test reports it.

The table and the corrections were made on 27 December 2026 by comparing the words of every reading in the three editions with each other. For the three books the Latin lectionary was the guide, whose list the calendar's source includes and which counts as the Vulgate does. The readings that AELF publishes for the same days were used to check what a passage contains. Sirach 17:1-15 follows the Latin list. In some verses an edition puts a few words before or after the point where the lectionary divides them. The whole verse is shown then.

The lectionary sometimes divides a verse between two stanzas of a Psalm, as in Psalm 23:1-3a, 3b-4. The editions don't mark the halves, so the whole verse is shown, once. An ellipsis marks verses the lectionary leaves out, but not a number the edition doesn't have, such as Acts 8:37 in the World English Bible.

`public/data/numbering-web-catholic.json` lists the verses of the World English Bible that the lectionary counts differently, such as Psalm 46:10, which is 46:11 there. The daily verse keeps the number of its Bible, and the home page adds the lectionary's where they differ. The file comes from the same build as the texts, and the workflow checks that the two match.

All three editions show every reading of the 2026 and 2027 calendars except two. These are citations of Esther with letters, such as Esther C:12, which aren't numbered in any free edition and show the reference only. The reading of Our Lady of Aparecida in Brazil, Esther 5:1b-2 and 7:2b-3, has a text in the Douay-Rheims and the Vulgate. The World English Bible follows the Greek in chapter 5, which is another text, so there it shows the reference only.
