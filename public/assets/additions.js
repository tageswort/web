/**
 * What a team adds to a plan itself: the plan covers the usual Eucharist, and anything
 * special, such as the Stations of the Cross before Mass or an event afterwards, is free text.
 */

/** Where an addition can stand, in the order of the celebration. */
export const additionPlaces = ["before", "introductory", "word", "faithful", "eucharist", "concluding", "after"];
export const additionLimits = { items: 10, title: 120, notes: 1500 };

const textOf = (entry, limit) => ({ text: typeof entry?.text === "string" ? entry.text.slice(0, limit) : "" });

/** The additions of a saved plan, without anything that doesn't belong there. */
export function validAdditions(saved) {
  const seen = new Set();
  return (Array.isArray(saved) ? saved : []).filter((item) => {
    const valid = /^[a-z0-9]{1,20}$/.test(item?.id ?? "") && additionPlaces.includes(item.place) && !seen.has(item.id);
    if (valid) seen.add(item.id);
    return valid;
  }).slice(0, additionLimits.items).map(({ id, place, title, notes }) =>
    ({ id, place, title: textOf(title, additionLimits.title), notes: textOf(notes, additionLimits.notes) }));
}

export function newAddition(place = "after", now = Date.now(), random = Math.random()) {
  return { id: `${now.toString(36)}${Math.floor(random * 1296).toString(36).padStart(2, "0")}`, place, title: { text: "" }, notes: { text: "" } };
}

/** The additions with something in them, as they are downloaded, printed, and emailed. */
export function writtenAdditions(additions, times = {}) {
  return additions.map(({ id, place, title, notes }) => ({ place, title: title.text.trim(), text: notes.text.trim(), ...times[id] })).filter(({ title, text }) => title || text);
}
