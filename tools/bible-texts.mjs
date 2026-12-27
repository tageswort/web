#!/usr/bin/env node
// Builds public/bible/<edition>/<BOOK>/<chapter>.json from an open Bible translation, with the
// verses numbered as the Catholic lectionary numbers them, so a reading such as "Psalm 51:3-4"
// finds the same verses in every edition. See docs/bible-texts.md.
//
//   node tools/bible-texts.mjs <complete.json from bible.helloao.org> <versification folder> <scheme> <edition> <output folder> [<numbering file>]
//
// The optional numbering file tells where the lectionary counts a verse differently from the edition.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// Book codes of the edition that the site keeps under another code.
const sameBook = { ESG: "EST", DAG: "DAN" };

// Places where the versification data doesn't fit the editions here, as "verse of the edition": "verse of the original".
// Two verses with the same target become one. Every place was read in the editions (docs/bible-texts.md).
export const corrections = {
  eng: {
    // English Bibles begin Isaiah 64 with words that belong to 63:19, and divide 2 Corinthians 13:12 in two.
    "ISA 64:1": "ISA 63:19", "2CO 13:13": "2CO 13:12", "2CO 13:14": "2CO 13:13",
    // The Greek Daniel of the World English Bible has the song of the three young men in another order, S3Y in the original
    // numbering, and none of its verses for 3:69. After it, the book counts like other English Bibles.
    "DAG 3:24-51": "S3Y 1:1-28", "DAG 3:52": "S3Y 1:29", "DAG 3:53": "S3Y 1:29", "DAG 3:54": "S3Y 1:30", "DAG 3:55": "S3Y 1:32",
    "DAG 3:56": "S3Y 1:31", "DAG 3:57-58": "S3Y 1:33-34", "DAG 3:59": "S3Y 1:36", "DAG 3:60": "S3Y 1:35", "DAG 3:61-67": "S3Y 1:37-43",
    "DAG 3:68": "S3Y 1:45", "DAG 3:69-70": "S3Y 1:48-49", "DAG 3:71": "S3Y 1:44", "DAG 3:72": "S3Y 1:47", "DAG 3:73-76": "S3Y 1:50-53",
    "DAG 3:77": "S3Y 1:55", "DAG 3:78": "S3Y 1:54", "DAG 3:79-90": "S3Y 1:56-67", "DAG 3:91-97": "DAN 3:24-30",
    "DAG 4:1-3": "DAN 3:31-33", "DAG 4:4-37": "DAN 4:1-34", "DAG 5:31": "DAN 6:1", "DAG 6:1-28": "DAN 6:2-29",
  },
  // The Latin ones keep all of Isaiah 8:22 apart from 8:23, number Jonah 2 as the lectionary does, end Job with verse 16, and
  // have a sentence before Wisdom 6:1 that the lectionary doesn't count. Demas leaves in 2 Timothy 4:9, elsewhere in 4:10.
  vul: { "ISA 8:22": "ISA 8:22", "JON 2:1-10": "JON 2:1-10", "JOB 42:16": "JOB 42:16", "WIS 6:1": "WIS 5:23", "2TI 4:9": "2TI 4:10" },
  // The Douay-Rheims divides a few chapters in its own way.
  "douay-rheims": { "ISA 45:24": "ISA 45:23", "ISA 45:25-26": "ISA 45:24-25", "1TH 4:12-17": "1TH 4:13-18", "2TH 2:11-16": "2TH 2:12-17" },
};

// Verses of the lectionary whose words an edition has at the end of the verse before.
export const joined = {
  vul: ["JOB 42:17", "PSA 44:23", "PSA 56:12"],
  "douay-rheims": ["1TH 4:12", "2TH 2:11"],
  vulgate: ["JHN 11:57", "PSA 16:11"],
};

// Lettered verses, such as the Greek additions in Esther 1:1a, aren't numbered verses and are left out.
function parseReference(text) {
  const match = text.match(/^(\w+) (\d+):(\d+)(?:-(\d+))?$/);
  if (!match) return null;
  const [, book, chapter, first, last = first] = match;
  return { book, chapter: Number(chapter), first: Number(first), last: Number(last) };
}

/**
 * Turns the mappedVerses of a versification into a function from its numbering to the
 * original one. A longer range wins over a single verse that overlaps it, such as a title.
 * A verse that the original letters has no number there, so it becomes null.
 */
export function mapping(mappedVerses, { skip = [] } = {}) {
  const ranges = Object.entries(mappedVerses).map(([from, to]) => [parseReference(from), parseReference(to)])
    .filter(([from]) => from && !skip.includes(from.book))
    .sort(([a], [b]) => (b.last - b.first) - (a.last - a.first));
  return (book, chapter, verse) => {
    for (const [from, to] of ranges) {
      if (from.book === book && from.chapter === chapter && verse >= from.first && verse <= from.last) {
        return to && [to.book, to.chapter, to.first + verse - from.first];
      }
    }
    return [book, chapter, verse];
  };
}

/**
 * The Hebrew number of a Psalm verse in the Clementine Vulgate and the Douay-Rheims, which
 * number the Psalms as the Greek Bible does and count the titles, as Hebrew Bibles do.
 */
export function hebrewPsalm(psalm, verse) {
  // These editions divide the end of Psalm 2 and, in the Douay-Rheims, of 43 and 126 where the Hebrew doesn't.
  if (psalm === 2) return [2, Math.min(verse, 12)];
  if (psalm === 42) return [43, Math.min(verse, 5)];
  if (psalm === 125) return [126, Math.min(verse, 6)];
  // They count the title of Psalm 11 apart, and join two verses in 44 and 56.
  if (psalm === 10) return [11, Math.max(verse - 1, 1)];
  if (psalm === 43 && verse >= 23) return [44, verse + 1];
  if (psalm === 55 && verse >= 12) return [56, verse + 1];
  if (psalm <= 8 || psalm >= 148) return [psalm, verse];
  if (psalm === 9) return verse <= 21 ? [9, verse] : [10, verse - 21];
  if (psalm <= 112) return [psalm + 1, verse];
  if (psalm === 113) return verse <= 8 ? [114, verse] : [115, verse - 8];
  if (psalm === 114) return [116, verse];
  if (psalm === 115) return [116, verse + 9];
  if (psalm <= 145) return [psalm + 1, verse];
  if (psalm === 146) return [147, verse];
  return [147, verse + 11];
}

/**
 * From the original numbering to the lectionary's: Daniel keeps its Greek parts as in
 * Catholic Bibles (3:24-90, 13, and 14), and the Letter of Jeremiah is Baruch 6.
 */
export function lectionaryNumber(book, chapter, verse) {
  if (book === "S3Y") return ["DAN", 3, verse + 23];
  if (book === "DAN" && chapter === 3 && verse >= 24) return ["DAN", 3, verse + 67];
  if (book === "SUS") return ["DAN", 13, verse];
  if (book === "BEL") return ["DAN", 14, verse];
  if (book === "LJE") return ["BAR", 6, verse];
  return [sameBook[book] ?? book, chapter, verse];
}

/**
 * The plain text of a verse: its words, without notes, and without the brackets some editions use. The Hebrew letters
 * of Psalm 119, marked as descriptive, are headings of the verse after.
 */
export function verseText(content) {
  return content.map((part) => (typeof part === "string" ? part : part?.descriptive ? "" : part?.text ?? ""))
    .join(" ").replace(/[[\]]/g, "").replace(/\s+/g, " ").trim();
}

/** `moved(book, [chapter, verse], [chapter, verse])` hears the number of each verse in the edition and in the lectionary. */
export function lectionaryChapters(translation, toOriginal, moved = () => {}) {
  const books = new Map();
  for (const book of translation.books) {
    for (const { chapter } of book.chapters) {
      for (const item of chapter.content) {
        if (item.type !== "verse" || !Number.isInteger(item.number) || item.number < 1) continue;
        const text = verseText(item.content);
        if (!text) continue;
        const original = toOriginal(book.id, chapter.number, item.number);
        if (!original) continue;
        const [target, number, verse] = lectionaryNumber(...original);
        if (!books.has(target)) books.set(target, new Map());
        const chapters = books.get(target);
        if (!chapters.has(number)) chapters.set(number, {});
        const verses = chapters.get(number);
        // Where the lectionary counts two verses of the edition as one, it has the words of both.
        moved(target, [chapter.number, item.number], [number, verse]);
        verses[verse] = verses[verse] === undefined ? text : `${verses[verse]} ${text}`;
      }
    }
  }
  // Some editions end Romans 14 with the doxology that Catholic Bibles print as Romans 16:25-27.
  const romans = books.get("ROM");
  if (romans?.get(14)?.[26] && romans.get(16) && !romans.get(16)[25]) {
    for (const verse of [24, 25, 26]) {
      moved("ROM", [14, verse], [16, verse + 1]);
      romans.get(16)[verse + 1] = romans.get(14)[verse];
      delete romans.get(14)[verse];
    }
  }
  return books;
}

/** Marks the numbers whose words stand in the verse before with an empty text, so a reading that names them finds them there. */
export function markJoined(books, places) {
  for (const place of places) {
    const { book, chapter, first } = parseReference(place);
    const verses = books.get(book)?.get(chapter);
    if (!verses?.[first - 1] || verses[first] !== undefined) throw new Error(`${place} isn't joined to the verse before`);
    verses[first] = "";
  }
  return books;
}

/** Collects the verses that change their number, as runs [chapter, first, last, lectionary chapter, lectionary first] by book. */
export function numberingRuns() {
  const places = new Map();
  return {
    moved(book, from, to) {
      places.set(`${book} ${from.join(":")}`, { book, from, to });
    },
    runs() {
      const books = {};
      for (const { book, from: [chapter, verse], to: [toChapter, toVerse] } of places.values()) {
        if (chapter === toChapter && verse === toVerse) continue;
        const runs = books[book] ??= [];
        const last = runs.at(-1);
        if (last && last[0] === chapter && last[2] === verse - 1 && last[3] === toChapter && last[4] + verse - last[1] === toVerse) last[2] = verse;
        else runs.push([chapter, verse, verse, toChapter, toVerse]);
      }
      return books;
    },
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [source, folder, scheme, edition, output, numberingFile] = process.argv.slice(2);
  if (!source || !folder || !scheme || !edition || !output) {
    console.error("Usage: node tools/bible-texts.mjs <complete.json> <versification folder> <eng|vul|org> <edition> <output folder>");
    process.exit(2);
  }
  const translation = JSON.parse(readFileSync(source, "utf8"));
  let toOriginal = (book, chapter, verse) => [book, chapter, verse];
  if (scheme !== "org") {
    const mapped = { ...JSON.parse(readFileSync(join(folder, `${scheme}.json`), "utf8")).mappedVerses, ...corrections[scheme], ...corrections[edition] };
    // The Vulgate's Psalms follow the table above; its other books follow the mapping.
    const others = mapping(mapped, { skip: scheme === "vul" ? ["PSA"] : [] });
    toOriginal = scheme === "vul" ? (book, chapter, verse) => (book === "PSA" ? ["PSA", ...hebrewPsalm(chapter, verse)] : others(book, chapter, verse)) : others;
  }
  const target = join(output, edition);
  rmSync(target, { recursive: true, force: true });
  const numbering = numberingRuns();
  let files = 0;
  const books = markJoined(lectionaryChapters(translation, toOriginal, numbering.moved), [...joined[scheme] ?? [], ...joined[edition] ?? []]);
  for (const [book, chapters] of books) {
    mkdirSync(join(target, book), { recursive: true });
    for (const [chapter, verses] of chapters) {
      writeFileSync(join(target, book, `${chapter}.json`), JSON.stringify(verses) + "\n");
      files++;
    }
  }
  if (numberingFile) {
    const names = Object.fromEntries(JSON.parse(readFileSync(new URL("../public/data/bible-index.json", import.meta.url), "utf8")).books.map(({ id, name }) => [id, name]));
    const moved = Object.entries(numbering.runs()).map(([book, runs]) => `    ${JSON.stringify(names[book])}: ${JSON.stringify(runs)}`);
    const head = { format: "tageswort.numbering/1", translation: translation.translation.englishName, license: "CC BY-SA 4.0, see bible-index.LICENSE",
      columns: ["chapter", "first verse", "last verse", "lectionary chapter", "lectionary first verse"] };
    writeFileSync(numberingFile, `${JSON.stringify(head, null, 2).replace(/\n\}$/, "")},\n  "books": {\n${moved.join(",\n")}\n  }\n}\n`);
  }
  console.error(`${edition}: ${files} chapters`);
}
