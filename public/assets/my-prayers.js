/**
 * Prayers the reader saves to use in any plan. Each is a document of its own whose text never
 * changes: a changed prayer is a new document, and the old one is marked as removed. Sync keeps
 * the last edit of a document, so two devices that change the same prayer must not write to the
 * same one. This way both texts remain, also after a time offline.
 */
import { prayerPrefix, readLocal, unsavedKeys, writeLocal } from "./storage.js?v=44";

export const prayerLimits = { items: 100, text: 600 };

// Marks of removed prayers stay for other devices. The oldest give way once there are this many documents.
const documentLimit = 200;

function prayerKeys() {
  let stored = [];
  try {
    stored = Object.keys(localStorage);
  } catch {
    // Without storage there are only the prayers of this visit.
  }
  return [...new Set([...stored, ...unsavedKeys()])].filter((key) => key.startsWith(prayerPrefix)).sort();
}

/** Every document that holds a prayer. Two devices can have saved the same text. */
function prayerDocuments() {
  return prayerKeys().flatMap((key) => {
    const value = readLocal(key, null);
    if (typeof value?.text !== "string" || !value.text.trim()) return [];
    return [{
      key,
      text: value.text.trim().slice(0, prayerLimits.text),
      language: /^[a-z]{2,3}$/.test(value.language) ? value.language : "",
      added: typeof value.added === "string" ? value.added : "",
    }];
  });
}

/** The saved prayers, each text once: those in `language` first, and the newest first in each group. */
export function savedPrayers(language) {
  const isOther = (prayer) => Number(prayer.language !== language);
  const texts = new Set();
  return prayerDocuments().sort((a, b) => isOther(a) - isOther(b) || b.added.localeCompare(a.added))
    .filter(({ text }) => !texts.has(text) && texts.add(text));
}

/** A key for another document. Marks of removed prayers stay for other devices until there are too many. */
function freeKey(now, random) {
  const keys = prayerKeys();
  // The first marks had no time.
  const time = ({ removed }) => (typeof removed === "string" ? removed : "");
  const marks = keys.map((key) => ({ key, removed: readLocal(key, null)?.removed })).filter(({ removed }) => removed);
  if (keys.length >= documentLimit && marks.length) return marks.sort((a, b) => time(a).localeCompare(time(b)))[0].key;
  return `${prayerPrefix}${now.toString(36)}${Math.floor(random * 46656).toString(36).padStart(3, "0")}`;
}

/**
 * Saves a new prayer, or the new text of the one `opened` from the list. Returns "saved", "waiting"
 * when the browser refuses to store it for now, or why it can't be saved: "empty", "tooLong",
 * "known", "full". If the opened prayer was changed or removed in the meantime, the text becomes a
 * prayer of its own, which returns "separate".
 */
export function savePrayer(text, { language, opened, now = Date.now(), random = Math.random() }) {
  const written = text.trim();
  if (!written) return "empty";
  if (written.length > prayerLimits.text) return "tooLong";
  const prayers = savedPrayers(language);
  const current = opened && prayers.find((prayer) => prayer.text === opened.text);
  if (current?.text === written) return "saved";
  if (prayers.some((prayer) => prayer.text === written)) return "known";
  if (!current && prayers.length >= prayerLimits.items) return "full";
  const value = { text: written, language: opened?.language || language, added: current?.added || new Date(now).toISOString() };
  // The old text goes only once the new one is stored.
  if (!writeLocal(freeKey(now, random), value)) return "waiting";
  if (current) removePrayer(current.text, now);
  return opened && !current ? "separate" : "saved";
}

/** Removes every document with this text. Other devices learn of it by a mark without the text. */
export function removePrayer(text, now = Date.now()) {
  for (const prayer of prayerDocuments()) if (prayer.text === text) writeLocal(prayer.key, { removed: new Date(now).toISOString() });
}
