import { bibleEditions, loadPassage } from "./bible-text.js?v=18";
import { formatAlternatives, formatCitation, readingLabel } from "./citations.js?v=18";
import { formatDate, language, t } from "./i18n.js?v=18";
import { initLiturgyPlan } from "./liturgy-plan.js?v=18";
import { populateProfiles, settings } from "./preferences.js?v=18";
import { profileLabel, profiles } from "./profiles.js?v=18";
import { loadBibleIndex } from "./references.js?v=18";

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

export function sundayFrom(key, strict = false) {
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

async function bookCodes() {
  const index = await loadBibleIndex();
  if (!index) throw new Error("The Bible index couldn't be loaded");
  return Object.fromEntries(index.books.map((book) => [book.name, book.id]));
}

/** "Read the text" under a reading, loaded when opened, in the translation chosen in Settings. */
function readingText(citation, name) {
  const edition = settings().bible;
  if (!Object.hasOwn(bibleEditions, edition)) return null;
  const box = element("details", "", "reading-text");
  const summary = element("summary", t("readings.text"));
  // A day can have many of these, so the name says which reading each one opens.
  summary.setAttribute("aria-label", `${t("readings.text")}: ${name}`);
  const content = element("div");
  content.setAttribute("aria-live", "polite");
  box.append(summary, content);
  let state = "closed";
  async function load() {
    if (state === "loading" || state === "shown") return;
    state = "loading";
    content.replaceChildren(element("p", t("readings.loading"), "quiet"));
    try {
      content.replaceChildren(...await passages(citation, edition));
      state = "shown";
    } catch {
      // Without a connection the text may well exist, so this isn't the message for a missing passage.
      state = "failed";
      const again = element("button", t("save.retry"), "secondary");
      again.type = "button";
      again.addEventListener("click", load);
      content.replaceChildren(element("p", t("readings.textFailed"), "quiet"), again);
      window.addEventListener("online", () => { if (box.open) load(); }, { once: true });
    }
  }
  box.addEventListener("toggle", () => { if (box.open) load(); });
  return box;
}

async function passages(citation, edition) {
  const books = await bookCodes();
  const alternatives = citation.split("|").map((part) => part.trim());
  const blocks = [];
  for (const alternative of alternatives) {
    if (alternatives.length > 1) blocks.push(element("h4", formatCitation(alternative)));
    const verses = await loadPassage(edition, alternative, books);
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
  return blocks;
}

/** `place` names the celebration or Mass the readings belong to, where a day has several. */
function appendCitations(parent, readings, place = []) {
  const list = element("dl", "", "readings");
  for (const [label, citation] of Object.entries(readings)) {
    if (typeof citation !== "string") continue;
    const row = element("div");
    const cited = element("dd", formatAlternatives(citation));
    const text = readingText(citation, [readingLabel(label), formatAlternatives(citation), ...place].join(", "));
    if (text) cited.append(text);
    row.append(element("dt", readingLabel(label)), cited);
    list.append(row);
  }
  if (list.childElementCount) parent.append(list);
  for (const [label, entries] of Object.entries(readings)) {
    if (!entries || typeof entries !== "object") continue;
    const group = element("div", "", "reading-group");
    group.append(element("h3", readingLabel(label)));
    appendCitations(group, entries, [readingLabel(label), ...place]);
    parent.append(group);
  }
}

function eventCard(event, title, isOneOfSeveral) {
  const card = element("article", "", "card");
  const heading = element("h2", title || event.title);
  if (!title) heading.lang = event.titleLanguage;
  card.append(heading);
  if (event.readings) appendCitations(card, event.readings, isOneOfSeveral ? [event.title] : []);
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

/** A date from an address such as #readings/2026-12-25, or undefined. */
export function addressDate(text) {
  const time = /^\d{4}-\d{2}-\d{2}$/.test(text ?? "") ? new Date(`${text}T00:00:00Z`) : undefined;
  return time && Number.isFinite(time.getTime()) && time.toISOString().slice(0, 10) === text ? text : undefined;
}

/**
 * Shows the readings or the Liturgy Helper for a date. Without a choice by the reader the view
 * follows the day or the coming Sunday; a chosen date stays and stands in the address, so a
 * reload or a shared link opens it again.
 */
export function initCalendar(section, forService, startDate) {
  // Both views follow the calendar in Settings.
  const selector = section.querySelector("[data-profile]");
  const note = section.querySelector("[data-calendar-note]");
  let profile = settings().profile;
  const input = section.querySelector("[data-date]");
  const result = section.querySelector("[data-calendar-result]");
  const celebration = section.querySelector("[data-week-celebration]");
  const setLiturgy = forService && initLiturgyPlan(section);
  let current = 0;

  const usualDate = () => (forService ? sundayFrom(dateKey()) : dateKey());
  let isChosen = false;
  let failed = false;
  function setAddress() {
    if (location.hash.slice(1).split("/")[0] !== section.id) return;
    const address = `#${section.id}${isChosen && input.value ? `/${input.value}` : ""}`;
    if (location.hash !== address) history.replaceState(null, "", address);
  }
  function chooseDate(value, stay = value !== usualDate()) {
    input.value = value;
    isChosen = stay;
    setAddress();
    render();
  }
  async function render() {
    const version = ++current;
    const profileId = selector?.value ?? profile;
    if (note) {
      const change = element("a", t("liturgy.changeCalendar"));
      change.href = "#settings";
      note.replaceChildren(t("liturgy.calendarNote", { calendar: profileLabel(profileId) }), " · ", change);
    }
    const date = input.value;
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
    failed = service.status === "rejected";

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
    const cards = day.events.map((event) => eventCard(event, event.key === sundayEvent?.key && t("readings.mass"), day.events.length > 1));
    result.replaceChildren(...cards, source);
    if (setLiturgy) {
      const event = primaryEvent(day);
      setLiturgy({ profileId, calendar: profileLabel(profileId), day, event, sourceURL, provenance });
    }
  }

  if (selector) populateProfiles(selector, profile);
  selector?.addEventListener("change", render);
  input.addEventListener("change", () => chooseDate(input.value));
  section.querySelector("[data-today]")?.addEventListener("click", () => chooseDate(dateKey()));
  section.querySelector("[data-sunday]")?.addEventListener("click", () => chooseDate(sundayFrom(input.value || dateKey(), true)));
  // A plan belongs to its Sunday, also after that Sunday has passed.
  section.querySelector("[data-generate-liturgy]")?.addEventListener("click", () => {
    isChosen = true;
    setAddress();
  });
  window.addEventListener("online", () => { if (failed) render(); });
  chooseDate(addressDate(startDate) ?? usualDate());
  return {
    applyProfile(next) {
      profile = next;
      if (selector) selector.value = next;
      render();
    },
    /** Opens a date, as from an address or a link on another view. */
    open: chooseDate,
    /** The reader came back to this view. A page left open overnight moves on, but not away from a plan. */
    resume() {
      const isPlanning = Boolean(section.querySelector("[data-plan-field]"));
      if (!isChosen && !isPlanning && input.value !== usualDate()) chooseDate(usualDate());
      else setAddress();
    },
  };
}
