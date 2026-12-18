#!/usr/bin/env node
// Turns a spreadsheet of songs into a Tageswort song list. See docs/song-lists.md.
//
//   node tools/song-list-from-csv.mjs songs.csv --id kki-auckland --name "KKI Auckland" \
//     --language id --songbook "ps=Puji Syukur=PS" > kki-auckland.json
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { repertoireFormat, validateRepertoire } from "../public/assets/repertoire.js";

/**
 * Reads comma-separated values with quoted fields, as spreadsheets save them. Spreadsheets
 * set to German, Dutch, French, or Indonesian often separate with semicolons instead.
 */
export function parseCSV(text, separator = guessSeparator(text)) {
  const rows = [[]];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') field += text[++i];
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === separator) rows.at(-1).push(field), field = "";
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      rows.at(-1).push(field), field = "";
      rows.push([]);
    } else field += c;
  }
  if (field || rows.at(-1).length) rows.at(-1).push(field);
  return rows.filter((row) => row.some((cell) => cell.trim()));
}

function guessSeparator(text) {
  const header = text.split(/\r?\n/, 1)[0];
  return (header.match(/;/g)?.length ?? 0) > (header.match(/,/g)?.length ?? 0) ? ";" : ",";
}

const words = (cell = "") => cell.split(/[\s,;]+/).filter(Boolean);

export function songListFromCSV(text, { id, name, language, songbook = [] }) {
  const [header, ...rows] = parseCSV(text.replace(/^\uFEFF/, ""));
  const column = Object.fromEntries(header.map((title, index) => [title.trim().toLowerCase(), index]));
  if (column.title === undefined || column.parts === undefined) throw new Error("The first row must name at least the columns title and parts.");
  const cell = (row, title) => column[title] === undefined ? "" : (row[column[title]] ?? "").trim();
  let songbooks = songbook.map((entry) => {
    const [bookId, title, short] = entry.split("=");
    return { id: bookId, title, ...(short ? { short } : {}) };
  });
  const songs = rows
    .filter((row) => column.approved === undefined || cell(row, "approved").toLowerCase() === "yes")
    .map((row) => Object.fromEntries(Object.entries({
      title: cell(row, "title"),
      book: cell(row, "book").toLowerCase() || undefined,
      number: cell(row, "number") || undefined,
      // Only a language other than the list's is written, such as la for a Latin chant.
      language: [cell(row, "language").toLowerCase()].find((code) => code && code !== language),
      parts: words(cell(row, "parts")),
      seasons: words(cell(row, "seasons").toUpperCase()),
      celebrations: words(cell(row, "celebrations")),
      themes: words(cell(row, "themes").toLowerCase()),
      note: cell(row, "note") || undefined,
    }).filter(([key, value]) => value !== undefined && (key === "parts" || !Array.isArray(value) || value.length))));
  // Without songbook titles, a book is shown by its id, such as PS for ps.
  if (!songbook.length) songbooks = [...new Set(songs.map((song) => song.book).filter(Boolean))].map((book) => ({ id: book, title: book.toUpperCase(), short: book.toUpperCase().slice(0, 12) }));
  const list = { format: repertoireFormat, id, name, language, ...(songbooks.length ? { songbooks } : {}), songs };
  const { error } = validateRepertoire(list);
  if (error) throw new Error(error);
  return list;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { id: { type: "string" }, name: { type: "string" }, language: { type: "string" }, songbook: { type: "string", multiple: true } },
  });
  if (positionals.length !== 1 || !values.id || !values.name || !values.language) {
    console.error('Usage: node tools/song-list-from-csv.mjs songs.csv --id my-parish --name "My parish" --language en [--songbook "gl=Gotteslob=GL"]');
    process.exit(2);
  }
  try {
    process.stdout.write(JSON.stringify(songListFromCSV(readFileSync(positionals[0], "utf8"), values), null, 2) + "\n");
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
