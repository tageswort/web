/**
 * Bible references as people type them, in any of the site's languages, checked against
 * the language-independent Bible index in /data/bible-index.json (docs/bible-index.md).
 * Only clear mistakes are reported: a book that doesn't exist, or a chapter or verse past
 * its end in every common Catholic numbering.
 */
let download;

export function loadBibleIndex() {
  download ??= fetch("/data/bible-index.json").then((response) => (response.ok ? response.json() : null)).catch(() => null)
    .then((index) => {
      if (!index) download = undefined;
      return index;
    });
  return download;
}

// Lowercase letters and digits only, keeping accents, so "Jó" (Job) and "Jo" (John in Portuguese) differ.
const exactForm = (text) => text.normalize("NFC").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

/** Lowercase letters and digits only, without accents, so "1 Kor." and "1kor" compare equal. */
export function fold(text) {
  return text.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
}

/**
 * Names a book may be typed as: its English name as used in citations, its name in each
 * given language, and its standard code, as { "John": { names: ["john", "yohanes"], code: "jhn" } }.
 */
export function bookAliases(index, ...languages) {
  return Object.fromEntries(index.books.map(({ id, name }) => {
    const names = [name, ...languages.map((books) => books?.[name]).filter(Boolean)];
    return [name, { names: [...new Set(names.map(fold))], exact: new Set(names.map(exactForm)), code: fold(id) }];
  }));
}

// 3 for the whole name with its accents, 2 for its beginning, 1 for an abbreviation whose letters appear in
// order, such as "mt" for Matthew or "mzm" for Mazmur. The leading number must be the same.
function matchScore(typed, alias) {
  const [, typedNumber, typedLetters] = typed.match(/^(\d*)(.*)$/);
  const [, aliasNumber, aliasLetters] = alias.match(/^(\d*)(.*)$/);
  if (typedNumber !== aliasNumber || typedLetters.length < 2 || typedLetters[0] !== aliasLetters[0]) return 0;
  if (aliasLetters.startsWith(typedLetters)) return 2;
  let at = 0;
  for (const letter of aliasLetters) if (letter === typedLetters[at]) at++;
  return at === typedLetters.length ? 1 : 0;
}

/** The books a typed name can mean, the likeliest first. */
export function findBooks(typed, aliases) {
  const name = fold(typed);
  const exact = exactForm(typed);
  const scored = Object.entries(aliases).map(([book, { names, exact: whole, code }], order) => {
    // A standard code such as JHN counts only when typed in full.
    if (name === code || whole.has(exact)) return { book, order, score: 3, length: exact.length };
    const best = names.reduce((top, alias) => {
      const score = matchScore(name, alias);
      return score > top.score || (score === top.score && score && alias.length < top.length) ? { score, length: alias.length } : top;
    }, { score: 0, length: Infinity });
    return { book, order, ...best };
  }).filter((entry) => entry.score);
  const top = Math.max(0, ...scored.map((entry) => entry.score));
  return scored.filter((entry) => entry.score === top)
    .sort((a, b) => a.length - b.length || a.order - b.order).map((entry) => entry.book);
}

function distance(a, b) {
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) row[j] = Math.min(previous[j] + 1, row[j - 1] + 1, previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    previous = row;
  }
  return previous[b.length];
}

/** A book name with one or two letters wrong, such as "Mathew", for a suggestion. */
function nearBook(typed, aliases) {
  const name = fold(typed);
  if (name.replace(/\d/g, "").length < 4) return undefined;
  const allowed = name.length >= 7 ? 2 : 1;
  let best;
  for (const [book, { names }] of Object.entries(aliases)) {
    for (const alias of names) {
      const away = distance(name, alias);
      if (away <= allowed && (!best || away < best.away)) best = { book, away };
    }
  }
  return best?.book;
}

const dash = /^\s*[-‐‑–—]\s*/;
const spacedDash = /^\s+[-–—]\s+|^\s*[–—]\s*/;
// A book, a chapter, an optional Greek psalm number in brackets, and verses.
const shape = /^\s*(?:(?:cf|vgl|bdk|lih)\.?\s+)?((?:[1-4]\s*)?\p{L}[\p{L}.'’ ]*?)\.?\s*(\d{1,3})(?:\s*\(\s*\d{1,3}\s*\))?(.*)$/u;
const followOn = /^\s*(\d{1,3})(?:\s*\(\s*\d{1,3}\s*\))?(.*)$/u;

/**
 * The chapters and verses a passage names, as [[chapter, verse | null], ...].
 * "8:23-9:3" names 8:23 and 9:3; "5,1-12.14" names 5:1, 5:12, and 5:14.
 */
export function passagePoints(chapter, rest, singleChapter) {
  const points = [];
  let text = rest;
  const separator = text.match(/^\s*([:,])\s*(?=\d)/)?.[1];
  if (!separator) {
    // A whole chapter, a range of chapters, or a verse of a book with one chapter.
    const range = text.match(/^\s*[-‐‑–—]\s*(\d{1,3})/);
    if (singleChapter) points.push([1, chapter], ...(range ? [[1, Number(range[1])]] : []));
    else points.push([chapter, null], ...(range ? [[Number(range[1]), null]] : []));
    return points;
  }
  text = text.replace(/^\s*[:,]\s*/, "");
  let current = chapter;
  while (text) {
    const number = text.match(/^(\d{1,3})[a-z]?/);
    if (!number) break;
    text = text.slice(number[0].length);
    const value = Number(number[1]);
    // Another chapter: "9:3" anywhere, or "9, 3" after a spaced dash where commas also separate verses.
    const next = text.match(/^\s*([:,])\s*(\d{1,3})/);
    if (next && (next[1] === ":" ? separator === ":" : separator === "," && points.lastDash)) {
      current = value;
      text = text.slice(next[0].length - next[2].length);
      points.lastDash = false;
      continue;
    }
    points.push([current, value]);
    const range = text.match(dash);
    points.lastDash = Boolean(range && text.match(spacedDash));
    if (range) text = text.slice(range[0].length);
    else {
      const between = text.match(/^\s*[,.]\s*/);
      if (!between) break;
      text = text.slice(between[0].length);
    }
  }
  return points;
}

function firstProblem(book, points, index) {
  const chapters = index.books.find((entry) => entry.name === book)?.chapters;
  if (!chapters) return null;
  for (const [chapter, verse] of points) {
    if (chapter < 1 || chapter > chapters.length) return { kind: "chapter", book, chapter, count: chapters.length };
    if (verse !== null && verse > chapters[chapter - 1]) return { kind: "verse", book, chapter, verse, count: chapters[chapter - 1] };
  }
  return null;
}

/**
 * Problems in a text of references separated by semicolons, such as "Yoh 3:16-18; 4:8".
 * Text that doesn't look like a reference is left alone.
 */
export function referenceProblems(text, index, aliases) {
  const problems = [];
  let books = [];
  for (const part of text.split(";")) {
    const reference = part.trim();
    let match = reference.match(shape);
    let typed;
    if (match) {
      typed = match[1].trim();
      books = findBooks(typed, aliases);
      if (!books.length) {
        const suggestion = nearBook(typed, aliases);
        if (suggestion) problems.push({ kind: "book", reference, typed, suggestion });
        continue;
      }
    } else if (books.length && (match = reference.match(followOn))) {
      match = [match[0], null, match[1], match[2]];
    } else {
      books = [];
      continue;
    }
    const chapter = Number(match[2]);
    const found = books.map((book) => {
      const single = index.books.find((entry) => entry.name === book)?.chapters.length === 1;
      return firstProblem(book, passagePoints(chapter, match[3], single), index);
    });
    // A reference is wrong only if it is wrong for every book the name can mean.
    if (found.every(Boolean)) problems.push({ ...found[0], reference });
  }
  return problems;
}
