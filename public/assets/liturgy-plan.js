import { readLocal, writeLocal } from "./preferences.js";
import { intentionLabels, liturgySuggestions, musicLabels } from "./liturgy-suggestions.js";

const readingLabels = {
  first_reading: "First reading",
  responsorial_psalm: "Responsorial Psalm",
  second_reading: "Second reading",
  gospel_acclamation: "Gospel acclamation",
  gospel: "Gospel",
};
const dateFormat = new Intl.DateTimeFormat("en-NZ", { dateStyle: "long", timeZone: "UTC" });

function node(tag, text = "", className = "") {
  const element = document.createElement(tag);
  element.textContent = text;
  element.className = className;
  return element;
}

function button(text, action, className = "secondary") {
  const control = node("button", text, className);
  control.type = "button";
  control.addEventListener("click", action);
  return control;
}

function suggestMore(label, options, apply) {
  const details = node("details", "", "plan-suggestions");
  const summary = node("summary", "Suggest more");
  summary.setAttribute("aria-label", `Suggest more · ${label}`);
  const list = node("ul");
  for (const [value, why] of options) {
    const item = node("li");
    item.append(node("strong", value), node("p", why, "quiet"));
    const choose = button("Use this", () => apply(value, why));
    choose.setAttribute("aria-label", `Use ${value}`);
    item.append(choose);
    list.append(item);
  }
  details.append(summary, list);
  return details;
}

function editField(label, entry, save, { options, multiline = false } = {}) {
  const group = node("div", "", "plan-field");
  const caption = node("label", label);
  const input = node(multiline ? "textarea" : "input");
  if (multiline) input.rows = 2;
  input.value = entry.text;
  input.addEventListener("input", () => {
    entry.text = input.value;
    delete entry.reason;
    save();
  });
  caption.append(input);
  group.append(caption);
  if (options) {
    group.append(suggestMore(label, options, (value, reason) => {
      input.value = value;
      entry.text = value;
      entry.reason = reason;
      save();
      input.focus();
    }));
  }
  return group;
}

function readingFields(readings, draft, save) {
  const group = node("div", "", "plan-field");
  group.append(node("h4", "Appointed readings"));
  const list = node("dl", "", "readings");
  for (const [key, choices] of Object.entries(readings)) {
    const label = readingLabels[key];
    const row = node("div");
    const citation = node("dd", draft.readings[key]);
    row.append(node("dt", label), citation);
    if (choices.length > 1) {
      const options = choices.map((choice) => [choice, `The calendar lists this as an option for the ${label.toLowerCase()} at this Mass.`]);
      citation.append(suggestMore(label, options, (value) => {
        draft.readings[key] = value;
        citation.firstChild.textContent = value;
        save();
      }));
    }
    list.append(row);
  }
  group.append(list);
  return group;
}

function makeContext({ profileId, calendar, day, event, sourceURL }) {
  if (new Date(`${day.date}T00:00:00Z`).getUTCDay() !== 0 || !event?.readings) return null;
  const citations = Object.entries(event.readings);
  if (citations.some(([key, value]) => !Object.hasOwn(readingLabels, key) || typeof value !== "string" || !value.trim())) return null;
  if (["first_reading", "responsorial_psalm", "second_reading", "gospel"].some((key) => !event.readings[key])) return null;
  const readings = Object.fromEntries(citations.map(([key, value]) => [key, value.split("|").map((choice) => choice.trim())]));
  // The late-2026 supplement predates the season field in the web calendar.
  const season = day.season ?? (event.key.startsWith("Advent") ? "ADVENT" : "CHRISTMAS");
  return {
    date: day.date,
    calendar: { id: profileId, label: calendar, source: sourceURL },
    celebration: { id: event.key, name: event.name, season },
    readings,
    suggestions: liturgySuggestions(season, event),
  };
}

function draftEntry(saved, options = [[""]]) {
  const [text, reason] = options[0];
  if (typeof saved?.text !== "string") return { text, reason };
  const match = options.find(([value]) => value === saved.text);
  return { text: saved.text, reason: match?.[1] };
}

function makeDraft(context, saved) {
  const { readings, suggestions } = context;
  return {
    service: draftEntry(saved?.service),
    ministers: draftEntry(saved?.ministers),
    readings: Object.fromEntries(Object.entries(readings).map(([key, choices]) => {
      const prior = saved?.readings?.[key];
      return [key, choices.includes(prior) ? prior : choices[0]];
    })),
    reflection: draftEntry(saved?.reflection, suggestions.reflection),
    music: Object.fromEntries(Object.keys(musicLabels).map((key) => [key, draftEntry(saved?.music?.[key], suggestions.music[key])])),
    intentions: Object.fromEntries(Object.keys(intentionLabels).map((key) => [key, draftEntry(saved?.intentions?.[key], suggestions.intentions[key])])),
  };
}

function exportData(context, draft) {
  const { date, calendar, celebration } = context;
  return { schema_version: 1, date, calendar, celebration, ...draft };
}

function downloadJSON(plan) {
  const data = new Blob([JSON.stringify(plan, null, 2) + "\n"], { type: "application/json" });
  const url = URL.createObjectURL(data);
  const link = node("a");
  link.href = url;
  link.download = `tageswort-liturgy-${plan.date}-${plan.calendar.id}.json`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

function planForSharing(plan) {
  const date = dateFormat.format(new Date(`${plan.date}T00:00:00Z`));
  const music = (key) => plan.music[key].text.trim() && `${musicLabels[key]} — ${plan.music[key].text.trim()}`;
  const lectionary = Object.entries(plan.readings).map(([key, reference]) => `${readingLabels[key]} — ${reference}`);
  const intents = Object.values(plan.intentions).map(({ text }) => text.trim()).filter(Boolean);
  const sections = [
    ["Introductory Rites", [music("entrance"), "Greeting, Penitential Act, Gloria as appointed, and Collect"]],
    ["Liturgy of the Word", [...lectionary, "Homily and Profession of Faith", plan.reflection.text.trim() && `Reflection passage or notes — ${plan.reflection.text.trim()}`]],
    ["Prayer of the Faithful", intents],
    ["Liturgy of the Eucharist", [music("gifts"), "Eucharistic Prayer and Communion Rite", music("communion"), "Prayer after Communion"]],
    ["Concluding Rites", ["Blessing and dismissal", music("closing")]],
  ];
  if (plan.ministers.text.trim()) sections.push(["Ministers and notes", [plan.ministers.text.trim()]]);
  return {
    title: plan.celebration.name,
    meta: [date, plan.calendar.label, plan.service.text.trim()].filter(Boolean).join(" · "),
    sections: sections.map(([title, lines]) => [title, lines.filter(Boolean)]),
  };
}

function printPlan(plan) {
  const { title, meta, sections } = planForSharing(plan);
  const sheet = node("article", "", "mass-plan-print");
  sheet.append(node("h1", title), node("p", meta));
  for (const [heading, lines] of sections) {
    const section = node("section");
    section.append(node("h2", heading), ...lines.map((line) => node("p", line)));
    sheet.append(section);
  }
  document.body.append(sheet);
  document.body.classList.add("printing-mass-plan");
  window.addEventListener("afterprint", () => {
    sheet.remove();
    document.body.classList.remove("printing-mass-plan");
  }, { once: true });
  window.print();
}

function shareControls(getPlan) {
  const card = node("section", "", "card plan-fields");
  card.append(node("h3", "Share Sunday plan"));
  const actions = node("div", "", "actions");
  actions.append(
    button("Print / Save as PDF", () => printPlan(getPlan())),
    button("Download JSON", () => downloadJSON(getPlan())),
  );
  const email = node("details", "", "plan-suggestions");
  email.append(node("summary", "Email draft"));
  const form = node("form", "", "plan-fields");
  const address = node("input");
  address.type = "email";
  address.required = true;
  const recipientLabel = node("label", "Mailing list address");
  recipientLabel.append(address);
  const message = node("textarea");
  message.readOnly = true;
  message.rows = 6;
  const messageLabel = node("label", "Email body");
  messageLabel.append(message);
  const compose = node("button", "Open in email app", "secondary");
  compose.type = "submit";
  const prepareMessage = () => {
    const { title, meta, sections } = planForSharing(getPlan());
    message.value = [title, meta, "", ...sections.flatMap(([heading, lines]) => [heading, ...lines, ""])].join("\n");
  };
  email.addEventListener("toggle", prepareMessage);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    prepareMessage();
    const plan = getPlan();
    const to = encodeURIComponent(address.value).replace("%40", "@");
    const subject = encodeURIComponent(`${plan.celebration.name} · ${plan.date} · Sunday plan`);
    const body = encodeURIComponent(message.value.replace(/\n/g, "\r\n"));
    window.location.href = `mailto:${to}?subject=${subject}&body=${body}`;
  });
  form.append(recipientLabel, messageLabel, node("p", "You can also copy the email body into your mailing list tool.", "quiet"), compose);
  email.append(form);
  card.append(actions, email);
  return { card, prepareMessage };
}

function renderDraft(target, context, draft, saveDraft) {
  const { readings, suggestions } = context;
  const sharing = shareControls(() => exportData(context, draft));
  const save = () => {
    saveDraft();
    sharing.prepareMessage();
  };
  const heading = node("h2", "Sunday Mass draft");
  heading.tabIndex = -1;
  const field = (kind, key, labels, multiline) =>
    editField(labels[key], draft[kind][key], save, { options: suggestions[kind][key], multiline });
  const music = (key) => field("music", key, musicLabels, false);
  const section = (title, ...children) => {
    const card = node("section", "", "card plan-fields");
    card.append(node("h3", title), ...children);
    return card;
  };
  const liturgySections = [
    section("Service details", editField("Parish and Mass time", draft.service, save), editField("Ministers and notes", draft.ministers, save, { multiline: true })),
    section("Introductory Rites", music("entrance"), node("p", "Greeting, Penitential Act, Gloria as appointed, and Collect", "quiet")),
    section("Liturgy of the Word", readingFields(readings, draft, save), node("p", "Homily and Profession of Faith", "quiet"),
      editField("Reflection passage or notes", draft.reflection, save, { options: suggestions.reflection, multiline: true })),
    section("Prayer of the Faithful", ...Object.keys(intentionLabels).map((key) => field("intentions", key, intentionLabels, true))),
    section("Liturgy of the Eucharist", music("gifts"), node("p", "Eucharistic Prayer and Communion Rite", "quiet"), music("communion"), node("p", "Prayer after Communion", "quiet")),
    section("Concluding Rites", node("p", "Blessing and dismissal", "quiet"), music("closing")),
  ];
  target.replaceChildren(heading, ...liturgySections, sharing.card);
  return heading;
}

export function initLiturgyPlan(section) {
  const generate = section.querySelector("[data-generate-liturgy]");
  if (!generate) return null;
  const status = section.querySelector("[data-liturgy-plan-status]");
  const target = section.querySelector("[data-liturgy-draft]");
  const visitDrafts = new Map();
  let context;
  let key;

  function showDraft(focus) {
    const draftKey = key;
    const draft = visitDrafts.get(draftKey) ?? makeDraft(context, readLocal(draftKey, null));
    visitDrafts.set(draftKey, draft);
    writeLocal(draftKey, draft);
    const heading = renderDraft(target, context, draft, () => writeLocal(draftKey, draft));
    generate.textContent = "Open liturgy draft";
    if (focus) heading.focus();
  }

  generate.addEventListener("click", () => {
    const heading = target.querySelector("h2");
    if (heading) heading.focus();
    else if (context) showDraft(true);
  });
  return (selection) => {
    context = selection && makeContext(selection);
    target.replaceChildren();
    generate.disabled = !context;
    generate.textContent = "Generate full liturgy";
    status.textContent = selection && !context ? "Drafts are available for regular Sunday Masses with bundled readings." : "";
    if (!context) return;
    key = `tageswort.liturgy-plan.v1.${context.calendar.id}.${context.date}`;
    if (visitDrafts.has(key) || readLocal(key, null)) showDraft(false);
  };
}
