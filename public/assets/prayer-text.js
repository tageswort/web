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
