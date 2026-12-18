import { formatCitation } from "./citations.js?v=10";
import { locale, t } from "./i18n.js?v=10";
import { novenaKey, readLocal, rosaryKey, writeLocal } from "./storage.js?v=10";

const { mysteries, novena: days, prayers } = locale;
const byId = (id) => document.getElementById(id);

const novenaReferences = ["Isaiah 43:19", "John 1:5", "Galatians 6:2", "Romans 12:12", "Matthew 11:28", "Psalm 118:24", "Matthew 5:9", "Galatians 6:9", "Romans 15:13"];

/** Shows the novena and returns a function that shows the saved progress again. */
export function initNovena() {
  let prayed;
  let selected;
  function load() {
    const stored = readLocal(novenaKey, []);
    prayed = new Set(Array.isArray(stored) ? stored.filter((day) => Number.isInteger(day) && day >= 0 && day < days.length) : []);
    selected = days.findIndex((_, day) => !prayed.has(day));
    if (selected === -1) selected = days.length - 1;
    render();
  }
  const buttons = days.map((_, day) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = String(day + 1);
    button.addEventListener("click", () => { selected = day; render(); });
    return button;
  });
  byId("novena-days").replaceChildren(...buttons);
  function render() {
    const [title, prayer] = days[selected];
    byId("novena-step").textContent = t("novena.step", { day: selected + 1, total: days.length });
    byId("novena-title").textContent = title;
    byId("novena-reference").textContent = formatCitation(novenaReferences[selected]);
    byId("novena-prayer").textContent = prayer;
    byId("novena-progress").textContent = t("novena.progress", { count: prayed.size, total: days.length });
    byId("novena-complete").textContent = t(prayed.has(selected) ? "novena.unmark" : "novena.mark");
    byId("novena-reset").hidden = prayed.size !== days.length;
    buttons.forEach((button, day) => {
      button.setAttribute("aria-pressed", String(day === selected));
      button.setAttribute("aria-label", t(prayed.has(day) ? "novena.dayPrayed" : "novena.day", { day: day + 1 }));
      button.classList.toggle("complete", prayed.has(day));
    });
  }
  byId("novena-complete").addEventListener("click", () => {
    if (prayed.has(selected)) prayed.delete(selected);
    else prayed.add(selected);
    writeLocal(novenaKey, [...prayed]);
    render();
  });
  byId("novena-reset").addEventListener("click", () => {
    prayed.clear();
    selected = 0;
    writeLocal(novenaKey, []);
    render();
  });
  load();
  return load;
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
  picker.addEventListener("change", () => { group = picker.value; save(); });
  byId("rosary-today").addEventListener("click", () => { group = todayMysteries(); save(); });
  byId("rosary-back").addEventListener("click", () => {
    progress[group] = Math.max(0, currentStep(stepsFor(group)) - 1);
    save();
  });
  byId("rosary-next").addEventListener("click", () => {
    const steps = stepsFor(group);
    progress[group] = Math.min(steps.length, currentStep(steps) + 1);
    save();
  });
  byId("rosary-reset").addEventListener("click", () => { progress[group] = 0; save(); });
  byId("rosary-links").replaceChildren(...locale.rosaryLinks.flatMap(([text, url], index) => {
    const link = document.createElement("a");
    link.href = url;
    link.textContent = text;
    return index ? [" · ", link] : [link];
  }));
  load();
  return load;
}
