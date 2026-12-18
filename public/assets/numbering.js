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
  const [from, to] = [place(Number(first)), place(Number(last))];
  if (from[0] === chapter && from[1] === Number(first) && to[0] === chapter && to[1] === Number(last)) return null;
  const end = from[0] === to[0] ? to[1] : to.join(":");
  return `${book} ${from.join(":")}${first === last ? "" : `-${end}`}`;
}

let table;
export function loadNumbering() {
  table ??= fetch("/data/numbering-web-catholic.json").then((response) => (response.ok ? response.json() : null)).catch(() => null).then((data) => {
    if (!data) table = undefined;
    return data;
  });
  return table;
}
