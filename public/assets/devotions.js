import { dateKey } from "./calendar.js?v=30";
import { formatCitation } from "./citations.js?v=30";
import { language, locale, t } from "./i18n.js?v=30";
import { loadCatalog, loadNovena, novenaStatus, orderNovenas } from "./novenas.js?v=30";
import { settings } from "./preferences.js?v=30";
import { novenaPrefix, readLocal, rosaryKey, writeLocal } from "./storage.js?v=30";

const { mysteries, novena: days, prayers } = locale;
const byId = (id) => document.getElementById(id);

const novenaReferences = ["Isaiah 43:19", "John 1:5", "Galatians 6:2", "Romans 12:12", "Matthew 11:28", "Psalm 118:24", "Matthew 5:9", "Galatians 6:9", "Romans 15:13"];

const dateFormat = new Intl.DateTimeFormat(language, { day: "numeric", month: "long", timeZone: "UTC" });

function element(tag, text = "", className = "") {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  return node;
}

// The novena written for Tageswort, whose texts are part of each language.
const hope = { id: "hope", rule: null, popular: null, own: true };

function hopeTexts() {
  return {
    id: "hope", name: t("novena.title"), about: t("novena.intro"), closing: [],
    days: days.map(([title, text], day) => ({ title, text, reference: formatCitation(novenaReferences[day]) })),
  };
}

function progressOf(id, length = 9) {
  const stored = readLocal(novenaPrefix + id, []);
  return new Set(Array.isArray(stored) ? stored.filter((day) => Number.isInteger(day) && day >= 0 && day < length) : []);
}

function whenText(status) {
  if (status.kind === "any") return t("novena.anyTime");
  return t("novena.window", { start: dateFormat.format(status.start), end: dateFormat.format(status.end) });
}

function badgeText(status) {
  if (status.kind === "now") return t("novena.today", { day: status.day });
  // A novena that begins within three weeks is worth knowing about now.
  if (status.kind === "upcoming" && status.start - Date.parse(`${dateKey()}T00:00:00Z`) <= 21 * 86400000) {
    return t("novena.soon", { date: dateFormat.format(status.start) });
  }
  return "";
}

/**
 * Shows the list of novenas, or one novena by its id, and returns
 * { show(id), reload() } for the page to call.
 */
export function initNovena() {
  const section = byId("novena");
  const heading = section.querySelector("h1");
  const list = section.querySelector("[data-novena-list]");
  const detail = section.querySelector("[data-novena-detail]");
  let catalog = [];
  let current;
  let prayed;
  let selected;
  let shownId;
  let version = 0;

  const buttons = Array.from({ length: 9 }, (_, day) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = String(day + 1);
    button.addEventListener("click", () => { selected = day; renderDay(); });
    return button;
  });
  byId("novena-days").replaceChildren(...buttons);

  async function showList() {
    const today = Date.parse(`${dateKey()}T00:00:00Z`);
    const entries = orderNovenas([...catalog, hope], { language, calendar: settings().profile, today });
    const groups = [[t("novena.popular"), entries.filter((entry) => entry.popular)], [t("novena.more"), entries.filter((entry) => !entry.popular)]];
    const content = [];
    for (const [title, items] of groups) {
      if (!items.length) continue;
      const group = element("ul", "", "novena-list");
      for (const { novena, status } of items) {
        const item = element("li");
        const link = element("a", novena.own ? t("novena.title") : novena.names?.[language] ?? novena.names?.en ?? novena.id);
        link.href = `#novena/${novena.id}`;
        const facts = [whenText(status)];
        const count = progressOf(novena.id).size;
        if (count) facts.push(t("novena.progress", { count, total: 9 }));
        item.append(link, element("p", facts.join(" · "), "quiet"));
        const badge = badgeText(status);
        if (badge) item.append(element("p", badge, "novena-badge"));
        group.append(item);
      }
      // Headings only help when there are two groups.
      if (groups.every(([, other]) => other.length)) content.push(element("h2", title));
      content.push(group);
    }
    byId("novena-groups").replaceChildren(...content);
  }

  function renderDay() {
    const day = current.days[selected];
    byId("novena-step").textContent = t("novena.step", { day: selected + 1, total: 9 });
    byId("novena-title").textContent = day.title;
    byId("novena-reference").textContent = day.reference ?? "";
    byId("novena-reference").hidden = !day.reference;
    byId("novena-text").textContent = day.text;
    byId("novena-progress").textContent = t("novena.progress", { count: prayed.size, total: 9 });
    byId("novena-complete").textContent = t(prayed.has(selected) ? "novena.unmark" : "novena.mark");
    byId("novena-reset").hidden = prayed.size !== 9;
    buttons.forEach((button, index) => {
      button.setAttribute("aria-pressed", String(index === selected));
      button.setAttribute("aria-label", t(prayed.has(index) ? "novena.dayPrayed" : "novena.day", { day: index + 1 }));
      button.classList.toggle("complete", prayed.has(index));
    });
  }

  function loadProgress() {
    prayed = progressOf(current.id);
    selected = current.days.findIndex((_, day) => !prayed.has(day));
    if (selected === -1) selected = 8;
    renderDay();
  }

  // What isn't translated is English, also for a screen reader.
  const ownTexts = [heading, ...["about", "goals", "source", "title", "text", "prayer", "ending"].map((name) => byId(`novena-${name}`))];

  function showTexts(entry, texts) {
    current = texts;
    for (const node of ownTexts) node.lang = texts.fallback ? "en" : language;
    heading.textContent = texts.name;
    document.title = `${texts.name} · Tageswort`;
    const status = novenaStatus(entry.rule, Date.parse(`${dateKey()}T00:00:00Z`));
    byId("novena-when").textContent = [whenText(status), badgeText(status)].filter(Boolean).join(" · ");
    byId("novena-about").textContent = texts.about;
    byId("novena-goals").textContent = texts.goals ?? "";
    byId("novena-goals").hidden = !texts.goals;
    byId("novena-source").textContent = texts.source ?? "";
    byId("novena-source").hidden = !texts.source;
    byId("novena-english").hidden = !texts.fallback;
    byId("novena-prayer-box").hidden = !texts.prayer;
    byId("novena-prayer").textContent = texts.prayer ?? "";
    byId("novena-closing").hidden = !texts.closing.length && !texts.ending;
    byId("novena-closing-list").replaceChildren(...texts.closing.map((key) => {
      const [name, words] = prayers[key];
      const box = element("details", "", "plan-suggestions");
      box.append(element("summary", name), element("p", words, "prayer"));
      return box;
    }));
    byId("novena-ending").textContent = texts.ending ?? "";
    byId("novena-ending").hidden = !texts.ending;
    loadProgress();
  }

  async function show(id) {
    const request = ++version;
    if (!catalog.length) catalog = await loadCatalog();
    if (request !== version) return;
    const entry = id === "hope" ? hope : catalog.find((novena) => novena.id === id);
    const texts = entry && (entry.own ? hopeTexts() : await loadNovena(entry, language));
    if (request !== version) return;
    shownId = texts ? id : undefined;
    list.hidden = Boolean(texts);
    detail.hidden = !texts;
    if (texts) {
      showTexts(entry, texts);
      return;
    }
    heading.textContent = t("novena.listTitle");
    heading.lang = language;
    document.title = `${heading.textContent} · Tageswort`;
    await showList();
  }

  byId("novena-complete").addEventListener("click", () => {
    if (prayed.has(selected)) prayed.delete(selected);
    else prayed.add(selected);
    writeLocal(novenaPrefix + current.id, [...prayed].sort((a, b) => a - b));
    renderDay();
  });
  byId("novena-reset").addEventListener("click", () => {
    prayed.clear();
    selected = 0;
    writeLocal(novenaPrefix + current.id, []);
    renderDay();
  });

  return {
    show,
    // Progress from another device appears in the open view.
    reload() {
      if (shownId && current) loadProgress();
      else if (!list.hidden) showList();
    },
  };
}

function todayMysteries() {
  return ["glorious", "joyful", "sorrowful", "glorious", "luminous", "sorrowful", "joyful"][new Date().getDay()];
}

function stepsFor(mysterySet) {
  const steps = [
    ...["cross", "creed", "father"].map((prayer) => ({ prayer, label: t("rosary.opening") })),
    ...["faith", "hope", "charity"].map((virtue) => ({ prayer: "mary", label: t(`rosary.${virtue}`) })),
    { prayer: "glory", label: t("rosary.opening") },
  ];
  mysteries[mysterySet].forEach((mystery, index) => {
    const label = t("rosary.decade", { decade: index + 1 });
    steps.push({ prayer: "father", mystery, label });
    for (let bead = 1; bead <= 10; bead++) steps.push({ prayer: "mary", mystery, label, bead });
    steps.push({ prayer: "glory", mystery, label });
  });
  for (const prayer of ["queen", "closing", "cross"]) steps.push({ prayer, label: t("rosary.closing") });
  return steps;
}

/** Shows the Rosary and returns a function that shows the saved position again. */
export function initRosary() {
  let group;
  let progress;
  function load() {
    const saved = readLocal(rosaryKey, {});
    group = Object.hasOwn(mysteries, saved.group ?? "") ? saved.group : todayMysteries();
    progress = saved.progress && typeof saved.progress === "object" ? { ...saved.progress } : {};
    render();
  }
  const picker = byId("rosary-mysteries");
  const beads = Array.from({ length: 10 }, () => document.createElement("span"));
  byId("rosary-beads").replaceChildren(...beads);
  function currentStep(steps) {
    const index = progress[group];
    return Number.isInteger(index) && index >= 0 && index <= steps.length ? index : 0;
  }
  function render() {
    const steps = stepsFor(group);
    const index = currentStep(steps);
    const step = steps[index];
    picker.value = group;
    const [title, prayer] = step ? prayers[step.prayer] : [t("rosary.complete"), ""];
    byId("rosary-title").textContent = title;
    byId("rosary-step").textContent = step ? [step.label, step.bead && t("rosary.bead", { bead: step.bead })].filter(Boolean).join(" · ") : "";
    byId("rosary-mystery").textContent = step?.mystery ?? "";
    byId("rosary-prayer").textContent = prayer;
    byId("rosary-beads").hidden = !step?.bead;
    beads.forEach((bead, i) => {
      bead.classList.toggle("prayed", i + 1 < step?.bead);
      bead.classList.toggle("current", i + 1 === step?.bead);
    });
    byId("rosary-back").disabled = index === 0;
    byId("rosary-next").disabled = !step;
    byId("rosary-next").textContent = t(index === steps.length - 1 ? "rosary.finish" : "rosary.next");
    byId("rosary-reset").disabled = index === 0;
  }
  function save() {
    writeLocal(rosaryKey, { group, progress });
    render();
  }
  /** Moves to another step. A new prayer begins on the screen, also after a long one; a repeated one stays where it is. */
  function move(index) {
    const previous = byId("rosary-title").textContent;
    progress[group] = index;
    save();
    const start = byId("rosary-step");
    if (byId("rosary-title").textContent !== previous && start.getBoundingClientRect().top < 0) start.closest("article").scrollIntoView({ block: "start" });
  }
  picker.addEventListener("change", () => { group = picker.value; save(); });
  byId("rosary-today").addEventListener("click", () => { group = todayMysteries(); save(); });
  byId("rosary-back").addEventListener("click", () => {
    move(Math.max(0, currentStep(stepsFor(group)) - 1));
  });
  byId("rosary-next").addEventListener("click", () => {
    const steps = stepsFor(group);
    move(Math.min(steps.length, currentStep(steps) + 1));
  });
  byId("rosary-reset").addEventListener("click", () => move(0));
  byId("rosary-links").replaceChildren(...locale.rosaryLinks.flatMap(([text, url], index) => {
    const link = document.createElement("a");
    link.href = url;
    link.textContent = text;
    return index ? [" · ", link] : [link];
  }));
  load();
  return load;
}
