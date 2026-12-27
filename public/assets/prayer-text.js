/**
 * The words of a prayer of the locale. Where the publisher keeps the rights, the locale has no words
 * but a `source`, the text and address of a link to a page that shows them.
 */
export function prayerText(words, source) {
  const text = document.createElement("p");
  text.textContent = words;
  if (!source) return text;
  const link = document.createElement("a");
  [link.textContent, link.href] = source;
  link.rel = "noopener";
  link.target = "_blank";
  text.replaceChildren(link);
  return text;
}

/** The line below a prayer: a text, or parts of which `{ title }` is the title of a book and stands in italics. */
export function prayerNote(note) {
  const line = document.createElement("p");
  line.className = "quiet";
  line.append(...[note].flat().map((part) => {
    if (typeof part === "string") return part;
    const title = document.createElement("cite");
    title.textContent = part.title;
    return title;
  }));
  return line;
}
