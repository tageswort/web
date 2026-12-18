/**
 * The novenas in /novenas: when each is prayed, which come first for a reader, and their
 * texts. The dates follow the feast each novena leads to, prayed on the nine days before.
 */
const dayLength = 86400000;
const closingPrayers = new Set(["father", "mary", "glory", "queen"]);

/** Easter Sunday of a year in the Gregorian calendar, as a UTC timestamp. */
export function easter(year) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  return Date.UTC(year, month - 1, ((h + l - 7 * m + 114) % 31) + 1);
}

/** The feast a novena leads to: a date such as "06-13", or a number of days after Easter. */
export function feastDate(rule, year) {
  if (rule.feast) {
    const [month, day] = rule.feast.split("-").map(Number);
    return Date.UTC(year, month - 1, day);
  }
  return easter(year) + rule.easter * dayLength;
}

/** Where a novena stands on a day: "now" with the day of the novena, "upcoming", or "any" time. */
export function novenaStatus(rule, today) {
  if (!rule) return { kind: "any" };
  const year = new Date(today).getUTCFullYear();
  for (const candidate of [year - 1, year, year + 1]) {
    const feast = feastDate(rule, candidate);
    const start = feast - 9 * dayLength;
    const end = feast - dayLength;
    if (today > end) continue;
    if (today >= start) return { kind: "now", day: Math.round((today - start) / dayLength) + 1, start, end, feast };
    return { kind: "upcoming", start, end, feast };
  }
  return { kind: "any" };
}

/**
 * Novenas often prayed in the reader's language or calendar come first. Within each group,
 * a novena prayed now comes first, then the next to begin, then those for any time.
 */
export function orderNovenas(novenas, { language, calendar, today }) {
  const rank = { now: 0, upcoming: 1, any: 2 };
  return novenas.map((novena, order) => {
    const status = novenaStatus(novena.rule, today);
    const popular = Boolean(novena.popular?.languages?.includes(language) || novena.popular?.calendars?.includes(calendar));
    return { novena, status, popular, order };
  }).sort((a, b) => Number(b.popular) - Number(a.popular) || rank[a.status.kind] - rank[b.status.kind]
    || (a.status.start ?? 0) - (b.status.start ?? 0) || a.order - b.order);
}

const text = (value, max) => typeof value === "string" && value.trim() && value.length <= max;

/** Accepts a novena file only in the expected shape, so nothing unexpected is shown. */
export function validNovena(data, id, language) {
  return data?.format === "tageswort.novena/1" && data.id === id && data.language === language
    && text(data.name, 120) && text(data.about, 1200) && text(data.goals, 600) && text(data.source, 200)
    && text(data.prayer, 4000)
    && Array.isArray(data.closing) && data.closing.every((key) => closingPrayers.has(key))
    && (data.ending === undefined || text(data.ending, 300))
    && Array.isArray(data.days) && data.days.length === 9 && data.days.every((day) => text(day?.title, 120) && text(day?.text, 600));
}

const downloads = new Map();
function fetchJSON(url) {
  if (!downloads.has(url)) {
    downloads.set(url, fetch(url).then((response) => (response.ok ? response.json() : null)).catch(() => null).then((data) => {
      if (!data) downloads.delete(url);
      return data;
    }));
  }
  return downloads.get(url);
}

export async function loadCatalog() {
  const index = await fetchJSON("/novenas/index.json");
  return Array.isArray(index?.novenas) ? index.novenas.filter((novena) => /^[a-z-]{1,40}$/.test(novena?.id ?? "")) : [];
}

/** A novena's texts in the language, or in English with `fallback` set while it isn't translated. */
export async function loadNovena(entry, language) {
  const choice = entry.languages?.includes(language) ? language : "en";
  const data = await fetchJSON(`/novenas/${entry.id}.${choice}.json`);
  return validNovena(data, entry.id, choice) ? { ...data, fallback: choice !== language } : null;
}
