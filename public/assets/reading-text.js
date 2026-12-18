import { bibleEditions, loadPassage } from "./bible-text.js?v=25";
import { formatCitation } from "./citations.js?v=25";
import { t } from "./i18n.js?v=25";
import { settings } from "./preferences.js?v=25";
import { loadBibleIndex } from "./references.js?v=25";

function element(tag, text = "", className = "") {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

async function bookCodes() {
  const index = await loadBibleIndex();
  if (!index) throw new Error("The Bible index couldn't be loaded");
  return Object.fromEntries(index.books.map((book) => [book.name, book.id]));
}

/**
 * "Read the text" under a reading, loaded when opened, in the translation chosen in Settings.
 * Returns nothing when the reader wants references only.
 */
export function readingText(citation, name) {
  const edition = settings().bible;
  if (!Object.hasOwn(bibleEditions, edition)) return null;
  const box = element("details", "", "reading-text");
  const summary = element("summary", t("readings.text"));
  // A day can have many of these, so the name says which reading each one opens.
  summary.setAttribute("aria-label", `${t("readings.text")}: ${name}`);
  const content = element("div");
  content.setAttribute("aria-live", "polite");
  box.append(summary, content);
  let state = "closed";
  async function load() {
    if (state === "loading" || state === "shown") return;
    state = "loading";
    content.replaceChildren(element("p", t("readings.loading"), "quiet"));
    try {
      content.replaceChildren(...await passages(citation, edition));
      state = "shown";
    } catch {
      // Without a connection the text may well exist, so this isn't the message for a missing passage.
      state = "failed";
      const again = element("button", t("save.retry"), "secondary");
      again.type = "button";
      again.addEventListener("click", load);
      content.replaceChildren(element("p", t("readings.textFailed"), "quiet"), again);
      window.addEventListener("online", () => { if (box.open) load(); }, { once: true });
    }
  }
  box.addEventListener("toggle", () => { if (box.open) load(); });
  return box;
}

async function passages(citation, edition) {
  const books = await bookCodes();
  const alternatives = citation.split("|").map((part) => part.trim());
  const blocks = [];
  for (const alternative of alternatives) {
    if (alternatives.length > 1) blocks.push(element("h4", formatCitation(alternative)));
    const verses = await loadPassage(edition, alternative, books);
    if (!verses) {
      blocks.push(element("p", t("readings.textMissing"), "quiet"));
      continue;
    }
    const text = element("p", "", "reading-verses");
    text.lang = bibleEditions[edition].language;
    let previous;
    for (const verse of verses) {
      // A reading that continues into the next chapter shows where it does, and skipped verses show as a gap.
      const newChapter = previous && verse.chapter !== previous.chapter;
      if (!newChapter && verse.skipped) text.append("… ");
      text.append(element("sup", newChapter ? `${verse.chapter}:${verse.verse}` : String(verse.verse)), ` ${verse.text} `);
      previous = verse;
    }
    blocks.push(text);
  }
  const info = bibleEditions[edition];
  blocks.push(element("p", t(info.vulgate ? "readings.textSourceVulgate" : "readings.textSource", { edition: info.name, license: t("readings.publicDomain") }), "quiet"));
  return blocks;
}
