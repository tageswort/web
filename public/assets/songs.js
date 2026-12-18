import { language } from "./i18n.js?v=11";
import { validateRepertoire } from "./repertoire.js?v=11";
import { importedListKey, readLocal } from "./storage.js?v=11";

const downloads = new Map();

function fetchJSON(url) {
  if (!downloads.has(url)) {
    downloads.set(url, fetch(url).then((response) => response.ok ? response.json() : null).catch(() => {
      downloads.delete(url);
      return null;
    }));
  }
  return downloads.get(url);
}

/** Song lists published with the site, such as those of communities. */
export async function hostedLists() {
  const index = await fetchJSON("/repertoires/index.json");
  return Array.isArray(index?.lists) ? index.lists.filter((item) => typeof item?.id === "string" && typeof item?.name === "string") : [];
}

export function importedList() {
  return validateRepertoire(readLocal(importedListKey, null) ?? {}).repertoire ?? null;
}

/** The themes of a celebration's readings in the given Sunday cycle, such as ["calling", "word"]. */
export async function readingThemes(key, cycle) {
  const data = await fetchJSON("/api/reading-themes.json");
  const themes = data?.celebrations?.[key]?.[cycle];
  return Array.isArray(themes) ? themes : [];
}

/** The list the Liturgy Helper suggests from. It falls back to the built-in list of the language. */
export async function loadRepertoire(choice) {
  if (choice === "imported") {
    const imported = importedList();
    if (imported) return imported;
  } else if (choice && choice !== "default" && /^[a-z0-9-]{1,60}$/.test(choice)) {
    const hosted = validateRepertoire(await fetchJSON(`/repertoires/${choice}.json`) ?? {}).repertoire;
    if (hosted) return hosted;
  }
  return validateRepertoire(await fetchJSON(`/repertoires/default-${language}.json`) ?? {}).repertoire ?? null;
}
