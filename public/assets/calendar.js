import { populateProfiles, profiles, settings } from "./preferences.js";
import { initLiturgyPlan } from "./liturgy-plan.js?v=4";

const sourcesURL = "https://github.com/tageswort/verse/blob/main/data/SOURCES.md";
const calendarFiles = new Map([
  ["2026", "/api/sundays-2026.json"],
  ["2027", "/api/liturgy-2027.json"],
]);
const calendarPromises = new Map();
const sundayFormat = new Intl.DateTimeFormat("en-NZ", { dateStyle: "long", timeZone: "UTC" });
let planPromise;

function loadJSON(url) {
  return fetch(url).then((response) => {
    if (!response.ok) throw new Error(`Unable to load ${url}`);
    return response.json();
  });
}

async function calendarDay(profileId, date) {
  const url = calendarFiles.get(date.slice(0, 4));
  if (!url) return null;
  if (!calendarPromises.has(url)) {
    calendarPromises.set(url, loadJSON(url).catch((error) => {
      calendarPromises.delete(url);
      throw error;
    }));
  }
  const snapshot = await calendarPromises.get(url);
  const profile = snapshot.profiles?.find((item) => item.id === profileId);
  const day = (profile?.days ?? snapshot.days)?.find((item) => item.date === date);
  if (!day) return null;
  const scope = {
    regional_baseline: "Regional calendar baseline",
    national_baseline: "National calendar baseline",
  }[profile?.scope] ?? "General Roman calendar";
  return { day, scope, sourceURL: snapshot.source_url ?? sourcesURL };
}

function plans() {
  return planPromise ??= loadJSON("/api/plans.json").catch((error) => {
    planPromise = undefined;
    throw error;
  });
}

function dateKey(date = new Date()) {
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
  time.textContent = sundayFormat.format(new Date(`${sunday}T00:00:00Z`));
  card.querySelector("h2").textContent = event.name;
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
    return link("Read at USCCB", `https://bible.usccb.org/bible/readings/${month}${day}${year.slice(-2)}.cfm`);
  }
  return link(`Read at ${profile.publisher}`, profile.online);
}

function titleCase(value) {
  return value.replaceAll("_", " ").toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function appendCitations(parent, readings) {
  const list = element("dl", "", "readings");
  for (const [label, citation] of Object.entries(readings)) {
    if (typeof citation !== "string") continue;
    const row = element("div");
    row.append(element("dt", titleCase(label)), element("dd", citation.replace(/\s*\|\s*/g, " or ")));
    list.append(row);
  }
  if (list.childElementCount) parent.append(list);
  for (const [label, entries] of Object.entries(readings)) {
    if (!entries || typeof entries !== "object") continue;
    const group = element("div", "", "reading-group");
    group.append(element("h3", titleCase(label)));
    appendCitations(group, entries);
    parent.append(group);
  }
}

function eventCard(event, title = event.name) {
  const card = element("article", "", "card");
  card.append(element("h2", title));
  if (event.readings) appendCitations(card, event.readings);
  else card.append(element("p", "This calendar entry has no bundled reading references.", "quiet"));
  return card;
}

function onlineCard(profileId, date, firstSunday, onBrowse) {
  const profile = profiles[profileId];
  const card = element("article", "", "card");
  card.append(element("h2", profile.label), element("p", "Bundled readings are unavailable for this date."));
  const actions = element("div", "", "actions");
  actions.append(onlineReadings(profileId, date));
  const browse = element("button", "Browse 2027", "secondary");
  browse.type = "button";
  browse.addEventListener("click", () => onBrowse(firstSunday ? sundayFrom("2027-01-01") : "2027-01-01"));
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
  const selector = section.querySelector("[data-profile]");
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
    const profileId = selector.value;
    const date = input.value;
    plan?.replaceChildren();
    if (setLiturgy) setLiturgy(null);
    if (celebration) celebration.hidden = true;
    if (!date) {
      result.replaceChildren(element("p", "Choose a date."));
      return;
    }
    const sunday = celebration && weekSunday(date);
    const serviceDay = calendarDay(profileId, date);
    const sundayDay = sunday === date ? serviceDay : sunday && calendarDay(profileId, sunday);
    result.replaceChildren(element("p", "Loading readings…", "quiet"));
    const [service, week] = await Promise.allSettled([serviceDay, sundayDay]);
    if (version !== current) return;

    const sundayEvent = primaryEvent(week.value?.day);
    if (sundayEvent) showCelebration(celebration, sundayEvent, sunday);

    if (service.status === "rejected") {
      const card = element("article", "", "card");
      card.append(element("p", "Couldn’t load the calendar."), onlineReadings(profileId, date));
      result.replaceChildren(card);
      return;
    }
    if (!service.value) {
      result.replaceChildren(onlineCard(profileId, date, forService, chooseDate));
      return;
    }
    const { day, scope, sourceURL } = service.value;
    const source = element("p", "", "quiet");
    source.append(`${scope} · `, link("Calendar sources", sourceURL), " · ",
      link("Data license", "/data/liturgical-calendar.LICENSE"), " · ", onlineReadings(profileId, date));
    const cards = day.events.map((event) => eventCard(event, event === sundayEvent ? "Mass readings" : event.name));
    result.replaceChildren(...cards, source);
    if (setLiturgy) {
      const event = primaryEvent(day);
      setLiturgy({ profileId, calendar: profiles[profileId].label, day, event, sourceURL });
    }
    if (plan) {
      const published = await plans().catch(() => null);
      if (version === current) showPlan(plan, published?.[profileId]?.[date]);
    }
  }

  populateProfiles(selector, settings().profile);
  const today = dateKey();
  input.value = forService ? sundayFrom(today) : today;
  selector.addEventListener("change", render);
  input.addEventListener("change", render);
  section.querySelector("[data-today]")?.addEventListener("click", () => chooseDate(dateKey()));
  section.querySelector("[data-sunday]")?.addEventListener("click", () => chooseDate(sundayFrom(input.value || dateKey(), true)));
  render();
  return (profile, date) => {
    selector.value = profile;
    if (date) input.value = date;
    render();
  };
}
