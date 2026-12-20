import { locale, t } from "./i18n.js?v=37";

const singleChapter = new Set(["Obadiah", "Philemon", "2 John", "3 John", "Jude"]);
const reference = /^(Cf\. )?((?:[1-3] )?[A-Z][a-z]+(?: of Songs)?)(?: (.+))?$/;

/** The Greek and Latin numbering, which many lectionaries print for the Psalms. */
export function vulgatePsalm(psalm, verse = 1) {
  if (psalm <= 8 || psalm >= 148) return psalm;
  if (psalm <= 10) return 9;
  if (psalm <= 113) return psalm - 1;
  if (psalm <= 115) return 113;
  if (psalm === 116) return verse < 10 ? 114 : 115;
  if (psalm === 147) return verse < 12 ? 146 : 147;
  return psalm - 1;
}

function psalmNumber(number, verse, order) {
  const vulgate = vulgatePsalm(number, verse);
  if (order === "hebrew" || vulgate === number) return String(number);
  return order === "vulgate" ? `${vulgate} (${number})` : `${number} (${vulgate})`;
}

function formatPassage(passage, book, { separator, psalter }) {
  const [chapter, ...verses] = passage.split(":");
  if (!verses.length && singleChapter.has(book)) return passage.replaceAll(/, | and /g, ".");
  const number = book === "Psalm" && /^\d+$/.test(chapter)
    ? psalmNumber(Number(chapter), Number.parseInt(verses[0], 10) || undefined, psalter) : chapter;
  if (!verses.length) return number;
  // A range into another chapter, as in "8:23-9:3", is easier to read with a spaced dash.
  const text = verses.join(":").replaceAll(/, | and /g, ".").replace(/-(?=\d+:)/, " – ").replaceAll(":", separator);
  return number + separator + text;
}

/** Writes an English citation such as "Isaiah 8:23-9:3" the way the chosen language prints it. */
export function formatCitation(citation, { books, citation: style } = locale) {
  if (!style) return citation;
  return citation.split(/;\s*(?=(?:Cf\. )?(?:[1-3] )?[A-Z][a-z])/).map((part) => {
    const match = part.match(reference);
    if (!match || !books[match[2]]) return part;
    const [, compare = "", book, passages] = match;
    const name = compare + books[book];
    return passages ? `${name} ${passages.split("; ").map((passage) => formatPassage(passage, book, style)).join("; ")}` : name;
  }).join("; ");
}

/** The calendar separates permitted alternatives with a pipe. */
export function formatAlternatives(citations) {
  return citations.split("|").map((citation) => formatCitation(citation.trim())).join(` ${t("readings.or")} `);
}

export function readingLabel(key, { readings } = locale) {
  const numbered = key.match(/^responsorial_psalm_(\d)$/);
  if (numbered) return `${readings.responsorial_psalm} ${numbered[1]}`;
  return readings[key] ?? key.replaceAll("_", " ");
}
