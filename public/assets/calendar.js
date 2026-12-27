import { formatAlternatives, readingLabel } from "./citations.js?v=60";
import { formatDate, language, t } from "./i18n.js?v=60";
import { initLiturgyPlan, planObstacle } from "./liturgy-plan.js?v=60";
import { populateProfiles, settings } from "./preferences.js?v=60";
import { profileLabel, profiles } from "./profiles.js?v=60";
import { readingText } from "./reading-text.js?v=60";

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
  return loadJSON(`/api/calendar/${year}/names/${language}.json?v=60`).catch(() => ({}));
}

async function calendarDay(profileId, date) {
  const year = Number(date.slice(0, 4));
  if (year < firstYear || year > lastYear) return null;
  const [calendar, names] = await Promise.all([loadJSON(`/api/calendar/${year}/${profileId}.json?v=60`), eventNames(year)]);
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

// On a weekday of Lent or at the end of the year a memorial is only a commemoration. The Mass of the day stays.
const isCommemoration = (event) => event.rank === 1;

function primaryEvent(day) {
  return day?.events.reduce((highest, event) =>
    !highest || (event.rank > highest.rank && !isCommemoration(event)) ? event : highest, null);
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

/** The next solemnity on a weekday within two weeks that can be planned, such as Christmas. */
async function upcomingFeast(profileId) {
  const date = new Date(`${dateKey()}T00:00:00Z`);
  for (let days = 0; days < 14; days += 1, date.setUTCDate(date.getUTCDate() + 1)) {
    if (date.getUTCDay() === 0) continue;
    const key = date.toISOString().slice(0, 10);
    const snapshot = await calendarDay(profileId, key).catch(() => null);
    const event = primaryEvent(snapshot?.day);
    if (event && !planObstacle(snapshot.day, event)) return { date: key, event };
  }
  return null;
}

/** On the home page: the coming Sunday, and the next solemnity if there is one soon, the earlier first. */
export function initUpcomingSunday(card, feastCard) {
  let current = 0;
  return async () => {
    const version = ++current;
    const sunday = sundayFrom(dateKey());
    const snapshot = await calendarDay(settings().profile, sunday).catch(() => null);
    if (version !== current) return;
    const event = primaryEvent(snapshot?.day);
    if (event) showCelebration(card, event, sunday);
    else card.hidden = true;
    const feast = await upcomingFeast(settings().profile);
    if (version !== current) return;
    feastCard.hidden = true;
    if (!feast) return;
    showCelebration(feastCard, feast.event, feast.date);
    feastCard.querySelector("a").href = `#liturgy/${feast.date}`;
    if (feast.date < sunday) card.before(feastCard);
    else card.after(feastCard);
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

/** Who uses a set of readings, if that is known, and the page it comes from. */
function sourceLine({ name, publisher, url }) {
  const line = element("p", "", "quiet");
  line.append(...(name ? [name, " · "] : []), link(publisher, url));
  return line;
}

/**
 * `place` names the celebration or Mass the readings belong to, where a day has several. `sources` says where each
 * of several sets comes from.
 */
function appendCitations(parent, readings, place = [], sources = {}) {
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
    if (sources[label]) group.append(sourceLine(sources[label]));
    appendCitations(group, entries, [readingLabel(label), ...place]);
    parent.append(group);
  }
}

/** The readings the Lectionary suggests for a saint. They stay closed, because the ones of the weekday are the usual ones. */
function suggestedReadings(event) {
  const box = element("details", "", "suggested-readings");
  box.append(element("summary", t("readings.suggested")));
  appendCitations(box, event.suggested_readings, [event.title]);
  return box;
}

/** A saint who gives at most the collect. The name stands below the readings of the day, without any of its own. */
function commemorationNote({ title }) {
  return [element("h3", t("readings.commemoration", { name: title })), element("p", t("readings.commemorationNote"), "quiet")];
}

/** `weekday` is given for a memorial that takes readings from the weekday, so both stand in one card. */
function eventCard(event, title, isOneOfSeveral, weekday) {
  const card = element("article", "", "card");
  const heading = element("h2", title || event.title);
  if (!title) heading.lang = event.titleLanguage;
  card.append(heading);
  if (weekday) {
    const own = Object.keys(event.readings).filter((label) => !event.weekday_readings.includes(label));
    card.append(element("p", t("readings.weekday", { day: weekday.title }), "quiet"));
    if (own.length) card.append(element("p", t("readings.own", { parts: own.map((label) => readingLabel(label)).join(", ") }), "quiet"));
  }
  if (event.readings) appendCitations(card, event.readings, isOneOfSeveral ? [event.title] : [], event.reading_sources);
  else card.append(element("p", t("readings.none"), "quiet"));
  if (event.suggested_readings) card.append(suggestedReadings(event));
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
 * follows the day or the coming Sunday. A date that was picked, came with the address, or has an
 * open plan stays, and stands in the address, so a reload or a copied link opens it again, also
 * when it happens to be today's.
 */
export function initCalendar(section, forService, startDate) {
  // Both views follow the calendar in Settings.
  const selector = section.querySelector("[data-profile]");
  const note = section.querySelector("[data-calendar-note]");
  let profile = settings().profile;
  const input = section.querySelector("[data-date]");
  const result = section.querySelector("[data-calendar-result]");
  const celebration = section.querySelector("[data-week-celebration]");
  let isChosen = false;
  // The readings of the day. An open plan lists them itself, so they aren't shown twice.
  let readings;
  const setLiturgy = forService && initLiturgyPlan(section, (isOpen) => {
    if (readings) readings.hidden = isOpen;
    if (!isOpen) return;
    isChosen = true;
    setAddress();
  });
  let current = 0;

  const usualDate = () => (forService ? sundayFrom(dateKey()) : dateKey());
  let failed = false;
  function setAddress() {
    if (location.hash.slice(1).split("/")[0] !== section.id) return;
    const address = `#${section.id}${isChosen && input.value ? `/${input.value}` : ""}`;
    if (location.hash !== address) history.replaceState(null, "", address);
  }
  function chooseDate(value, stay = true) {
    input.value = value;
    isChosen = stay;
    setAddress();
    render();
  }
  async function render() {
    const version = ++current;
    const profileId = selector?.value ?? profile;
    if (feastButton) offerFeast(profileId);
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
    // On another day the card would name the Sunday before, above the readings of the day itself.
    if (sundayEvent && sunday === date) showCelebration(celebration, sundayEvent, sunday);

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
    source.append(`${scope} · `, link(t("readings.sources"), "/sources/"), " · ",
      link(t("readings.license"), "/data/liturgical-calendar.LICENSE"), " · ", onlineReadings(profileId, date));
    const weekday = day.events.some((event) => event.weekday_readings) ? day.events.find((event) => event.rank === 0) : undefined;
    const events = day.events.filter((event) => event !== weekday && !isCommemoration(event));
    const cards = events.map((event) => eventCard(event, event.key === sundayEvent?.key && t("readings.mass"), events.length > 1,
      event.weekday_readings ? weekday : undefined));
    cards[0].append(...day.events.filter(isCommemoration).flatMap(commemorationNote));
    readings = element("div", "", "stack");
    readings.append(...cards);
    result.replaceChildren(readings, source);
    if (setLiturgy) {
      const event = primaryEvent(day);
      setLiturgy({ profileId, calendar: profileLabel(profileId), day, event, sourceURL, provenance });
    }
  }

  const feastButton = section.querySelector("[data-feast]");
  let feastDate;
  async function offerFeast(profileId) {
    const feast = await upcomingFeast(profileId);
    feastButton.hidden = !feast;
    if (!feast) return;
    feastDate = feast.date;
    feastButton.textContent = `${feast.event.title} · ${formatDate(feast.date)}`;
    feastButton.lang = feast.event.titleLanguage;
  }
  feastButton?.addEventListener("click", () => chooseDate(feastDate));

  if (selector) populateProfiles(selector, profile);
  selector?.addEventListener("change", render);
  input.addEventListener("change", () => chooseDate(input.value));
  section.querySelector("[data-today]")?.addEventListener("click", () => chooseDate(dateKey(), false));
  section.querySelector("[data-sunday]")?.addEventListener("click", () => chooseDate(sundayFrom(input.value || dateKey(), true)));
  window.addEventListener("online", () => { if (failed) render(); });
  const linkedDate = addressDate(startDate);
  chooseDate(linkedDate ?? usualDate(), Boolean(linkedDate));
  return {
    applyProfile(next) {
      profile = next;
      if (selector) selector.value = next;
      render();
    },
    /** Opens a date from an address. */
    open: chooseDate,
    /** Opens today or the coming Sunday and follows it from then on. */
    follow: () => chooseDate(usualDate(), false),
    /** The reader came back to this view. A page left open overnight moves on, but not from a chosen date. */
    resume() {
      if (!isChosen && input.value !== usualDate()) chooseDate(usualDate(), false);
      else setAddress();
    },
  };
}
