import { initAccount } from "./account.js?v=16";
import { dateKey, initCalendar, initUpcomingSunday } from "./calendar.js?v=16";
import { formatCitation } from "./citations.js?v=16";
import { feedbackHref } from "./feedback.js?v=16";
import { initNovena, initRosary } from "./devotions.js?v=16";
import { language, t, translatePage } from "./i18n.js?v=16";
import { lectionaryReference, loadNumbering } from "./numbering.js?v=16";
import { initSettings, settings } from "./preferences.js?v=16";
import { profileLabel } from "./profiles.js?v=16";
import { initSaveNotice } from "./save-notice.js?v=16";
import { novenaPrefix, onStorageChange, rosaryKey } from "./storage.js?v=16";

const sections = new Map([...document.querySelectorAll(".view")].map((section) => [section.id, section]));
const controls = [];
const initialized = new Set();
const reload = new Map();
const homeCelebration = document.querySelector("#home [data-week-celebration]");
const showUpcomingSunday = homeCelebration && initUpcomingSunday(homeCelebration);
let selectService;
let novena;
// The day's reflection that is shown, and the one last asked for.
let shownReflection;
let askedFor = {};

translatePage();
initSaveNotice(document.querySelector("[data-save-notice]"));
document.querySelector("[data-feedback]").href = feedbackHref();
initSettings(({ profile }) => {
  controls.forEach((applyProfile) => applyProfile(profile));
  if (!sections.get("home").hidden) showHome();
});
onStorageChange(({ key, source }) => {
  if (source === "user") return;
  if (key.startsWith(novenaPrefix)) novena?.reload();
  else reload.get(key)?.();
});

function showHome() {
  showUpcomingSunday?.();
  showReflection();
}

/** Shows today's reflection, or the featured verse if none is published for the calendar and language. */
async function showReflection() {
  const today = `/api/reflections/${settings().profile}/${language}/${dateKey()}.json`;
  if (shownReflection === today) return;
  // A reflection can be published late, so a page that shows the featured verse asks again after a while.
  if (askedFor.url === today && Date.now() - askedFor.time < 5 * 60000) return;
  const request = { url: today, time: Date.now() };
  askedFor = request;
  for (const url of [today, language !== "en" && `/api/reflection.${language}.json`, "/api/reflection.json"]) {
    const data = url && await fetch(url).then((response) => response.ok ? response.json() : null).catch(() => null);
    if (askedFor !== request) return;
    if (!showVerse(data, url === today)) continue;
    if (url === today) shownReflection = today;
    else shownReflection = undefined;
    return;
  }
}

// The HTML carries the featured verse in English as a last resort. The label tells it from the day's own.
function showVerse(data, isDaily) {
  const verse = data?.reflection;
  if (!verse || !["text", "reference", "translation"].every((key) =>
    typeof verse[key] === "string" && verse[key].trim())) return false;
  const verseLanguage = data.language ?? "en";
  document.querySelector(".verse-card").lang = verseLanguage;
  document.getElementById("verse-text").textContent = verse.text;
  document.getElementById("verse-translation").textContent = verse.translation;
  document.getElementById("verse-reference").textContent = verseLanguage === "en" ? verse.reference : formatCitation(verse.reference);
  const label = t(isDaily ? "feedback.verse" : "verse.featured");
  document.getElementById("verse-label").textContent = label;
  showLectionaryNumber(verse);
  const why = document.getElementById("verse-why");
  why.textContent = typeof verse.why === "string" ? verse.why : "";
  why.hidden = !why.textContent;
  document.getElementById("verse-feedback").href = feedbackHref({
    topic: label, date: dateKey(), calendar: profileLabel(settings().profile),
    quote: [`${verse.reference}: ${verse.text}`, why.textContent].filter(Boolean).join("\n"),
  });
  return true;
}

/** Adds the lectionary's number where it differs, so the verse can be found in Daily Readings. */
async function showLectionaryNumber({ reference, translation }) {
  const line = document.getElementById("verse-lectionary");
  line.hidden = true;
  const counted = lectionaryReference(reference, translation, await loadNumbering());
  if (!counted || document.getElementById("verse-translation").textContent !== translation
    || document.getElementById("verse-reference").textContent !== (language === "en" ? reference : formatCitation(reference))) return;
  line.textContent = t("verse.lectionary", { reference: language === "en" ? counted : formatCitation(counted) });
  line.hidden = false;
}

function displayView(focus) {
  // A novena has its own address, such as #novena/anthony.
  const [requested, detail] = location.hash.slice(1).split("/");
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
    if (selected === "novena") novena = initNovena();
    if (selected === "rosary") reload.set(rosaryKey, initRosary());
    initialized.add(selected);
  }
  if (selected === "novena") novena.show(detail);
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
