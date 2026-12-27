/**
 * Where the lectionary counts a verse differently from the Bible a daily verse is quoted from,
 * as with Psalm 46:10, which is Psalm 46:11 there. The table comes from the same build as the
 * texts of the readings (tools/bible-texts.mjs), so both name the same words.
 */
export function lectionaryReference(reference, translation, numbering) {
  if (numbering?.format !== "tageswort.numbering/1" || numbering.translation !== translation) return null;
  const match = reference.match(/^(.+) (\d+):(\d+)(?:-(\d+))?$/);
  if (!match) return null;
  const [, book, chapterText, first, last = first] = match;
  const chapter = Number(chapterText);
  const place = (verse) => {
    const run = numbering.books[book]?.find(([from, start, end]) => from === chapter && verse >= start && verse <= end);
    return run ? [run[3], run[4] + verse - run[1]] : [chapter, verse];
  };
  // Verses of the same number are one verse there. A range is named only when its verses stay together.
  const places = [];
  for (let verse = Number(first); verse <= Number(last); verse++) {
    const [there, before] = [place(verse), places.at(-1)];
    if (before && before[0] === there[0] && before[1] === there[1]) continue;
    if (before && !(there[0] === before[0] ? there[1] === before[1] + 1 : there[0] === before[0] + 1 && there[1] === 1)) return null;
    places.push(there);
  }
  const [from, to] = [places[0], places.at(-1)];
  if (from[0] === chapter && from[1] === Number(first) && to[0] === chapter && to[1] === Number(last)) return null;
  const end = from[0] === to[0] ? to[1] : to.join(":");
  return `${book} ${from.join(":")}${places.length === 1 ? "" : `-${end}`}`;
}

let table;
export function loadNumbering() {
  table ??= fetch("/data/numbering-web-catholic.json").then((response) => (response.ok ? response.json() : null)).catch(() => null).then((data) => {
    if (!data) table = undefined;
    return data;
  });
  return table;
}
