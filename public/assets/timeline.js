/**
 * An optional timeline of a plan. The Mass begins at the time the team gives: what comes before
 * it counts back from there, and everything else follows. The minutes are only estimates.
 */
import { additionPlaces } from "./additions.js?v=61";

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

// "09.05.2027", "9.5.27", and "09.05." are dates, although they begin like a time. "9.15." can only be a time.
const dates = /(?<![\d.:])(?:\d{1,2}\.\d{1,2}\.(?:\s?\d{4}|\d{2})(?![\d:])|(?:0?[1-9]|[12]\d|3[01])\.(?:0?[1-9]|1[0-2])\.(?!\d))/g;
// What stands between the beginning and the end of a Mass, as in "18:00–19:00", "von 18 bis 19 Uhr", or "from 6 to 7 pm".
const until = /^(?:\s*[-–—]\s*|\s+(?:to|until|till|bis|à|a|al|alle|tot|até|às|sampai|hingga|hanggang)\s+)$/iu;
const isTimed = ({ minute, word }) => Boolean(minute || word);

/** The time as "18:30", in the half of the day its own "am" or "pm" says, or the one given. */
function onClock({ hour, minute = "00", half }, given = half) {
  const inDay = given && hour <= 12 ? (hour % 12) + (given === "p" ? 12 : 0) : hour;
  return `${String(inDay).padStart(2, "0")}:${minute}`;
}

/**
 * When a range begins. In "6:00–7:00 pm" the end says which half of the day is meant for both. Where that would put
 * the beginning after the end, as in "11:00–1:00 pm" or "10–12 pm", both halves are possible, so both are returned
 * and the team is asked.
 */
function beginnings(from, to, before, between) {
  if (from.half || (isTimed(from) && (!to.half || from.hour > 12 || from.hour === 0))) return [onClock(from)];
  if (to.half) {
    const begins = onClock(from, to.half);
    if (begins >= onClock(to)) return [onClock(from, to.half === "p" ? "a" : "p"), begins];
    if (isTimed(from)) return [begins];
  }
  // The 3 of "Halle 3 - 10 Uhr" is no time, nor the 17 of "Room 17 - 18:00". Such a number is only taken for one in a
  // short range written alike, as in "Sonntag 10 - 11 Uhr".
  const begins = onClock(from, to.half);
  const apart = isTime(begins) && isTime(onClock(to)) ? inMinutes(onClock(to)) - inMinutes(begins) : -1;
  const isName = /\p{L}\s*$/u.test(before) && /^\s+[-–—]\s+$/.test(between) && (apart > 120 || !to.word);
  return apart > 0 && !isName ? [begins] : [begins, onClock(to)];
}

/** Every time in a note such as "Confession 17:30, Mass 18:00". A range such as "18:00–19:00" counts once, with its beginning. */
export function timesIn(text = "") {
  const note = text.replace(dates, " ");
  const found = [...note.matchAll(clock)].map(({ 0: said, 1: hour, 2: minute, 3: word = "", index }) => (
    { hour: Number(hour), minute, word, half: word.toLowerCase().match(/^[ap](?=\.?m)/)?.[0], index, end: index + said.length }));
  const times = [];
  for (let at = 0; at < found.length; at++) {
    const [from, to] = [found[at], found[at + 1]];
    const between = to && note.slice(from.end, to.index);
    const isRange = to && isTimed(to) && until.test(between);
    if (isRange) at++;
    else if (!isTimed(from)) continue;
    for (const time of isRange ? beginnings(from, to, note.slice(0, from.index), between) : [onClock(from)]) {
      if (isTime(time) && !times.includes(time)) times.push(time);
    }
  }
  return times;
}

/** The time in a note such as "St Mary, 18:30", if there is one. */
export const timeIn = (text) => timesIn(text)[0];

/**
 * The time follows the service details until the team sets it. `by` says where it comes from: "hand" for a time the
 * team set, "copy" for the time of another Mass, or "". Older plans don't say, so a time of their own stays.
 */
export function startFrom(timeline, service, { edited = false } = {}) {
  const said = timeIn(service);
  if (timeline.by === undefined) return { ...timeline, by: [said, validTimeline().start].includes(timeline.start) ? "" : "hand" };
  // A time that follows the details also does so when the plan opens, in case they were read differently before.
  return said && (edited ? timeline.by !== "hand" : timeline.by === "") ? { ...timeline, start: said, by: "" } : timeline;
}

/**
 * Whether the time could be wrong: the service details name another one, or several and nobody chose, or it still
 * comes from another Mass.
 */
export function startDiffers({ on, start, by }, service) {
  const times = timesIn(service);
  if (!on) return false;
  if (times.length > 1) return by !== "hand" || !times.includes(start);
  return times.length ? times[0] !== start : by === "copy";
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
