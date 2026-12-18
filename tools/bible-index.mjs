#!/usr/bin/env node
// Builds public/data/bible-index.json, a language-independent index of the books, chapters,
// and verses of the Catholic Bible, from the versification mappings of the Copenhagen Alliance.
// See docs/bible-index.md.
//
//   node tools/bible-index.mjs <folder with org.json eng.json lxx.json vul.json> <commit> > public/data/bible-index.json
import { readFileSync } from "node:fs";
import { join } from "node:path";

export const source = {
  name: "Copenhagen Alliance versification mappings",
  url: "https://github.com/Copenhagen-Alliance/versification-specification/tree/master/versification-mappings/standard-mappings",
  license: "CC BY-SA 4.0",
};
export const schemes = ["org", "eng", "lxx", "vul"];

// The 73 books in the order of Catholic Bibles, with the English names the site uses for citations.
// A book can combine several standard books, as Daniel does with its Greek parts.
export const catholicBooks = [
  ["GEN", "Genesis"], ["EXO", "Exodus"], ["LEV", "Leviticus"], ["NUM", "Numbers"], ["DEU", "Deuteronomy"], ["JOS", "Joshua"],
  ["JDG", "Judges"], ["RUT", "Ruth"], ["1SA", "1 Samuel"], ["2SA", "2 Samuel"], ["1KI", "1 Kings"], ["2KI", "2 Kings"],
  ["1CH", "1 Chronicles"], ["2CH", "2 Chronicles"], ["EZR", "Ezra"], ["NEH", "Nehemiah"], ["TOB", "Tobit"], ["JDT", "Judith"],
  ["EST", "Esther", ["ESG"]], ["1MA", "1 Maccabees"], ["2MA", "2 Maccabees"], ["JOB", "Job"], ["PSA", "Psalm"], ["PRO", "Proverbs"],
  ["ECC", "Ecclesiastes"], ["SNG", "Song of Songs"], ["WIS", "Wisdom"], ["SIR", "Sirach"], ["ISA", "Isaiah"], ["JER", "Jeremiah"],
  ["LAM", "Lamentations"], ["BAR", "Baruch"], ["EZK", "Ezekiel"], ["DAN", "Daniel", ["DAG"]], ["HOS", "Hosea"], ["JOL", "Joel"],
  ["AMO", "Amos"], ["OBA", "Obadiah"], ["JON", "Jonah"], ["MIC", "Micah"], ["NAM", "Nahum"], ["HAB", "Habakkuk"],
  ["ZEP", "Zephaniah"], ["HAG", "Haggai"], ["ZEC", "Zechariah"], ["MAL", "Malachi"], ["MAT", "Matthew"], ["MRK", "Mark"],
  ["LUK", "Luke"], ["JHN", "John"], ["ACT", "Acts"], ["ROM", "Romans"], ["1CO", "1 Corinthians"], ["2CO", "2 Corinthians"],
  ["GAL", "Galatians"], ["EPH", "Ephesians"], ["PHP", "Philippians"], ["COL", "Colossians"], ["1TH", "1 Thessalonians"],
  ["2TH", "2 Thessalonians"], ["1TI", "1 Timothy"], ["2TI", "2 Timothy"], ["TIT", "Titus"], ["PHM", "Philemon"], ["HEB", "Hebrews"],
  ["JAS", "James"], ["1PE", "1 Peter"], ["2PE", "2 Peter"], ["1JN", "1 John"], ["2JN", "2 John"], ["3JN", "3 John"], ["JUD", "Jude"],
  ["REV", "Revelation"],
];

// Changes to the source, stated in the index as its license asks.
export const changes = [
  "Each chapter has the highest verse count of the org, eng, lxx, and vul versifications, so a reference that is right in any of them passes.",
  "Esther includes its Greek parts (ESG) and the chapters 11-16 of the Clementine Vulgate (12, 6, 18, 19, 19, 24 verses); Daniel includes its Greek parts (DAG); Baruch has six chapters with the Letter of Jeremiah.",
  "Psalms ends with Psalm 150 and Sirach with chapter 51, as in Catholic Bibles.",
];
const lastChapter = { PSA: 150, SIR: 51 };
const extraChapters = { EST: [12, 6, 18, 19, 19, 24] };

export function bibleIndex(mappings, commit) {
  const books = catholicBooks.map(([id, name, parts = []]) => {
    const chapters = [];
    for (const scheme of schemes) {
      for (const code of [id, ...parts]) {
        (mappings[scheme][code] ?? []).forEach((count, index) => { chapters[index] = Math.max(chapters[index] ?? 0, Number(count)); });
      }
    }
    for (const count of extraChapters[id] ?? []) chapters.push(count);
    if (!chapters.length) throw new Error(`No versification for ${id}`);
    return { id, name, chapters: chapters.slice(0, lastChapter[id] ?? chapters.length) };
  });
  return { format: "tageswort.bible-index/1", source: { ...source, commit }, changes, books };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [folder, commit] = process.argv.slice(2);
  if (!folder || !commit) {
    console.error("Usage: node tools/bible-index.mjs <folder with org.json eng.json lxx.json vul.json> <commit>");
    process.exit(2);
  }
  const mappings = Object.fromEntries(schemes.map((scheme) => [scheme, JSON.parse(readFileSync(join(folder, `${scheme}.json`), "utf8")).maxVerses]));
  const index = bibleIndex(mappings, commit);
  // One book per line keeps the file small and its changes easy to read.
  const lines = index.books.map((book) => "    " + JSON.stringify(book));
  const head = JSON.stringify({ ...index, books: [] }, null, 2).replace(/"books": \[\]\n\}$/, "");
  process.stdout.write(`${head}"books": [\n${lines.join(",\n")}\n  ]\n}\n`);
}
