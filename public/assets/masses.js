/**
 * Several Masses on one Sunday. The first keeps the key it had before there could be more;
 * every other one adds its own id, so each is saved and synced as a plan of its own.
 */
const marker = ".m-";

/** A new key for another Mass. Ids begin with the time, so the Masses sort in the order they were added. */
export function anotherMass(first, now = Date.now(), random = Math.random()) {
  return `${first}${marker}${now.toString(36)}${Math.floor(random * 1296).toString(36).padStart(2, "0")}`;
}

/** A removed Mass stays as a mark, so that other devices remove it too instead of bringing it back. */
export const removedMass = { removed: true };

/** The keys of a Sunday's Masses, the first one first, out of all the keys and what `read` finds under them. */
export function massesOf(first, keys, read) {
  const others = [...new Set(keys)].filter((key) => key.startsWith(first + marker) && read(key) && !read(key).removed);
  return [first, ...others.sort()];
}

/** The calendar, date, and language of a plan's key, such as "us.2026-12-25.es.m-abc" without the prefix. English has no code. */
export function planSetting(key) {
  const [calendar, date, ...rest] = key.split(".");
  return { calendar, date, language: rest.find((part) => /^[a-z]{2,3}$/.test(part)) ?? "en" };
}

export function isMassOf(first, key) {
  return key === first || key.startsWith(first + marker);
}

/** A copy of a plan for another Mass: the same songs, prayers, and minutes, but usually other ministers and another time. */
export function copyForMass(draft) {
  const { acknowledged, ...copy } = structuredClone(draft);
  return { ...copy, ministers: { text: "" }, ...(copy.timeline ? { timeline: { ...copy.timeline, by: "copy" } } : {}) };
}
