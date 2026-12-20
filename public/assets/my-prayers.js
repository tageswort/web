/**
 * Prayers the reader saves to use in any plan. Each is a document of its own, so that one saved
 * on a phone doesn't replace another saved on a computer.
 */
import { prayerPrefix, readLocal, unsavedKeys, writeLocal } from "./storage.js?v=43";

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

/** A key for another prayer, or undefined when there is no room. */
function freeKey(now, random) {
  const keys = prayerKeys();
  const marks = keys.map((key) => ({ key, removed: readLocal(key, null)?.removed })).filter(({ removed }) => removed);
  // The first marks had no time.
  const time = ({ removed }) => (typeof removed === "string" ? removed : "");
  if (keys.length - marks.length >= prayerLimits.items) return undefined;
  if (keys.length >= documentLimit) return marks.sort((a, b) => time(a).localeCompare(time(b)))[0].key;
  return `${prayerPrefix}${now.toString(36)}${Math.floor(random * 46656).toString(36).padStart(3, "0")}`;
}

/**
 * Saves a new prayer, or the new text of the one `opened` from the list. Returns "saved", "waiting"
 * when the browser refuses to store it for now, or why it can't be saved: "empty", "tooLong",
 * "known", "full". Another tab or device can change or remove a prayer while it is open here. Then
 * nothing is replaced: the text becomes a prayer of its own, which returns "separate".
 */
export function savePrayer(text, { language, opened, now = Date.now(), random = Math.random() }) {
  const written = text.trim();
  if (!written) return "empty";
  if (written.length > prayerLimits.text) return "tooLong";
  const prayers = savedPrayers(language);
  // A key can belong to another prayer by now, which was added at another time.
  const current = opened && prayers.find(({ key, added, text: saved }) => key === opened.key && added === opened.added && saved === opened.text);
  if (prayers.some((prayer) => prayer.text === written && prayer !== current)) return "known";
  const key = current?.key ?? freeKey(now, random);
  if (!key) return "full";
  const value = { text: written, language: opened?.language || language, added: current?.added || new Date(now).toISOString() };
  if (!writeLocal(key, value)) return "waiting";
  return opened && !current ? "separate" : "saved";
}

/** Removes a prayer, unless its key belongs to another one by now. Other devices learn of it by a mark without the text. */
export function removePrayer({ key, added }, now = Date.now()) {
  if (!savedPrayers().some((prayer) => prayer.key === key && prayer.added === added)) return;
  writeLocal(key, { removed: new Date(now).toISOString() });
}
