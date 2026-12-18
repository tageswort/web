import { bibleEditions, loadPassage } from "./bible-text.js?v=16";
import { formatAlternatives, formatCitation, readingLabel } from "./citations.js?v=16";
import { formatDate, language, t } from "./i18n.js?v=16";
import { initLiturgyPlan } from "./liturgy-plan.js?v=16";
import { populateProfiles, settings } from "./preferences.js?v=16";
import { profileLabel, profiles } from "./profiles.js?v=16";
import { loadBibleIndex } from "./references.js?v=16";

const sourcesURL = "https://github.com/tageswort/verse/blob/main/data/SOURCES.md";
const firstYear = 2026;
const lastYear = 2027;
const downloads = new Map();

function loadJSON(url) {
  if (!downloads.has(url)) {
    downloads.set(url, fetch(url).then((response) => {
      if (!response.ok) throw new Error(`Unable to load ${url}`);
      return response.json();
    }).catch((error) => {
      downloads.delete(url);
      throw error;
    }));
  }
  return downloads.get(url);
}

function eventNames(year) {
  if (language === "en") return {};
  // The calendar stays useful in English if the names can't be loaded.
  return loadJSON(`/api/calendar/${year}/names/${language}.json`).catch(() => ({}));
}

async function calendarDay(profileId, date) {
  const year = Number(date.slice(0, 4));
  if (year < firstYear || year > lastYear) return null;
  const [calendar, names] = await Promise.all([loadJSON(`/api/calendar/${year}/${profileId}.json`), eventNames(year)]);
  const day = calendar.days.find((item) => item.date === date);
  if (!day) return null;
  const events = day.events.map((event) => {
    const translated = names[event.key];
    return { ...event, title: translated ?? event.name, titleLanguage: translated ? language : "en" };
  });
  const scope = calendar.scope === "national_baseline" ? "scope.national" : "scope.regional";
  // What a shared plan needs to be checked later: the kind of calendar, its revision, and the bishops' own.
  const provenance = { scope: calendar.scope, citation_revision: calendar.citation_revision, review: calendar.review_url };
  return { day: { ...day, events }, scope: t(scope), sourceURL: sourcesURL, provenance };
}

/** Writes the reader's local date as YYYY-MM-DD. */
export function dateKey(date = new Date()) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part, index) => String(part).padStart(index === 0 ? 4 : 2, "0")).join("-");
}

function sundayFrom(key, strict = false) {
  const date = new Date(`${key}T00:00:00Z`);
  const offset = (7 - date.getUTCDay()) % 7;
  date.setUTCDate(date.getUTCDate() + (strict && offset === 0 ? 7 : offset));
  return date.toISOString().slice(0, 10);
}

function weekSunday(key) {
  const date = new Date(`${key}T00:00:00Z`);
  if (!Number.isFinite(date.getTime())) return null;
  date.setUTCDate(date.getUTCDate() - date.getUTCDay());
  return date.toISOString().slice(0, 10);
}

function primaryEvent(day) {
  return day?.events.reduce((highest, event) =>
    !highest || event.rank > highest.rank ? event : highest, null);
}

function showCelebration(card, event, sunday) {
  const time = card.querySelector("time");
  time.dateTime = sunday;
  time.textContent = formatDate(sunday);
  const heading = card.querySelector("h2");
  heading.textContent = event.title;
  heading.lang = event.titleLanguage;
  card.hidden = false;
}

export function initUpcomingSunday(card) {
  let current = 0;
  return async () => {
    const version = ++current;
    const sunday = sundayFrom(dateKey());
    const snapshot = await calendarDay(settings().profile, sunday).catch(() => null);
    if (version !== current) return;
    const event = primaryEvent(snapshot?.day);
    if (event) showCelebration(card, event, sunday);
    else card.hidden = true;
  };
}

function element(tag, text = "", className = "") {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function link(text, url) {
  const anchor = element("a", text);
  anchor.href = url;
  return anchor;
}

function onlineReadings(profileId, date) {
  const profile = profiles[profileId];
  if (profileId === "us" && date) {
    const [year, month, day] = date.split("-");
    return link(t("readings.at", { publisher: profile.publisher }), `https://bible.usccb.org/bible/readings/${month}${day}${year.slice(-2)}.cfm`);
  }
  return link(t("readings.at", { publisher: profile.publisher }), profile.online);
}

let bookCodes;
function codes() {
  bookCodes ??= loadBibleIndex().then((index) => (index ? Object.fromEntries(index.books.map((book) => [book.name, book.id])) : null));
  return bookCodes;
}

/** "Read the text" under a reading, loaded when opened, in the translation chosen in Settings. */
function readingText(citation) {
  const edition = settings().bible;
  if (!Object.hasOwn(bibleEditions, edition)) return null;
  const box = element("details", "", "reading-text");
  box.append(element("summary", t("readings.text")));
  let loaded = false;
  box.addEventListener("toggle", async () => {
    if (!box.open || loaded) return;
    loaded = true;
    const status = element("p", t("readings.loading"), "quiet");
    box.append(status);
    const books = await codes();
    const alternatives = citation.split("|").map((part) => part.trim());
    const blocks = [];
    for (const alternative of alternatives) {
      if (alternatives.length > 1) blocks.push(element("h4", formatCitation(alternative)));
      const verses = books && await loadPassage(edition, alternative, books);
      if (!verses) {
        blocks.push(element("p", t("readings.textMissing"), "quiet"));
        continue;
      }
      const text = element("p", "", "reading-verses");
      text.lang = bibleEditions[edition].language;
      let previous;
      for (const verse of verses) {
        // A reading that continues into the next chapter shows where it does, and skipped verses show as a gap.
        const newChapter = previous && verse.chapter !== previous.chapter;
        if (!newChapter && verse.skipped) text.append("… ");
        text.append(element("sup", newChapter ? `${verse.chapter}:${verse.verse}` : String(verse.verse)), ` ${verse.text} `);
        previous = verse;
      }
      blocks.push(text);
    }
    const info = bibleEditions[edition];
    blocks.push(element("p", t(info.vulgate ? "readings.textSourceVulgate" : "readings.textSource", { edition: info.name, license: t("readings.publicDomain") }), "quiet"));
    status.replaceWith(...blocks);
  });
  return box;
}

function appendCitations(parent, readings) {
  const list = element("dl", "", "readings");
  for (const [label, citation] of Object.entries(readings)) {
    if (typeof citation !== "string") continue;
    const row = element("div");
    const cited = element("dd", formatAlternatives(citation));
    const text = readingText(citation);
    if (text) cited.append(text);
    row.append(element("dt", readingLabel(label)), cited);
    list.append(row);
  }
  if (list.childElementCount) parent.append(list);
  for (const [label, entries] of Object.entries(readings)) {
    if (!entries || typeof entries !== "object") continue;
    const group = element("div", "", "reading-group");
    group.append(element("h3", readingLabel(label)));
    appendCitations(group, entries);
    parent.append(group);
  }
}

function eventCard(event, title) {
  const card = element("article", "", "card");
  const heading = element("h2", title || event.title);
  if (!title) heading.lang = event.titleLanguage;
  card.append(heading);
  if (event.readings) appendCitations(card, event.readings);
  else card.append(element("p", t("readings.none"), "quiet"));
  return card;
}

function onlineCard(profileId, date, firstSunday, onBrowse) {
  const card = element("article", "", "card");
  card.append(element("h2", profileLabel(profileId)), element("p", t("readings.unavailable")));
  const actions = element("div", "", "actions");
  actions.append(onlineReadings(profileId, date));
  const year = Number(date.slice(0, 4)) < firstYear ? firstYear : lastYear;
  const browse = element("button", t("readings.browse", { year }), "secondary");
  browse.type = "button";
  browse.addEventListener("click", () => onBrowse(firstSunday ? sundayFrom(`${year}-01-01`) : `${year}-01-01`));
  actions.append(browse);
  card.append(actions);
  return card;
}

function showPlan(target, options) {
  if (!options?.length) return;
  const card = element("article", "", "card");
  card.append(element("h2", "Epiphany planning example"));
  const themes = element("dl", "", "readings");
  for (const option of options) {
    const row = element("div");
    row.append(element("dt", option.supporting_passage.reference), element("dd", option.theme));
    themes.append(row);
  }
  card.append(themes);
  target.append(card);
}

export function initCalendar(section, forService) {
  // Both views follow the calendar in Settings.
  const selector = section.querySelector("[data-profile]");
  const note = section.querySelector("[data-calendar-note]");
  let profile = settings().profile;
  const input = section.querySelector("[data-date]");
  const result = section.querySelector("[data-calendar-result]");
  const celebration = section.querySelector("[data-week-celebration]");
  const plan = section.querySelector("[data-plan]");
  const setLiturgy = forService && initLiturgyPlan(section);
  let current = 0;

  const chooseDate = (value) => {
    input.value = value;
    render();
  };
  async function render() {
    const version = ++current;
    const profileId = selector?.value ?? profile;
    if (note) {
      const change = element("a", t("liturgy.changeCalendar"));
      change.href = "#settings";
      note.replaceChildren(t("liturgy.calendarNote", { calendar: profileLabel(profileId) }), " · ", change);
    }
    const date = input.value;
    plan?.replaceChildren();
    if (setLiturgy) setLiturgy(null);
    if (celebration) celebration.hidden = true;
    if (!date) {
      result.replaceChildren(element("p", t("readings.choose")));
      return;
    }
    const sunday = celebration && weekSunday(date);
    const serviceDay = calendarDay(profileId, date);
    const sundayDay = sunday === date ? serviceDay : sunday && calendarDay(profileId, sunday);
    result.replaceChildren(element("p", t("readings.loading"), "quiet"));
    const [service, week] = await Promise.allSettled([serviceDay, sundayDay]);
    if (version !== current) return;

    const sundayEvent = primaryEvent(week.value?.day);
    if (sundayEvent) showCelebration(celebration, sundayEvent, sunday);

    if (service.status === "rejected") {
      const card = element("article", "", "card");
      card.append(element("p", t("readings.failed")), onlineReadings(profileId, date));
      result.replaceChildren(card);
      return;
    }
    if (!service.value) {
      result.replaceChildren(onlineCard(profileId, date, forService, chooseDate));
      return;
    }
    const { day, scope, sourceURL, provenance } = service.value;
    const source = element("p", "", "quiet");
    source.append(`${scope} · `, link(t("readings.sources"), sourceURL), " · ",
      link(t("readings.license"), "/data/liturgical-calendar.LICENSE"), " · ", onlineReadings(profileId, date));
    const cards = day.events.map((event) => eventCard(event, event.key === sundayEvent?.key && t("readings.mass")));
    result.replaceChildren(...cards, source);
    if (setLiturgy) {
      const event = primaryEvent(day);
      setLiturgy({ profileId, calendar: profileLabel(profileId), day, event, sourceURL, provenance });
    }
    if (plan && language === "en") {
      const published = await loadJSON("/api/plans.json").catch(() => null);
      if (version === current) showPlan(plan, published?.[profileId]?.[date]);
    }
  }

  if (selector) populateProfiles(selector, profile);
  const today = dateKey();
  input.value = forService ? sundayFrom(today) : today;
  selector?.addEventListener("change", render);
  input.addEventListener("change", render);
  section.querySelector("[data-today]")?.addEventListener("click", () => chooseDate(dateKey()));
  section.querySelector("[data-sunday]")?.addEventListener("click", () => chooseDate(sundayFrom(input.value || dateKey(), true)));
  render();
  return (next, date) => {
    profile = next;
    if (selector) selector.value = next;
    if (date) input.value = date;
    render();
  };
}
