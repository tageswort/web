/**
 * An optional timeline of a plan. The Mass begins at the time the team gives: what comes before
 * it counts back from there, and everything else follows. The minutes are only estimates.
 */
import { additionPlaces } from "./additions.js?v=28";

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

/** The time in a note such as "St Mary, 18:30", if there is one. */
export function timeIn(text = "") {
  const [, hour, minute, half] = text.match(/(?:^|[^\d])(\d{1,2})[:.h](\d{2})(?!\d)\s*(am|pm)?/i) ?? [];
  if (!hour) return undefined;
  const time = `${String(Number(hour) % (half ? 12 : 24) + (half?.toLowerCase() === "pm" ? 12 : 0)).padStart(2, "0")}:${minute}`;
  return Number(hour) < 24 && isTime(time) ? time : undefined;
}

export function validTimeline(saved, additions = []) {
  const minutes = { ...usualMinutes };
  for (const key of [...Object.keys(usualMinutes), ...additions.map(({ id }) => id)]) {
    if (isMinutes(saved?.minutes?.[key])) minutes[key] = saved.minutes[key];
  }
  return { on: saved?.on === true, start: isTime(saved?.start) ? saved.start : "10:00", minutes };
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
