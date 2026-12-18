/**
 * Checks a plan quietly before it is printed, emailed, or downloaded. Everything runs in
 * the browser: songs are compared with the song list, references with the Bible index.
 */
import { fold } from "./references.js?v=27";
import { songLabel } from "./repertoire.js?v=27";

/** What the song list holds, for comparing typed songs. */
export function songIndex(repertoire) {
  const index = { name: "", labels: new Map(), titles: new Set(), numbers: new Map(), books: new Map(), shorts: new Map() };
  if (!repertoire) return index;
  index.name = repertoire.songbooks.length ? repertoire.songbooks.map((book) => book.title).join(" / ") : repertoire.name;
  for (const book of repertoire.songbooks) {
    index.shorts.set(book.id, book.short ?? book.id.toUpperCase());
    for (const key of [book.id, book.short].filter(Boolean)) index.books.set(fold(key), book.id);
  }
  for (const song of repertoire.songs) {
    index.labels.set(songLabel(song, repertoire), song.title);
    index.titles.add(fold(song.title));
    if (song.book && song.number) index.numbers.set(`${song.book} ${fold(song.number)}`, song.title);
  }
  return index;
}

// A title followed by a songbook number, as in "Malam Kudus (PS 451)" or "PS 451".
const numbered = /^(.*?)[\s(]*\b(\p{L}{1,8})\.?\s*(\d{1,4}[a-z]?)\)?\s*$/u;

/** Which song a typed entry means, and whether its songbook number belongs to another song. */
function identify(text, index) {
  if (index.labels.has(text)) return { song: fold(index.labels.get(text)) };
  if (index.titles.has(fold(text))) return { song: fold(text) };
  const match = text.match(numbered);
  const book = match && index.books.get(fold(match[2]));
  if (!book) return { song: fold(text), problem: { kind: "outside" } };
  const title = match[1].trim();
  const listed = index.numbers.get(`${book} ${fold(match[3])}`);
  // A number from the list's songbook that the list doesn't hold, such as another Puji Syukur song, is taken as right.
  if (!listed) return { song: fold(title) || `${book} ${fold(match[3])}` };
  const problem = title && fold(title) !== fold(listed) ? { kind: "number", number: `${index.shorts.get(book)} ${match[3]}`, listed } : undefined;
  return { song: fold(listed), problem };
}

/**
 * Songs a team should look at again: one outside the song list, a songbook number that
 * belongs to another song, and the same song in two parts of Mass.
 */
export function songProblems(music, index) {
  const problems = [];
  const seen = new Set();
  for (const [part, entry] of Object.entries(music)) {
    const text = entry.text.trim();
    if (!text) continue;
    const { song, problem } = identify(text, index);
    if (seen.has(song)) {
      problems.push({ kind: "twice", part, title: text });
      continue;
    }
    seen.add(song);
    if (problem) problems.push({ ...problem, part, title: text });
  }
  return problems;
}
