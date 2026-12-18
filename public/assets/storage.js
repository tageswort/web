export const settingsKey = "tageswort.settings";
export const novenaPrefix = "tageswort.novena.";
/** The progress of the first novena, which keeps its key from before there were several. */
export const novenaKey = `${novenaPrefix}hope`;
export const rosaryKey = "tageswort.rosary";
export const planPrefix = "tageswort.liturgy-plan.v1.";
const modifiedKey = "tageswort.modified";
const listeners = new Set();

/** Documents that follow the reader to other devices when they sign in. */
export function isSynced(key) {
  return key === settingsKey || key.startsWith(novenaPrefix) || key === rosaryKey || key.startsWith(planPrefix);
}

export function readLocal(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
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

/**
 * Saves a value. Sync compares the time of the reader's last edit, so pass
 * `modified: null` for generated content that should yield to a saved edit.
 */
export function writeLocal(key, value, { modified = editTime(key), source = "user" } = {}) {
  try {
    const content = JSON.stringify(value);
    if (source === "user" && content === localStorage.getItem(key)) return true;
    localStorage.setItem(key, content);
    if (isSynced(key)) setModified(key, modified);
  } catch {
    return false;
  }
  notify(key, source);
  return true;
}

export function removeLocal(key) {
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
      const value = readLocal(key, null);
      if (value !== null) documents.set(key, { value, modified: times[key] });
    }
  } catch {
    // Browser storage is unavailable, so there is nothing to sync.
  }
  return documents;
}

globalThis.addEventListener?.("storage", ({ key }) => {
  if (key && isSynced(key)) notify(key, "tab");
});
