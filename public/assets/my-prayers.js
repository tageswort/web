/**
 * Prayers the reader saves to use in any plan. Each is a document of its own, so that one saved
 * on a phone doesn't replace another saved on a computer.
 */
import { prayerPrefix, readLocal, unsavedKeys, writeLocal } from "./storage.js?v=42";

export const prayerLimits = { items: 100, text: 600 };

/** A removed prayer stays as a mark without its text, so that other devices remove it too. */
const removedPrayer = { removed: true };

function prayerKeys() {
  let stored = [];
  try {
    stored = Object.keys(localStorage);
  } catch {
    // Without storage there are only the prayers of this visit.
  }
  return [...new Set([...stored, ...unsavedKeys()])].filter((key) => key.startsWith(prayerPrefix)).sort();
}

/** The saved prayers: those in `language` first, and the newest first in each group. */
export function savedPrayers(language) {
  const isOther = (prayer) => Number(prayer.language !== language);
  return prayerKeys().flatMap((key) => {
    const value = readLocal(key, null);
    if (typeof value?.text !== "string" || !value.text.trim()) return [];
    return [{
      key, text: value.text.trim().slice(0, prayerLimits.text),
      language: /^[a-z]{2,3}$/.test(value.language) ? value.language : "",
      added: typeof value.added === "string" ? value.added : "",
    }];
  }).sort((a, b) => isOther(a) - isOther(b) || b.added.localeCompare(a.added));
}

/** A key for another prayer, or undefined when there is no room. Marks of removed prayers count and are used again last. */
function freeKey(now, random) {
  const keys = prayerKeys();
  if (keys.length >= prayerLimits.items) return keys.find((key) => readLocal(key, null)?.removed);
  return `${prayerPrefix}${now.toString(36)}${Math.floor(random * 46656).toString(36).padStart(3, "0")}`;
}

/**
 * Saves a new prayer, or the new text of the one under `key`. Returns "saved", "waiting" when the
 * browser refuses to store it for now, or why it can't be saved: "empty", "tooLong", "known", "full".
 */
export function savePrayer(text, { language, key, now = Date.now(), random = Math.random() }) {
  const written = text.trim();
  if (!written) return "empty";
  if (written.length > prayerLimits.text) return "tooLong";
  if (savedPrayers(language).some((prayer) => prayer.text === written && prayer.key !== key)) return "known";
  const target = key ?? freeKey(now, random);
  if (!target) return "full";
  const previous = key && savedPrayers(language).find((prayer) => prayer.key === key);
  return writeLocal(target, { text: written, language: previous?.language || language, added: previous?.added || new Date(now).toISOString() }) ? "saved" : "waiting";
}

export function removePrayer(key) {
  return writeLocal(key, removedPrayer);
}
