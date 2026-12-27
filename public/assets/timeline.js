/**
 * An optional timeline of a plan. The Mass begins at the time the team gives: what comes before
 * it counts back from there, and everything else follows. The minutes are only estimates.
 */
import { additionPlaces } from "./additions.js?v=53";

/** The parts of the Mass with starting values that add up to about an hour. */
export const usualMinutes = { introductory: 7, word: 22, faithful: 4, eucharist: 22, concluding: 5 };
const additionMinutes = 10;
const mostMinutes = 300;
const day = 24 * 60;

const isMinutes = (value) => Number.isInteger(value) && value >= 0 && value <= mostMinutes;
const isTime = (value) => /^([01]\d|2[0-3]):[0-5]\d$/.test(value ?? "");
const inMinutes = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
const asTime = (minutes) => {
  const inDay = ((minutes % day) + day) % day;
  return [Math.floor(inDay / 60), inDay % 60].map((part) => String(part).padStart(2, "0")).join(":");
};

// "18:30", "9.15", "10h30", "7 pm", "18 Uhr", or "18h". In German, "am" before a noun means "on the".
const clock = /(?<![\d.:])(\d{1,2})(?:[:.h](\d{2})(?!\d))?(?:\s*([Aa]\.?[Mm]\b(?!\.?\s+\p{Lu})|[Pp]\.?[Mm]\b|[Uu]hr\b|[Uu]ur\b|h\b))?/gu;

/** The time in a note such as "St Mary, 18:30", if there is one. */
export function timeIn(text = "") {
  for (const [, hour, minute, word = ""] of text.matchAll(clock)) {
    if (!minute && !word) continue;
    const half = Number(hour) <= 12 && word.toLowerCase().match(/^[ap](?=\.?m)/)?.[0];
    const time = `${String(half ? Number(hour) % 12 + (half === "p" ? 12 : 0) : Number(hour)).padStart(2, "0")}:${minute ?? "00"}`;
    if (isTime(time)) return time;
  }
  return undefined;
}

/**
 * The time follows the service details until the team sets it. `by` says where it comes from: "hand" for a time the
 * team set, "copy" for the time of another Mass, or "". Older plans don't say, so a time of their own stays.
 */
export function startFrom(timeline, service, { edited = false } = {}) {
  const said = timeIn(service);
  if (timeline.by === undefined) return { ...timeline, by: [said, validTimeline().start].includes(timeline.start) ? "" : "hand" };
  return edited && said && timeline.by !== "hand" ? { ...timeline, start: said, by: "" } : timeline;
}

/** Whether the time could be wrong: the service details name another one, or it still comes from another Mass. */
export function startDiffers({ on, start, by }, service) {
  const said = timeIn(service);
  return on && (said ? said !== start : by === "copy");
}

export function validTimeline(saved, additions = []) {
  const minutes = { ...usualMinutes };
  for (const key of [...Object.keys(usualMinutes), ...additions.map(({ id }) => id)]) {
    if (isMinutes(saved?.minutes?.[key])) minutes[key] = saved.minutes[key];
  }
  const by = saved ? ["", "hand", "copy"].find((source) => source === saved.by) : "";
  return { on: saved?.on === true, start: isTime(saved?.start) ? saved.start : "10:00", by, minutes };
}

/** Every part and written addition in order, each with when it begins and how long it takes. */
export function schedule({ start, minutes }, additions) {
  const rows = additionPlaces.flatMap((place) => [
    ...(Object.hasOwn(usualMinutes, place) ? [{ key: place, place }] : []),
    ...additions.filter((item) => item.place === place && (item.title.text.trim() || item.notes.text.trim())).map(({ id }) => ({ key: id, place, addition: true })),
  ]).map((row) => ({ ...row, minutes: minutes[row.key] ?? additionMinutes }));
  const before = rows.filter(({ place }) => place === "before").reduce((sum, row) => sum + row.minutes, 0);
  let clock = inMinutes(start) - before;
  for (const row of rows) {
    row.begins = asTime(clock);
    clock += row.minutes;
  }
  return { rows, ends: asTime(clock) };
}
