import { initCalendar, initUpcomingSunday } from "./calendar.js?v=4";
import { initNovena, initRosary } from "./devotions.js";
import { initSettings, settings } from "./preferences.js";

const sections = new Map([...document.querySelectorAll(".view")].map((section) => [section.id, section]));
const controls = [];
const initialized = new Set();
const homeCelebration = document.querySelector("#home [data-week-celebration]");
const showUpcomingSunday = homeCelebration && initUpcomingSunday(homeCelebration);
let selectService;

initSettings(({ profile }) => controls.forEach((applyProfile) => applyProfile(profile)));

function displayView(focus) {
  const requested = location.hash.slice(1);
  const selected = sections.has(requested) ? requested : "home";
  const view = sections.get(selected);
  for (const section of sections.values()) section.hidden = section !== view;
  for (const link of document.querySelectorAll(".site-header a")) {
    if (link.hash === "#" + selected) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  if (selected === "home") showUpcomingSunday?.();
  if (!initialized.has(selected)) {
    if (selected === "liturgy") {
      selectService = initCalendar(view, true);
      controls.push(selectService);
    }
    if (selected === "readings") controls.push(initCalendar(view, false));
    if (selected === "novena") initNovena();
    if (selected === "rosary") initRosary();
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
displayView(false);

fetch("/api/reflection.json")
  .then((response) => response.ok ? response.json() : null)
  .then((data) => {
    const verse = data?.reflection;
    if (!verse || !["text", "reference", "translation"].every((key) =>
      typeof verse[key] === "string" && verse[key].trim())) return;
    for (const key of ["text", "reference", "translation"]) {
      document.getElementById("verse-" + key).textContent = verse[key];
    }
  })
  .catch(() => {
    // The HTML carries the featured verse as a fallback.
  });
