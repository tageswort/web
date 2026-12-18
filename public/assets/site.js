import { initAccount } from "./account.js?v=12";
import { dateKey, initCalendar, initUpcomingSunday } from "./calendar.js?v=12";
import { formatCitation } from "./citations.js?v=12";
import { initNovena, initRosary } from "./devotions.js?v=12";
import { language, translatePage } from "./i18n.js?v=12";
import { initSettings, settings } from "./preferences.js?v=12";
import { novenaKey, onStorageChange, rosaryKey } from "./storage.js?v=12";

const sections = new Map([...document.querySelectorAll(".view")].map((section) => [section.id, section]));
const controls = [];
const initialized = new Set();
const reload = new Map();
const homeCelebration = document.querySelector("#home [data-week-celebration]");
const showUpcomingSunday = homeCelebration && initUpcomingSunday(homeCelebration);
let selectService;
let shownReflection;

translatePage();
initSettings(({ profile }) => {
  controls.forEach((applyProfile) => applyProfile(profile));
  if (!sections.get("home").hidden) showHome();
});
onStorageChange(({ key, source }) => {
  if (source !== "user") reload.get(key)?.();
});

function showHome() {
  showUpcomingSunday?.();
  showReflection();
}

/** Shows today's reflection, or the featured verse if none is published for the calendar and language. */
async function showReflection() {
  const today = `/api/reflections/${settings().profile}/${language}/${dateKey()}.json`;
  if (shownReflection === today) return;
  shownReflection = today;
  for (const url of [today, language !== "en" && `/api/reflection.${language}.json`, "/api/reflection.json"]) {
    const data = url && await fetch(url).then((response) => response.ok ? response.json() : null).catch(() => null);
    if (shownReflection !== today || showVerse(data)) return;
  }
}

// The HTML carries the featured verse in English as a last resort.
function showVerse(data) {
  const verse = data?.reflection;
  if (!verse || !["text", "reference", "translation"].every((key) =>
    typeof verse[key] === "string" && verse[key].trim())) return false;
  const verseLanguage = data.language ?? "en";
  document.querySelector(".verse-card").lang = verseLanguage;
  document.getElementById("verse-text").textContent = verse.text;
  document.getElementById("verse-translation").textContent = verse.translation;
  document.getElementById("verse-reference").textContent = verseLanguage === "en" ? verse.reference : formatCitation(verse.reference);
  const why = document.getElementById("verse-why");
  why.textContent = typeof verse.why === "string" ? verse.why : "";
  why.hidden = !why.textContent;
  return true;
}

function displayView(focus) {
  const requested = location.hash.slice(1);
  const selected = sections.has(requested) ? requested : "home";
  const view = sections.get(selected);
  for (const section of sections.values()) section.hidden = section !== view;
  for (const link of document.querySelectorAll(".site-header a")) {
    if (link.hash === "#" + selected) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  if (selected === "home") showHome();
  if (!initialized.has(selected)) {
    if (selected === "liturgy") {
      selectService = initCalendar(view, true);
      controls.push(selectService);
    }
    if (selected === "readings") controls.push(initCalendar(view, false));
    if (selected === "novena") reload.set(novenaKey, initNovena());
    if (selected === "rosary") reload.set(rosaryKey, initRosary());
    initialized.add(selected);
  }
  const heading = view.querySelector("h1");
  document.title = selected === "home" ? "Tageswort" : `${heading.textContent} · Tageswort`;
  if (focus) {
    window.scrollTo(0, 0);
    heading.focus({ preventScroll: true });
  }
}

homeCelebration?.querySelector("a").addEventListener("click", () => {
  selectService?.(settings().profile, homeCelebration.querySelector("time").dateTime);
});
document.querySelector(".skip-link").addEventListener("click", (event) => {
  event.preventDefault();
  document.getElementById("main").focus();
});
window.addEventListener("hashchange", () => displayView(true));
document.addEventListener("visibilitychange", () => {
  // A page left open overnight shows the new day when the reader returns.
  if (document.visibilityState === "visible" && !sections.get("home").hidden) showHome();
});
displayView(false);
initAccount(document.getElementById("account"));
