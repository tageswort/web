export const settingsKey = "tageswort.settings";
export const novenaPrefix = "tageswort.novena.";
/** The progress of the first novena, which keeps its key from before there were several. */
export const rosaryKey = "tageswort.rosary";
export const planPrefix = "tageswort.liturgy-plan.v1.";
export const prayerPrefix = "tageswort.prayer.v1.";
export const modifiedKey = "tageswort.modified";
const listeners = new Set();
// Edits this page couldn't save, by key. They stay here until a later attempt succeeds.
const unsaved = new Map();
const unsavedListeners = new Set();

/** Documents that follow the reader to other devices when they sign in. */
export function isSynced(key) {
  return key === settingsKey || key.startsWith(novenaPrefix) || key === rosaryKey || key.startsWith(planPrefix) || key.startsWith(prayerPrefix);
}

export function readLocal(key, fallback) {
  return unsaved.has(key) ? unsaved.get(key) : readStored(key, fallback);
}

function readStored(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

/** When the reader last edited a document, or undefined for one that was only generated. */
export function lastEdit(key) {
  return readLocal(modifiedKey, {})[key];
}

/** Reports changes made by sync ("sync"), another tab ("tab"), or this page ("user"). */
export function onStorageChange(listener) {
  listeners.add(listener);
}

function notify(key, source) {
  for (const listener of listeners) listener({ key, source });
}

function setModified(key, modified) {
  const times = readLocal(modifiedKey, {});
  if (modified) times[key] = modified;
  else delete times[key];
  localStorage.setItem(modifiedKey, JSON.stringify(times));
}

/** An edit is newer than the copy it changed, even if this device's clock runs slow. */
function editTime(key) {
  const previous = Date.parse(readLocal(modifiedKey, {})[key]) || 0;
  return new Date(Math.max(Date.now(), previous + 1)).toISOString();
}

/** Reports when edits start or stop waiting to be saved, with the keys that wait. */
export function onUnsavedChange(listener) {
  unsavedListeners.add(listener);
}

export function unsavedKeys() {
  return [...unsaved.keys()];
}

function setUnsaved(key, waiting, value) {
  if (!waiting && !unsaved.has(key)) return;
  if (waiting) unsaved.set(key, value);
  else unsaved.delete(key);
  for (const listener of unsavedListeners) listener(unsavedKeys());
}

/** Tries to save the waiting edits again and returns whether none is left. */
export function saveAgain() {
  for (const [key, value] of [...unsaved]) writeLocal(key, value);
  return !unsaved.size;
}

/**
 * Saves a value and returns whether that worked. Sync compares the time of the reader's
 * last edit, so pass `modified: null` for generated content that should yield to a saved
 * edit. The value and its time are saved together or not at all. An edit that can't be
 * saved waits for another attempt, except for settings, which report it themselves.
 */
export function writeLocal(key, value, { modified = editTime(key), source = "user" } = {}) {
  let previous;
  try {
    const content = JSON.stringify(value);
    const stored = localStorage.getItem(key);
    if (source !== "user" || content !== stored) {
      localStorage.setItem(key, content);
      previous = { stored };
      if (isSynced(key)) setModified(key, modified);
    } else {
      setUnsaved(key, false);
      return true;
    }
  } catch {
    if (previous) restore(key, previous.stored);
    if (source === "user" && modified && isSynced(key) && key !== settingsKey) setUnsaved(key, true, value);
    return false;
  }
  if (source === "user") setUnsaved(key, false);
  notify(key, source);
  return true;
}

function restore(key, content) {
  try {
    if (content === null) localStorage.removeItem(key);
    else localStorage.setItem(key, content);
  } catch {
    // The storage refuses everything, so it keeps what it has.
  }
}

export function removeLocal(key) {
  setUnsaved(key, false);
  try {
    localStorage.removeItem(key);
    if (isSynced(key)) setModified(key, null);
  } catch {
    return;
  }
  notify(key, "sync");
}

/** Marks a local document as matching the account copy without changing it. */
export function markSynced(key, modified) {
  try {
    setModified(key, modified);
  } catch {
    // The next sync compares the documents again.
  }
}

export function syncedDocuments() {
  const documents = new Map();
  try {
    const times = readLocal(modifiedKey, {});
    for (const key of Object.keys(localStorage)) {
      if (!isSynced(key)) continue;
      const value = readStored(key, null);
      if (value !== null) documents.set(key, { value, modified: times[key] });
    }
  } catch {
    // Browser storage is unavailable, so there is nothing to sync.
  }
  return documents;
}

globalThis.addEventListener?.("storage", ({ key }) => {
  // The times of the edits come in an event of their own, after the document.
  if (key && (isSynced(key) || key === modifiedKey)) notify(key, "tab");
});
