/**
 * The text of the readings in free Catholic Bible translations hosted in /bible, numbered
 * as the lectionary numbers them (tools/bible-texts.mjs, docs/bible-texts.md).
 */

import { editionPassage } from "./bible-passages.js?v=60";

/** Editions with all 73 books of the Catholic Bible, by the language they are written in. */
export const bibleEditions = {
  "web-catholic": { language: "en", name: "World English Bible (Catholic)", license: "public domain" },
  "douay-rheims": { language: "en", name: "Douay-Rheims (1899)", license: "public domain", vulgate: true },
  vulgate: { language: "la", name: "Biblia Sacra Vulgata (Clementina, 1598)", license: "public domain", vulgate: true },
};

/** The editions a reader can choose, those in their language first, and the one chosen by default. */
export function editionChoices(language) {
  const ids = Object.keys(bibleEditions);
  const own = ids.filter((id) => bibleEditions[id].language === language);
  return { choices: [...own, ...ids.filter((id) => !own.includes(id))], preferred: own[0] ?? "none" };
}

const reference = /^(?:Cf\. )?((?:[1-3] )?[A-Z][a-z]+(?: of Songs)?) (\d.*)$/;

/**
 * The verses a citation such as "Isaiah 8:23-9:3" or "Psalm 51:3-4, 12-13" names, as spans
 * { book, chapter, from, to } with the standard book code. Null for a form it can't read,
 * such as the lettered chapters of Esther.
 */
export function citationSpans(citation, bookCodes) {
  const spans = [];
  let book;
  // After a semicolon comes another chapter, or another book, as in "Psalm 42:2, 3; Psalm 43:3, 4".
  for (const whole of citation.trim().split(/;\s*/)) {
    const named = whole.match(reference);
    if (named) book = bookCodes[named[1]];
    if (!book) return null;
    const part = named ? named[2] : whole;
    // In Esther the letters number verses of the Greek text, as in "4:17k", not parts of verse 17.
    if (book === "EST" && /\d[a-z]/.test(part)) return null;
    const single = ["OBA", "PHM", "2JN", "3JN", "JUD"].includes(book);
    // In a book of one chapter, such as Jude, the numbers are verses.
    const chapterMatch = single && !part.includes(":") ? ["", "1", part] : part.match(/^(\d+)(?:\s*:\s*(.+))?$/);
    if (!chapterMatch) return null;
    let chapter = Number(chapterMatch[1]);
    let verses = chapterMatch[2];
    if (verses === undefined) {
      // "Jude 17" is a verse; "Psalm 23" is the whole psalm.
      spans.push(single ? { book, chapter: 1, from: chapter, to: chapter } : { book, chapter, from: 1, to: Infinity, whole: true });
      continue;
    }
    for (const piece of verses.split(/\s*,\s*|\s+and\s+/)) {
      // Letters name parts of a verse, as in "6b-8" or "1b-e"; the whole verse is shown.
      const letters = piece.match(/^(\d+)[a-z]+-[a-z]+$/);
      if (letters) {
        spans.push({ book, chapter, from: Number(letters[1]), to: Number(letters[1]) });
        continue;
      }
      const range = piece.match(/^(\d+)[a-z]*(?:\s*[-–—]\s*(?:(\d+):)?(\d+)[a-z]*)?$/);
      if (!range) return null;
      const from = Number(range[1]);
      if (range[2]) {
        // A range into another chapter, as in "8:23-9:3".
        const last = Number(range[2]);
        spans.push({ book, chapter, from, to: Infinity });
        for (let between = chapter + 1; between < last; between++) spans.push({ book, chapter: between, from: 1, to: Infinity });
        chapter = last;
        spans.push({ book, chapter, from: 1, to: Number(range[3]) });
      } else {
        spans.push({ book, chapter, from, to: range[3] ? Number(range[3]) : from });
      }
    }
  }
  return spans;
}

/**
 * The verses of the spans from the chapters loaded, as [{ book, chapter, verse, text, skipped }],
 * or null if any is missing. A verse the lectionary divides between two stanzas, as in "3a, 3b-4",
 * comes once, since the editions don't mark its halves. An empty text means that the words stand in the
 * verse before, which is shown for it. `skipped` says that the reading leaves out verses just before
 * this one; a number the edition itself doesn't have isn't left out.
 */
export function selectVerses(spans, chapters) {
  const verses = [];
  const shown = new Set();
  for (const span of spans) {
    const { book, chapter, from, to } = span;
    const text = chapters.get(`${book} ${chapter}`);
    if (!text) return null;
    const numbers = Object.keys(text).map(Number).filter((verse) => verse >= from && verse <= to).sort((a, b) => a - b);
    // A whole psalm needs no verse 1, since some editions don't number its title.
    if (!numbers.length || (to !== Infinity && !numbers.includes(to)) || (!numbers.includes(from) && !span.whole)) return null;
    for (const number of numbers) {
      const verse = text[number] === "" ? number - 1 : number;
      const id = `${book} ${chapter}:${verse}`;
      if (shown.has(id)) continue;
      shown.add(id);
      const previous = verses.at(-1);
      const skipped = Boolean(previous) && (previous.book !== book || (previous.chapter === chapter
        && (verse < previous.verse || Object.keys(text).some((other) => text[other] && Number(other) > previous.verse && Number(other) < verse))));
      verses.push({ book, chapter, verse, text: text[verse], skipped });
    }
  }
  return verses;
}

const downloads = new Map();
/** A chapter, or null if the edition doesn't have it. Any other failure throws and is asked for again next time. */
function chapterFile(edition, book, chapter) {
  // The version keeps a browser from using an older text with a newer table of passages.
  const url = `/bible/${edition}/${book}/${chapter}.json?v=60`;
  if (!downloads.has(url)) {
    const download = fetch(url).then((response) => {
      if (response.status === 404) return null;
      if (!response.ok) throw new Error(`${url}: ${response.status}`);
      return response.json();
    });
    downloads.set(url, download);
    download.catch(() => downloads.delete(url));
  }
  return downloads.get(url);
}

/** The text of a citation in an edition, or null when the edition can't show it. Throws when it couldn't be loaded. */
export async function loadPassage(edition, citation, bookCodes) {
  if (!Object.hasOwn(bibleEditions, edition)) return null;
  const passage = editionPassage(citation, bibleEditions[edition].vulgate);
  const spans = passage && citationSpans(passage, bookCodes);
  if (!spans) return null;
  const chapters = new Map();
  for (const key of new Set(spans.map(({ book, chapter }) => `${book} ${chapter}`))) {
    const [book, chapter] = key.split(" ");
    chapters.set(key, await chapterFile(edition, book, chapter));
  }
  return selectVerses(spans, chapters);
}
