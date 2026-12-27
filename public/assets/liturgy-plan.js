import { additionLimits, additionPlaces, newAddition, validAdditions, writtenAdditions } from "./additions.js?v=61";
import { formatCitation, readingLabel } from "./citations.js?v=61";
import { colon, formatDate, formatTime, formatWeekday, language, languages, locale, t } from "./i18n.js?v=61";
import { icon } from "./icons.js?v=61";
import { feedbackLink } from "./feedback.js?v=61";
import { furtherLimits, newIntention, validFurther, validOmitted } from "./further-intentions.js?v=61";
import { newsIntentions, validSource } from "./intentions.js?v=61";
import { intentionParts, liturgySuggestions, musicParts, themeNames } from "./liturgy-suggestions.js?v=61";
import { latinTexts, massOrder, ruleNumbers, vestments, withoutAmen } from "./mass-order.js?v=61";
import { anotherMass, copyForMass, isMassOf, massesOf, planSetting, removedMass } from "./masses.js?v=61";
import { prayerLimits, savedPrayers, savePrayer } from "./my-prayers.js?v=61";
import { songIndex, songProblems } from "./plan-check.js?v=61";
import { planOutline } from "./plan-outline.js?v=61";
import { prayerNote, prayerText } from "./prayer-text.js?v=61";
import { chooseIntentionDrafts, settings } from "./preferences.js?v=61";
import { profileLabel, profiles } from "./profiles.js?v=61";
import { readingText } from "./reading-text.js?v=61";
import { bookAliases, loadBibleIndex, referenceProblems } from "./references.js?v=61";
import { songLabel, songLanguages } from "./repertoire.js?v=61";
import { loadRepertoire, readingThemes } from "./songs.js?v=61";
import { lastEdit, modifiedKey, onStorageChange, planPrefix, prayerPrefix, readLocal, unsavedKeys, writeLocal } from "./storage.js?v=61";
import { schedule, startDiffers, startFrom, timesIn, validTimeline } from "./timeline.js?v=61";

const requiredReadings = ["first_reading", "responsorial_psalm", "second_reading", "gospel"];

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

function articleLink(url, text) {
  const link = node("a", text);
  link.href = url;
  link.rel = "noopener";
  link.target = "_blank";
  return link;
}

/** Under a prayer taken from the news: where it comes from, for whoever checks the plan later. It isn't printed. */
function sourceLine(entry) {
  const line = node("p", "", "quiet plan-source");
  const update = () => {
    const { source } = entry;
    line.hidden = !source;
    if (!source) return;
    line.replaceChildren(`${t("plan.newsSource", { outlet: source.outlet })}, `, articleLink(source.url, source.title),
      ...(entry.text.trim() === source.draft ? [] : [` · ${t("plan.newsEdited")}`]));
  };
  update();
  return { line, update };
}

function suggestMore(label, options, apply, report) {
  const details = node("details", "", "plan-suggestions");
  const summary = node("summary", t("plan.suggest"));
  summary.setAttribute("aria-label", `${t("plan.suggest")} · ${label}`);
  const list = node("ul");
  for (const [value, why, source] of options) {
    const item = node("li");
    item.append(node("strong", value));
    const reason = node("p", why, "quiet");
    if (source) reason.append(" ", articleLink(source.url, t("plan.newsLink")));
    if (source && report) reason.append(" · ", report(value, source.url));
    item.append(reason);
    const choose = button(t("plan.use"), () => apply(value, why, source));
    choose.setAttribute("aria-label", t("plan.useNamed", { name: value }));
    item.append(choose);
    list.append(item);
  }
  details.append(summary, list);
  return details;
}

/**
 * Under an intention: the prayers the reader saved, and a button that saves this one for other plans.
 * Drafts by AI aren't saved as the reader's own until they are changed.
 */
function ownPrayers(label, entry, isDraft, apply) {
  const status = node("p", "", "quiet");
  status.setAttribute("role", "status");
  const details = node("details", "", "plan-suggestions");
  details.dataset.ownPrayers = "";
  const summary = node("summary");
  const list = node("ul");
  const manage = node("a", t("prayers.manage"));
  manage.href = "#settings/prayers";
  details.append(summary, list, manage);
  const keep = button(t("prayers.save"), () => {
    const result = savePrayer(entry.text, { language });
    update();
    status.textContent = result === "saved" ? t("prayers.saved")
      : ["tooLong", "full"].includes(result) ? t(`prayers.${result}`, { count: result === "full" ? prayerLimits.items : prayerLimits.text }) : "";
    // The button is gone once the prayer is saved, so the focus goes to where the prayer is now.
    if (keep.hidden) summary.focus();
  }, "secondary small");
  keep.dataset.savePrayer = "";
  keep.setAttribute("aria-label", `${t("prayers.save")} · ${label}`);
  function showList() {
    list.replaceChildren(...(details.open ? savedPrayers(language) : []).map((prayer) => {
      const item = node("li");
      const text = node("strong", prayer.text, "own-prayer");
      if (prayer.language) text.lang = prayer.language;
      const choose = button(t("plan.use"), () => apply(prayer.text));
      choose.setAttribute("aria-label", t("plan.useNamed", { name: prayer.text }));
      item.append(text, choose);
      return item;
    }));
  }
  details.addEventListener("toggle", showList);
  function update() {
    const text = entry.text.trim();
    const prayers = savedPrayers(language);
    status.textContent = "";
    keep.hidden = !text || isDraft(entry) || prayers.some((prayer) => prayer.text === text);
    details.hidden = !prayers.length;
    summary.textContent = t("prayers.choose", { count: prayers.length });
    summary.setAttribute("aria-label", `${summary.textContent} · ${label}`);
    if (details.open) showList();
  }
  update();
  return { parts: [keep, status, details], update };
}

/** `isDraft` is for the intentions, which can be saved to the reader's own prayers. */
function editField(label, entry, save, { options, multiline = false, name, report, limit, placeholder, isDraft } = {}) {
  const group = node("div", "", "plan-field");
  const caption = node("label", label);
  const input = node(multiline ? "textarea" : "input");
  // The browser's spell check follows the language of the plan, in the free-text boxes only:
  // one-line fields hold song titles and place names.
  input.lang = language;
  input.spellcheck = multiline;
  if (name) input.dataset.planField = name;
  if (multiline) input.rows = 2;
  if (limit) input.maxLength = limit;
  if (placeholder) input.placeholder = placeholder;
  input.value = entry.text;
  input.addEventListener("input", () => {
    entry.text = input.value;
    delete entry.reason;
    // An emptied field starts over; a changed prayer still comes from its report.
    if (!input.value.trim()) delete entry.source;
    origin.update();
    own?.update();
    save();
  });
  const origin = sourceLine(entry);
  const apply = (value, reason, source) => {
    input.value = value;
    entry.text = value;
    entry.reason = reason;
    if (source) entry.source = { ...source, draft: value };
    else delete entry.source;
    origin.update();
    own?.update();
    save();
    input.focus();
  };
  const own = isDraft && ownPrayers(label, entry, isDraft, apply);
  caption.append(input);
  group.append(caption, origin.line);
  if (own) group.append(...own.parts);
  if (options?.length) group.append(suggestMore(label, options, apply, report));
  group.showPrayers = () => own?.update();
  // Takes over what another tab or device wrote. The cursor and the selection stay where they are.
  group.takeOver = (next) => {
    for (const key of Object.keys(entry)) delete entry[key];
    Object.assign(entry, next);
    if (input.value !== entry.text) {
      const isActive = document.activeElement === input;
      const { selectionStart, selectionEnd } = input;
      input.value = entry.text;
      if (isActive) input.setSelectionRange(selectionStart, selectionEnd);
    }
    origin.update();
    own?.update();
  };
  return group;
}

/** The Vatican has the General Instruction in these languages; the others get the English one. */
const instructionLanguages = { en: "en", es: "sp", fr: "fr", it: "it" };

function orderIntro() {
  const { intro, source } = locale.order;
  const code = instructionLanguages[language] ?? "en";
  const link = articleLink(`https://www.vatican.va/roman_curia/congregations/ccdds/documents/rc_con_ccdds_doc_20030317_ordinamento-messale_${code}.html`, source);
  link.hreflang = code === "sp" ? "es" : code;
  const line = node("p", `${intro} `, "quiet");
  line.dataset.orderIntro = "";
  line.append(link, code === language || code === "sp" ? "." : ` ${locale.order.inEnglish}.`);
  return line;
}

const partLabel = ({ name, state }) => locale.order.parts[name] + (state ? ` — ${locale.order[state]}` : "");

/** What the people pray in this part: in their language where we may show it, and in Latin. */
function peoplesWords(name) {
  const { latin, traditional, apostlesCreed, niceneCreed } = locale.order;
  const own = name === "creed" ? locale.prayers.creed : name === "father" ? locale.prayers.father : null;
  const words = (text, lang, note, source) => {
    const quote = node("blockquote", "", "mass-words");
    const prayer = prayerText(text, source);
    prayer.lang = lang;
    quote.append(prayer, prayerNote(note));
    return quote;
  };
  const inLatin = words(latinTexts[name], "la", latin);
  if (!own) return [inLatin];
  const latinName = languageName(new Intl.DisplayNames([language], { type: "language", fallback: "code" }), "la");
  const [title, text, { source, note = traditional } = {}] = own;
  // The two creeds are different texts, not translations of each other.
  const [ownTitle, latinTitle] = name === "creed" ? [apostlesCreed, niceneCreed] : [title, title];
  return [node("h4", ownTitle), words(name === "father" ? withoutAmen(text) : text, language, note, source), node("h4", `${latinTitle} — ${latinName}`), inLatin];
}

function ruleLine(rule, text = locale.order.rules[rule]) {
  const line = node("p", text);
  if (ruleNumbers[rule]) line.append(" ", node("span", locale.order.number.replace("{n}", ruleNumbers[rule]), "quiet"));
  return line;
}

/** Parts of the Mass, each to open for who leads it, what fits the day, and the words of the people. */
function massParts(parts) {
  const list = node("div", "", "mass-parts");
  list.append(...parts.map((part) => {
    const details = node("details");
    details.dataset.massPart = part.name;
    if (part.within) details.dataset.within = part.within;
    details.append(node("summary", partLabel(part)), ...part.rules.map((rule) => ruleLine(rule)));
    if (latinTexts[part.name] && part.state !== "notToday") details.append(...peoplesWords(part.name));
    return details;
  }));
  return list;
}

const orderOf = ({ date, calendar, celebration }, readingSet) => massOrder({ key: celebration.id, season: celebration.season, date, calendar: calendar.id, readingSet });

/** The parts in groups, cut before each of these names. A name that isn't there leaves an empty group. */
function partsBefore(parts, ...names) {
  const cuts = [0, ...names.map((name) => parts.findIndex((part) => part.name === name)), parts.length];
  return cuts.slice(1).map((end, index) => parts.slice(cuts[index], end));
}

function vestmentsLine({ calendar, celebration }) {
  const color = vestments(celebration.id, calendar.id);
  return color && locale.order.vestments.replace("{color}", locale.order.colors[color]);
}

function languageName(names, code) {
  const name = names.of(code) ?? code;
  return name.charAt(0).toLocaleUpperCase(language) + name.slice(1);
}

/** For a Mass in one language, such as Latin or Sundanese, when the song list has several. */
function songLanguageField(context, draft, change) {
  const names = new Intl.DisplayNames([language], { type: "language", fallback: "code" });
  const group = node("div", "", "plan-field");
  const caption = node("label", t("plan.songLanguage"));
  const select = node("select");
  select.dataset.songLanguage = "";
  const [listLanguage] = context.songLanguages;
  select.append(...context.songLanguages.map((code) => new Option(languageName(names, code), code)));
  select.value = draft.songLanguage || listLanguage;
  // The list's own language is the default and is saved as such.
  select.addEventListener("change", () => change(select.value === listLanguage ? "" : select.value));
  caption.append(select);
  group.append(caption, node("p", t("plan.songLanguageHint"), "quiet"));
  return group;
}

/** On a day whose Masses have different readings, the team says which one it plans. */
function readingSetField(context, draft, change) {
  const group = node("div", "", "plan-field");
  const caption = node("label", t("plan.whichMass"));
  const select = node("select");
  select.dataset.readingSet = "";
  select.append(...context.readingSets.map((set) => new Option(readingLabel(set), set)));
  select.value = draft.readingSet;
  select.addEventListener("change", () => change(select.value));
  caption.append(select);
  const hint = [t("plan.whichMassHint"), context.readingSets.includes("vigil") && t("plan.vigilHint")].filter(Boolean).join(" ");
  group.append(caption, node("p", hint, "quiet"));
  return group;
}

// The vigil Mass is celebrated the evening before, and Midnight Mass mostly begins then.
const eveningBefore = new Set(["vigil", "night"]);

/** The day people come to this Mass: the feast itself, or the evening before as for a vigil or a Saturday evening Mass. */
export function massDate(date, { readingSet, massDay } = {}) {
  const day = new Date(`${date}T00:00:00Z`);
  if ((massDay ?? (eveningBefore.has(readingSet) ? "before" : "same")) === "before") day.setUTCDate(day.getUTCDate() - 1);
  return day.toISOString().slice(0, 10);
}

/**
 * The days on which a Mass can be celebrated. A solemnity with a vigil Mass has no other on the evening before
 * (Universal Norms on the Liturgical Year, no. 11), and before Easter Sunday there is only the Easter Vigil.
 */
export function massDays({ celebration, readingSets: sets }, readingSet) {
  if (readingSet === "vigil") return ["before"];
  if (readingSet !== "night" && (celebration.id === "Easter" || sets.includes("vigil"))) return ["same"];
  return ["before", "same"];
}

const chosenDay = (context, draft) => massDate(context.date, draft) === context.date ? "same" : "before";
const hasWrongDay = (context, draft) => !massDays(context, draft.readingSet).includes(chosenDay(context, draft));

/** The date as it stands on a plan. The evening before comes with its weekday, so nobody comes a day late. */
function printedDate(date, plan) {
  const day = massDate(date, plan);
  return day === date ? formatDate(day) : formatWeekday(day);
}
const wrongDay = (context, draft) => t("plan.checkMassDay", { day: formatWeekday(massDate(context.date, draft)) });

function massDayField(context, draft, change) {
  const group = node("div", "", "plan-field");
  const caption = node("label", t("plan.massDay"));
  const select = node("select");
  select.dataset.massDay = "";
  const chosen = chosenDay(context, draft);
  const days = massDays(context, draft.readingSet);
  // A plan saved earlier can have a day that doesn't fit. It stays until the team changes it.
  select.append(...["before", "same"].filter((massDay) => days.includes(massDay) || massDay === chosen)
    .map((massDay) => new Option(formatWeekday(massDate(context.date, { massDay })), massDay)));
  select.value = chosen;
  select.addEventListener("change", () => change(select.value));
  caption.append(select);
  group.append(caption);
  if (hasWrongDay(context, draft)) {
    const warning = node("div", "", "plan-check");
    warning.dataset.wrongDay = "";
    warning.append(node("p", wrongDay(context, draft)));
    group.append(warning);
  }
  if (context.celebration.id === "Easter") group.append(node("p", t("plan.easterHint"), "quiet"));
  return group;
}

/** Songs taken from the list follow the new choice; titles typed by hand stay. */
function refillMusic(music, options, listSongs) {
  const fromList = (entry) => !entry.text.trim() || listSongs.has(entry.text);
  const used = new Set(musicParts.map((key) => music[key]).filter((entry) => !fromList(entry)).map((entry) => entry.text));
  for (const key of musicParts) {
    const entry = music[key];
    if (!fromList(entry)) continue;
    const [text, reason] = options[key].find(([title]) => !used.has(title)) ?? [""];
    entry.text = text;
    entry.reason = reason;
    used.add(text);
  }
}

/** `sung` holds the fields for what people sing at a reading, such as the response of the psalm. A `sequence` follows the second reading. */
function readingFields(readings, draft, save, sung = {}, sequence) {
  const group = node("div", "", "plan-field");
  const list = node("dl", "", "readings");
  for (const [key, choices] of Object.entries(readings)) {
    const label = readingLabel(key);
    // Some days have an acclamation that isn't from the Bible, so the calendar has no reference for it.
    if (key === "gospel" && !readings.gospel_acclamation) {
      const acclamation = node("div");
      const content = node("dd");
      content.append(sung.gospel_acclamation);
      acclamation.append(node("dt", readingLabel("gospel_acclamation")), content);
      list.append(acclamation);
    }
    const row = node("div");
    const citation = node("dd", formatCitation(draft.readings[key]));
    row.append(node("dt", label), citation);
    const text = node("div");
    const showText = () => text.replaceChildren(...[readingText(draft.readings[key], `${label}, ${formatCitation(draft.readings[key])}`)].filter(Boolean));
    showText();
    if (choices.length > 1) {
      const options = new Map(choices.map((choice) => [formatCitation(choice), choice]));
      citation.append(suggestMore(label, [...options.keys()].map((choice) => [choice, t("plan.option")]), (choice) => {
        draft.readings[key] = options.get(choice);
        citation.firstChild.textContent = choice;
        showText();
        save();
      }));
    }
    citation.append(text, ...(sung[key] ? [sung[key]] : []));
    list.append(row);
    if (key === "second_reading" && sequence) {
      const place = node("div");
      place.dataset.massPart = sequence.name;
      const rules = node("dd");
      rules.append(...sequence.rules.map((rule) => ruleLine(rule)));
      place.append(node("dt", partLabel(sequence)), rules);
      list.append(place);
    }
  }
  group.append(list);
  return group;
}

/** Whether these are the readings of one Mass, with all that a Sunday needs. */
function isComplete(readings) {
  return Boolean(readings) && typeof readings === "object" && requiredReadings.every((key) => readings[key])
    && Object.values(readings).every((value) => typeof value === "string" && value.trim());
}

/**
 * The readings a plan can use, by Mass. A solemnity such as Pentecost has some for the vigil
 * Mass and others for the Mass during the day; other Sundays have one set, under "".
 */
export function readingSets(readings) {
  if (isComplete(readings)) return { "": readings };
  return Object.fromEntries(Object.entries(readings ?? {}).filter(([, assigned]) => isComplete(assigned)));
}

const isSunday = (date) => new Date(`${date}T00:00:00Z`).getUTCDay() === 0;
// Their liturgy has an order of its own; All Souls has neither Gloria nor Creed.
const ownOrder = new Set(["AshWednesday", "HolyThurs", "GoodFri", "EasterVigil", "AllSouls"]);
const solemnity = 6;

/** Why a day can't be planned as a usual Mass, as the key of a text, or nothing for Sundays and solemnities with all their readings. */
export function planObstacle(day, event) {
  const isComplete = Object.keys(readingSets(event?.readings)).length > 0;
  if (isSunday(day.date)) return isComplete ? undefined : "liturgy.unavailable";
  if (ownOrder.has(event?.key)) return "liturgy.ownOrder";
  return event?.rank >= solemnity && isComplete ? undefined : "liturgy.onlySundays";
}

function makeContext({ profileId, calendar, day, event, sourceURL, provenance }, repertoire, themes = [], news) {
  if (planObstacle(day, event)) return null;
  const sets = readingSets(event.readings);
  const names = Object.keys(sets);
  const usualSet = names.includes("day") ? "day" : names[0];
  const { season } = day;
  const context = {
    date: day.date,
    calendar: { id: profileId, label: calendar, source: sourceURL, ...provenance },
    celebration: { id: event.key, name: event.title, season },
    themes,
    news: Boolean(news?.world.length || news?.needs.length),
    // Only a day with several Masses asks which one is planned.
    readingSets: names.length > 1 ? names : [],
    usualSet,
    /** The same day with the readings and suggestions of one of its Masses. */
    forSet(set) {
      const assigned = sets[names.includes(set) ? set : usualSet];
      const suggest = (songLanguage) => liturgySuggestions(season, { ...event, readings: assigned }, { repertoire, themes, news, songLanguage, date: day.date });
      const suggestions = suggest();
      return {
        ...context,
        readings: Object.fromEntries(Object.entries(assigned).map(([key, value]) => [key, value.split("|").map((choice) => choice.trim())])),
        suggestions,
        musicFor: (songLanguage) => (songLanguage ? suggest(songLanguage).music : suggestions.music),
      };
    },
    songLanguages: songLanguages(repertoire),
    listSongs: new Set(repertoire?.songs.map((song) => songLabel(song, repertoire)) ?? []),
    songs: songIndex(repertoire),
  };
  return context;
}

function draftEntry(saved, options = []) {
  const [text, reason] = options[0] ?? [""];
  if (typeof saved?.text !== "string") return { text, reason };
  const match = options.find(([value]) => value === saved.text);
  return { text: saved.text, reason: match?.[1], ...(validSource(saved.source) ? { source: saved.source } : {}) };
}

/** A song can suit several parts of Mass, so a new draft avoids repeating one. */
function draftMusic(suggested, saved = {}) {
  const used = new Set();
  return Object.fromEntries(musicParts.map((key) => {
    const options = suggested[key];
    // "Suggest more" still offers every song, including one used elsewhere.
    const entry = draftEntry(saved[key], options.filter(([title]) => !used.has(title)));
    used.add(entry.text);
    return [key, entry];
  }));
}

/** A plan to work on: what was saved, or a new one with the first suggestions. */
export function makeDraft(context, saved) {
  const readingSet = context.readingSets.includes(saved?.readingSet) ? saved.readingSet : context.usualSet;
  const { readings, suggestions, musicFor } = context.forSet(readingSet);
  const songLanguage = context.songLanguages.includes(saved?.songLanguage) ? saved.songLanguage : "";
  const additions = validAdditions(saved?.additions);
  return {
    songLanguage,
    ...(context.readingSets.length ? { readingSet } : {}),
    // Only a day the team chose itself; otherwise it follows from the Mass.
    ...(["before", "same"].includes(saved?.massDay) ? { massDay: saved.massDay } : {}),
    // The notes the team chose to share anyway, so they aren't shown again.
    ...(typeof saved?.acknowledged === "string" ? { acknowledged: saved.acknowledged } : {}),
    service: draftEntry(saved?.service),
    ministers: draftEntry(saved?.ministers),
    readings: Object.fromEntries(Object.entries(readings).map(([key, choices]) => {
      const prior = saved?.readings?.[key];
      return [key, choices.includes(prior) ? prior : choices[0]];
    })),
    // Starts empty: after the homily on a printed plan, a passage nobody chose could look like a replacement for it.
    reflection: draftEntry(saved?.reflection ?? { text: "" }, suggestions.reflection),
    music: draftMusic(musicFor(songLanguage), saved?.music),
    // Drafts written with AI only come in when the reader asks for them; otherwise the fields start empty.
    intentions: Object.fromEntries(intentionParts.map((key) =>
      [key, draftEntry(saved?.intentions?.[key] ?? (settings().intentionDrafts ? undefined : { text: "" }), suggestions.intentions[key])])),
    sung: {
      psalm: draftEntry(saved?.sung?.psalm),
      acclamation: draftEntry(saved?.sung?.acclamation, [[locale.plan.acclamation[context.celebration.season === "LENT" ? "lent" : "usual"]]]),
    },
    response: draftEntry(saved?.response, [[locale.plan.response]]),
    omittedIntentions: validOmitted(saved?.omittedIntentions, intentionParts),
    furtherIntentions: validFurther(saved?.furtherIntentions),
    additions,
    timeline: startFrom(validTimeline(saved?.timeline, additions), saved?.service?.text),
  };
}

function exportData(context, draft) {
  const { date, calendar, celebration, themes } = context;
  const { acknowledged, additions, timeline, omittedIntentions, furtherIntentions, massDay, ...plan } = draft;
  const intentions = Object.fromEntries(Object.entries(plan.intentions).filter(([part]) => !omittedIntentions.includes(part)));
  const { rows, ends } = schedule(timeline, additions);
  const times = timeline.on ? Object.fromEntries(rows.map(({ key, begins, minutes }) => [key, { begins, minutes }])) : {};
  const parts = Object.fromEntries(rows.filter(({ addition }) => !addition).map(({ key }) => [key, times[key]]));
  return { schema_version: 1, date, mass_date: massDate(date, draft), language, calendar, celebration, themes, ...plan, intentions,
    furtherIntentions: furtherIntentions.filter(({ text }) => text.trim()).map(({ id, reason, ...intention }) => intention), additions: writtenAdditions(additions, times),
    ...(timeline.on ? { timeline: { start: timeline.start, ends, parts } } : {}) };
}

/**
 * Notes for the team before a plan leaves the browser, each with the field it concerns. `about` tells two notes
 * apart that read the same, so agreeing to one doesn't hide the other.
 */
async function reviewDraft(context, draft) {
  const notes = [];
  if (hasWrongDay(context, draft)) notes.push({ field: "massDay", text: wrongDay(context, draft) });
  if (startDiffers(draft.timeline, draft.service.text)) {
    notes.push({ field: "start", text: t("plan.checkStart", { time: formatTime(draft.timeline.start) }),
      about: ["start", draft.timeline.start, ...timesIn(draft.service.text)].join(" ") });
  }
  for (const problem of songProblems(draft.music, context.songs)) {
    if (problem.kind === "outside" && !context.songs.name) continue;
    const text = problem.kind === "outside" ? t("plan.checkOutside", { title: problem.title, list: context.songs.name })
      : problem.kind === "number" ? t("plan.checkNumber", { number: problem.number, title: problem.listed })
        : t("plan.checkTwice", { title: problem.title });
    notes.push({ field: `music.${problem.part}`, text, song: problem.kind === "outside" });
  }
  const reflection = draft.reflection.text.trim();
  const index = reflection && await loadBibleIndex();
  if (index) {
    const bookName = (book) => locale.books?.[book] ?? book;
    for (const problem of referenceProblems(reflection, index, bookAliases(index, locale.books, locale.otherBooks))) {
      const values = { reference: problem.reference, book: bookName(problem.book ?? problem.suggestion), chapter: problem.chapter, count: problem.count };
      notes.push({ field: "reflection", text: t({ verse: "plan.checkVerse", chapter: "plan.checkChapter", book: "plan.checkBook" }[problem.kind], values) });
    }
  }
  return notes;
}

function downloadJSON(plan, massNumber) {
  const data = new Blob([JSON.stringify(plan, null, 2) + "\n"], { type: "application/json" });
  const url = URL.createObjectURL(data);
  const link = node("a");
  link.href = url;
  link.download = `tageswort-liturgy-${[plan.date, plan.calendar.id, plan.language, ...(massNumber > 1 ? [`mass-${massNumber}`] : [])].join("-")}.json`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

function planForSharing(plan) {
  const date = plan.mass_date === plan.date ? formatDate(plan.date) : formatWeekday(plan.mass_date);
  const music = (key) => plan.music[key].text.trim() && `${t(`plan.${key}`)} — ${plan.music[key].text.trim()}`;
  const psalm = plan.sung.psalm.text.trim();
  const acclamation = plan.sung.acclamation.text.trim();
  const order = orderOf(plan, plan.readingSet);
  const sequence = order.word.find(({ name }) => name === "sequence");
  const names = (parts) => parts.filter((part) => !part.advice && part !== sequence).map(partLabel).join(" · ");
  const [entrance, opening] = partsBefore(order.introductory, "penitential");
  const [preparation, [prayer, ...inPrayer], communionRite, afterCommunion] = partsBefore(order.eucharist, "eucharisticPrayer", "father", "communion");
  const kneels = order.word.some(({ rules }) => rules.includes("genuflect"));
  const { palm_gospel: palmGospel, ...massReadings } = plan.readings;
  const lectionary = Object.entries(massReadings).flatMap(([key, reference]) => {
    const line = (name, ...words) => `${readingLabel(name)} — ${words.filter(Boolean).join(" · ")}`;
    const citation = formatCitation(reference);
    // The sequence stands before the Alleluia, which follows the second reading.
    if (key === "second_reading" && sequence) return [line(key, citation), partLabel(sequence)];
    if (key === "responsorial_psalm") return line(key, citation, psalm);
    if (key === "gospel_acclamation") return line(key, acclamation, citation);
    return key === "gospel" && acclamation && !plan.readings.gospel_acclamation ? [line("gospel_acclamation", acclamation), line(key, citation)] : line(key, citation);
  });
  const intents = [...Object.values(plan.intentions), ...plan.furtherIntentions].map(({ text }) => text.trim()).filter(Boolean);
  const at = (begins, text) => begins ? `${formatTime(begins)} · ${text}` : text;
  const added = (place) => plan.additions.filter((item) => item.place === place).map(({ title, text, begins }) => at(begins, [title, text].filter(Boolean).join(" — ")));
  const part = (place) => at(plan.timeline?.parts[place]?.begins, t(`plan.${place}`));
  const sections = [
    [t("plan.before"), added("before")],
    [part("introductory"), [music("entrance"), ...(palmGospel
      ? [names(entrance), `${readingLabel("palm_gospel")} — ${formatCitation(palmGospel)} · ${locale.order.withProcession}`, names(opening)] : [names(order.introductory)]), ...added("introductory")]],
    [part("word"), [plan.themes?.length && `${t("plan.themes")} — ${themeNames(plan.themes).join(", ")}`, ...lectionary, names(order.word), kneels && locale.order.rules.genuflect, plan.reflection.text.trim() && `${t("plan.reflection")} — ${plan.reflection.text.trim()}`, ...added("word")]],
    [part("faithful"), [plan.response.text.trim() && `${t("plan.response")} — ${plan.response.text.trim()}`, ...intents, ...added("faithful")]],
    [part("eucharist"), [music("gifts"), names(preparation), `${partLabel(prayer)} — ${names(inPrayer)}`, names(communionRite), music("communion"), names(afterCommunion), ...added("eucharist")]],
    [part("concluding"), [names(order.concluding), music("closing"), ...added("concluding")]],
    [t("plan.after"), added("after")],
    [t("plan.timeline"), plan.timeline ? [t("plan.ends", { time: formatTime(plan.timeline.ends) })] : []],
  ].filter(([, lines]) => lines.length);
  if (plan.ministers.text.trim()) sections.push([t("plan.ministers"), [plan.ministers.text.trim()]]);
  return {
    title: plan.celebration.name,
    meta: [date, plan.readingSet && readingLabel(plan.readingSet), plan.calendar.label, vestmentsLine(plan), plan.service.text.trim()].filter(Boolean).join(" · "),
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

function shareControls(getPlan, { review, acknowledged, acknowledge, focusField, massNumber }) {
  const card = node("section", "", "card plan-fields");
  // Far from the heading, so it says again which Mass is about to be shared.
  const subject = node("p", "", "quiet plan-subject");
  card.append(node("h3", t("plan.share")), subject);
  const check = node("div", "", "plan-check");
  check.hidden = true;
  // Quiet unless something needs a look; notes the team has seen don't come back.
  async function guard(action) {
    const notes = await review();
    const signature = notes.map((note) => note.about ?? note.text).join("\n");
    if (!notes.length || signature === acknowledged()) {
      check.hidden = true;
      action();
      return;
    }
    const heading = node("h4", t("plan.checkTitle"));
    heading.tabIndex = -1;
    const list = node("ul");
    list.append(...notes.map((note) => node("li", note.text)));
    const buttons = node("div", "", "actions");
    buttons.append(
      button(t("plan.shareAnyway"), () => {
        acknowledge(signature);
        check.hidden = true;
        action();
      }, ""),
      button(t("plan.checkBack"), () => {
        check.hidden = true;
        focusField(notes[0].field);
      }),
    );
    check.replaceChildren(heading, list, ...(notes.some((note) => note.song) ? [node("p", t("plan.checkSongs"), "quiet")] : []), buttons);
    check.hidden = false;
    heading.focus();
  }
  // The plan as text, for every way of sharing it. It only shows when copying didn't work.
  const message = node("textarea");
  message.readOnly = true;
  message.rows = 6;
  const messageLabel = node("label", t("plan.asText"));
  messageLabel.append(message);
  messageLabel.hidden = true;
  const status = node("p", "", "quiet");
  status.setAttribute("aria-live", "polite");
  const prepareMessage = () => {
    const { title, meta, sections } = planForSharing(getPlan());
    subject.textContent = `${title} · ${meta}`;
    message.value = [title, meta, "", ...sections.flatMap(([heading, lines]) => [heading, ...lines, ""])].join("\n").trimEnd();
  };
  prepareMessage();
  const mailSubject = () => {
    const { celebration, mass_date: date } = getPlan();
    return [celebration.name, formatDate(date), t("plan.subject")].join(" · ");
  };
  async function copy() {
    try {
      await navigator.clipboard.writeText(message.value);
      messageLabel.hidden = true;
      status.textContent = t("plan.copiedText");
    } catch {
      messageLabel.hidden = false;
      message.focus();
      message.select();
      status.textContent = t("plan.copyTextFailed");
    }
  }
  async function shareNatively() {
    try {
      await navigator.share({ title: mailSubject(), text: message.value });
    } catch (error) {
      // Closing the share menu is no failure. If the browser refuses, the text can still be copied.
      if (error.name !== "AbortError") copy();
    }
  }
  const way = (name, label, action, className) => {
    const control = button("", () => guard(() => {
      status.textContent = "";
      prepareMessage();
      action();
    }), className);
    control.dataset.share = name;
    control.append(icon(name), label);
    return control;
  };
  const actions = node("div", "", "actions share-ways");
  actions.append(
    ...(navigator.share ? [way("share", t("plan.shareWith"), shareNatively, "")] : []),
    // Without a recipient, so people choose from their own contacts.
    way("email", t("plan.email"), () => {
      const link = node("a");
      link.href = `mailto:?subject=${encodeURIComponent(mailSubject())}&body=${encodeURIComponent(message.value.replace(/\n/g, "\r\n"))}`;
      card.append(link);
      link.click();
      link.remove();
    }),
    way("copy", t("plan.copyText"), copy),
    way("print", t("plan.print"), () => printPlan(getPlan())),
    way("download", t("plan.download"), () => downloadJSON(getPlan(), massNumber())),
  );
  card.append(actions, check, status, messageLabel, node("p", t("plan.shareHint"), "quiet"));
  return { card, prepareMessage };
}

const placeLabel = (place) => t(`plan.${place}`);

/** One item of free text with its place in the celebration. */
function additionField(item, number, edit, save, remove) {
  const group = node("div", "", "plan-addition");
  group.setAttribute("role", "group");
  group.setAttribute("aria-label", `${t("plan.additions")} ${number}`);
  const caption = node("label", t("plan.itemPlace"));
  const select = node("select");
  select.dataset.additionPlace = "";
  select.append(...additionPlaces.map((place) => new Option(placeLabel(place), place)));
  select.value = item.place;
  select.addEventListener("change", () => {
    item.place = select.value;
    save();
  });
  caption.append(select);
  const actions = node("div", "", "actions");
  const control = button(t("plan.removeItem"), () => {
    const title = item.title.text.trim() || item.notes.text.trim();
    if (!title || confirm(t("plan.removeItemConfirm", { title: title.slice(0, 60) }))) remove();
  });
  control.setAttribute("aria-label", `${t("plan.removeItem")} · ${t("plan.additions")} ${number}`);
  actions.append(control);
  group.append(caption, edit("title", t("plan.itemTitle"), { limit: additionLimits.title }),
    edit("notes", t("plan.itemText"), { limit: additionLimits.notes, multiline: true }), actions);
  return group;
}

/** Puts a "−" beside the label of a field. */
function removable(group, label, remove) {
  const control = button("−", remove, "secondary remove-button");
  control.setAttribute("aria-label", `${t("plan.removeItem")} · ${label}`);
  group.classList.add("removable");
  group.append(control);
  return group;
}

/** When each part begins, for a team that wants it. The minutes can be changed, the times follow. */
function timelineFields(draft, save, toggle) {
  const { timeline } = draft;
  const box = node("div", "", "plan-field");
  const caption = node("label", "", "check-label");
  const check = node("input");
  check.type = "checkbox";
  check.dataset.showTimeline = "";
  check.checked = timeline.on;
  check.addEventListener("change", () => toggle(check.checked));
  caption.append(check, t("plan.showTimeline"));
  box.append(caption);
  if (!timeline.on) return { box, refresh() {} };
  const startLabel = node("label", t("plan.start"));
  const start = node("input");
  start.type = "time";
  start.dataset.timelineStart = "";
  start.addEventListener("input", () => {
    if (!start.value) return;
    timeline.start = start.value;
    timeline.by = "hand";
    save();
  });
  startLabel.append(start);
  const list = node("ol", "", "timeline");
  const end = node("p", "", "timeline-end");
  let drawn = "";
  let inputs = new Map();
  const titleOf = ({ key, place, addition }) => {
    const item = addition && draft.additions.find(({ id }) => id === key);
    return item ? item.title.text.trim() || item.notes.text.trim().split("\n")[0].slice(0, 60) : t(`plan.${place}`);
  };
  function refresh() {
    const { rows, ends } = schedule(timeline, draft.additions);
    const keys = rows.map(({ key }) => key).join();
    if (keys !== drawn) {
      drawn = keys;
      inputs = new Map(rows.map(({ key }) => {
        const minutes = node("input");
        minutes.type = "number";
        minutes.min = 0;
        minutes.max = 300;
        minutes.inputMode = "numeric";
        minutes.dataset.timelineMinutes = key;
        minutes.addEventListener("input", () => {
          const value = Number(minutes.value);
          if (minutes.value === "" || !minutes.checkValidity() || !Number.isInteger(value)) return;
          timeline.minutes[key] = value;
          save();
        });
        const row = node("li");
        row.append(node("span", "", "timeline-time"), node("span"), minutes, node("span", "min", "quiet"));
        return [key, { row, minutes }];
      }));
      list.replaceChildren(...[...inputs.values()].map(({ row }) => row));
    }
    for (const entry of rows) {
      const { row, minutes } = inputs.get(entry.key);
      const title = titleOf(entry);
      row.children[0].textContent = formatTime(entry.begins);
      row.children[1].textContent = title;
      minutes.setAttribute("aria-label", `${title} · ${t("plan.minutes")}`);
      if (document.activeElement !== minutes) minutes.value = entry.minutes;
    }
    if (document.activeElement !== start) start.value = timeline.start;
    end.textContent = t("plan.ends", { time: formatTime(ends) });
  }
  refresh();
  box.append(node("p", t("plan.timelineHint"), "quiet"), startLabel, list, end);
  return { box, refresh };
}

/** `redraw` draws the plan again in place of this drawing, for a change that gives the fields other suggestions. */
function renderDraft(target, context, draft, saveDraft, massNumber, redraw) {
  const { readings, suggestions } = context;
  const sharing = shareControls(() => exportData(context, draft), {
    massNumber,
    review: () => reviewDraft(context, draft),
    acknowledged: () => draft.acknowledged,
    acknowledge: (signature) => {
      draft.acknowledged = signature;
      saveDraft();
    },
    focusField: (name) => target.querySelector({ massDay: "[data-mass-day]", start: "[data-timeline-start]" }[name] ?? `[data-plan-field="${name}"]`)?.focus(),
  });
  let timeline;
  let outline;
  const showTimes = () => {
    timeline?.refresh();
    const rows = draft.timeline.on ? schedule(draft.timeline, draft.additions).rows : [];
    const begins = (place) => rows.find(({ key }) => key === place)?.begins;
    // In the order of the sections; the first holds the details of the service.
    outline?.showTimes([undefined, "introductory", "word", "faithful", "eucharist", "concluding"].map(begins).map((time) => time && formatTime(time)));
  };
  const save = () => {
    saveDraft();
    showTimes();
    sharing.prepareMessage();
  };
  const heading = node("h2", t("plan.title"));
  heading.tabIndex = -1;
  const occasion = node("p", [printedDate(context.date, draft), context.celebration.name, draft.readingSet && readingLabel(draft.readingSet)].filter(Boolean).join(" · "),
    "quiet plan-occasion");
  const fields = [];
  // The Mass begins when the service details say so, unless the team set the time itself.
  const followService = () => Object.assign(draft.timeline, startFrom(draft.timeline, draft.service.text, { edited: true }));
  const edit = (kind, key, label, options) => {
    const entry = key ? draft[kind][key] : draft[kind];
    const saveEntry = kind === "service" ? () => {
      followService();
      save();
    } : save;
    const group = editField(label, entry, saveEntry, { name: key ? `${kind}.${key}` : kind, ...options });
    fields.push((next) => group.takeOver(key ? next[kind][key] : next[kind]));
    return group;
  };
  const about = { date: context.date, calendar: context.calendar.label };
  // A news draft can be reported on its own, with the report it came from.
  const reportNews = (text, url) => feedbackLink({ ...about, topic: t("feedback.intention"), quote: `${text}\n${url}` });
  const musicOptions = context.musicFor(draft.songLanguage);
  const music = (key) => edit("music", key, t(`plan.${key}`), { options: musicOptions[key] });
  const changeSongLanguage = (value) => {
    draft.songLanguage = value;
    refillMusic(draft.music, context.musicFor(value), context.listSongs);
    save();
    redraw();
    target.querySelector("[data-song-language]")?.focus();
  };
  const changeReadingSet = (set) => {
    draft.readings = makeDraft(context, { ...draft, readingSet: set }).readings;
    draft.readingSet = set;
    delete draft.massDay;
    save();
    redraw();
    target.querySelector("[data-reading-set]")?.focus();
  };
  const changeMassDay = (massDay) => {
    draft.massDay = massDay;
    save();
    redraw();
    target.querySelector("[data-mass-day]")?.focus();
  };
  const section = (title, ...children) => {
    const card = node("section", "", "card plan-fields");
    card.append(node("h3", title), ...children);
    return card;
  };
  const redrawAt = (selector) => {
    save();
    redraw();
    target.querySelector(selector)?.focus();
  };
  // The usual intentions with a "−", the team's own ones, and a "+" for another or for one that was left out.
  const { intentionDrafts } = settings();
  const everyIntention = intentionParts.flatMap((key) => suggestions.intentions[key]);
  // A draft as Tageswort wrote it; one the team has changed is theirs. Other spaces or lines are no change.
  const plain = (text) => text.trim().replace(/\s+/g, " ");
  const isDraft = ({ text, source }) => Boolean(text.trim()) && [source?.draft ?? "", ...everyIntention.map(([suggestion]) => suggestion)].some((suggestion) => plain(suggestion) === plain(text));
  const usualIntentions = intentionParts.filter((key) => !draft.omittedIntentions.includes(key)).map((key) =>
    removable(edit("intentions", key, t(`plan.${key}`), { options: intentionDrafts ? suggestions.intentions[key] : [], multiline: true, report: reportNews, isDraft }), t(`plan.${key}`), () => {
      draft.omittedIntentions = intentionParts.filter((part) => part === key || draft.omittedIntentions.includes(part));
      redrawAt(`[data-restore-intention="${key}"]`);
    }));
  const furtherIntentions = draft.furtherIntentions.map((item, index) => {
    const label = draft.furtherIntentions.length > 1 ? `${t("plan.furtherIntention")} ${index + 1}` : t("plan.furtherIntention");
    const group = editField(label, item, save, { name: `furtherIntentions.${item.id}`, multiline: true, limit: furtherLimits.text, options: intentionDrafts ? everyIntention : [], report: reportNews, isDraft });
    fields.push((next) => group.takeOver(next.furtherIntentions[index]));
    return removable(group, label, () => {
      const text = item.text.trim();
      if (text && !isDraft(item) && !confirm(t("plan.removeItemConfirm", { title: text.slice(0, 60) }))) return;
      draft.furtherIntentions.splice(index, 1);
      redrawAt("[data-add-intention]");
    });
  });
  const showDrafts = button(t(intentionDrafts ? "plan.removeDrafts" : "plan.suggestDrafts"), () => {
    chooseIntentionDrafts(!intentionDrafts);
    for (const key of intentionParts) {
      const entry = draft.intentions[key];
      if (intentionDrafts ? isDraft(entry) : !entry.text.trim()) draft.intentions[key] = intentionDrafts ? { text: "" } : draftEntry(undefined, suggestions.intentions[key]);
    }
    if (intentionDrafts) draft.furtherIntentions = draft.furtherIntentions.filter((item) => !isDraft(item));
    redrawAt("[data-intention-drafts]");
  });
  showDrafts.dataset.intentionDrafts = "";
  const draftActions = node("div", "", "actions");
  draftActions.append(showDrafts);
  // A plan saved earlier can hold drafts, so the note about AI depends on the texts, too.
  const holdsDrafts = intentionDrafts || [...Object.values(draft.intentions), ...draft.furtherIntentions].some(isDraft);
  const addIntention = button(`+ ${t("plan.addIntention")}`, () => {
    const item = newIntention();
    draft.furtherIntentions.push(item);
    redrawAt(`[data-plan-field="furtherIntentions.${item.id}"]`);
  });
  addIntention.dataset.addIntention = "";
  addIntention.disabled = draft.furtherIntentions.length >= furtherLimits.items;
  const intentionActions = node("div", "", "actions");
  intentionActions.append(addIntention, ...draft.omittedIntentions.map((key) => {
    const restore = button(`+ ${t(`plan.${key}`)}`, () => {
      draft.omittedIntentions = draft.omittedIntentions.filter((part) => part !== key);
      redrawAt(`[data-plan-field="intentions.${key}"]`);
    });
    restore.dataset.restoreIntention = key;
    return restore;
  }));
  const order = orderOf(context, draft.readingSet);
  const [entrance, opening] = partsBefore(order.introductory, "penitential");
  const [beforeCommunion, afterCommunion] = partsBefore(order.eucharist, "communion");
  const sequence = order.word.find(({ name }) => name === "sequence");
  const day = node("div", "", "plan-day");
  const vestmentsOfDay = vestmentsLine(context);
  day.append(...(vestmentsOfDay ? [ruleLine("vestments", vestmentsOfDay)] : []), ...order.details.map((rule) => ruleLine(rule)));
  const { palm_gospel: palmGospel, ...massReadings } = readings;
  const liturgySections = [
    section(t("plan.details"), ...(day.childElementCount ? [day] : []), ...(context.readingSets.length ? [readingSetField(context, draft, changeReadingSet)] : []), massDayField(context, draft, changeMassDay), edit("service", null, t("plan.parish")), edit("ministers", null, t("plan.ministers"), { multiline: true }),
      ...(context.songLanguages.length > 1 ? [songLanguageField(context, draft, changeSongLanguage)] : [])),
    section(t("plan.introductory"), music("entrance"), ...(palmGospel
      ? [massParts(entrance), readingFields({ palm_gospel: palmGospel }, draft, save, { palm_gospel: node("p", locale.order.withProcession, "quiet") }), massParts(opening)]
      : [massParts(order.introductory)])),
    section(t("plan.word"), ...(context.themes.length ? [node("p", `${t("plan.themes")}${colon}${themeNames(context.themes).join(" · ")}`, "plan-themes")] : []),
      node("h4", t("plan.appointed")), readingFields(massReadings, draft, save, {
        responsorial_psalm: edit("sung", "psalm", t("plan.psalmResponse"), { multiline: true, limit: 200, placeholder: t("plan.psalmHint") }),
        gospel_acclamation: edit("sung", "acclamation", t("plan.acclamationText"), { multiline: true, limit: 200 }),
      }, sequence), massParts(order.word.filter((part) => part !== sequence)),
      edit("reflection", null, t("plan.reflection"), { options: suggestions.reflection, multiline: true }), node("p", t("plan.reflectionHint"), "quiet")),
    section(t("plan.faithful"), massParts(order.faithful),
      node("p", [t(holdsDrafts ? "plan.faithfulHint" : "plan.ownIntentions"), intentionDrafts && context.news && t("plan.newsHint"), intentionDrafts && t("plan.draftsRemembered")].filter(Boolean).join(" "), "quiet"), draftActions,
      edit("response", null, t("plan.response"), { multiline: true, limit: 200 }), ...usualIntentions, ...furtherIntentions, intentionActions),
    section(t("plan.eucharist"), music("gifts"), massParts(beforeCommunion), music("communion"), massParts(afterCommunion)),
    section(t("plan.concluding"), massParts(order.concluding), music("closing")),
  ];
  const additions = draft.additions.map((item, index) => additionField(item, index + 1, (key, label, options) => {
    const group = editField(label, item[key], save, { name: `additions.${item.id}.${key}`, ...options });
    fields.push((next) => group.takeOver(next.additions[index][key]));
    return group;
  }, save, () => {
    draft.additions.splice(index, 1);
    redrawAt("[data-add-item]");
  }));
  const add = button(t("plan.addItem"), () => {
    const item = newAddition();
    draft.additions.push(item);
    redrawAt(`[data-plan-field="additions.${item.id}.title"]`);
  });
  add.dataset.addItem = "";
  add.disabled = draft.additions.length >= additionLimits.items;
  const addActions = node("div", "", "actions");
  addActions.append(add);
  timeline = timelineFields(draft, save, (on) => {
    followService();
    draft.timeline.on = on;
    redrawAt("[data-show-timeline]");
  });
  liturgySections.push(
    section(t("plan.additions"), node("p", t("plan.additionsHint"), "quiet"), ...additions, addActions),
    section(t("plan.timeline"), timeline.box),
  );
  const report = node("p", "", "quiet");
  report.append(feedbackLink({
    ...about, topic: t("plan.title"),
    quote: [context.celebration.name, context.themes.length && `${t("plan.themes")}${colon}${themeNames(context.themes).join(", ")}`,
      ...musicParts.map((key) => draft.music[key].text.trim() && `${t(`plan.${key}`)}${colon}${draft.music[key].text.trim()}`)].filter(Boolean).join("\n"),
  }, t("feedback.draft")));
  outline = planOutline(t("plan.outline"), [...liturgySections, sharing.card]);
  showTimes();
  target.replaceChildren(outline.nav, heading, occasion, orderIntro(), ...liturgySections, sharing.card, report);
  outline.follow();
  return {
    heading,
    /** Offers the reader's own prayers as they are now. */
    showPrayers() {
      for (const group of [...usualIntentions, ...furtherIntentions]) group.showPrayers();
    },
    /** Updates the fields in place, or returns false when the plan has to be drawn again. */
    takeOver(next) {
      const places = (plan) => [...plan.omittedIntentions, ...plan.furtherIntentions.map(({ id }) => id), ...plan.additions.map(({ id, place }) => `${id} ${place}`)].join();
      if (places(next) !== places(draft) || next.timeline.on !== draft.timeline.on) return false;
      if (next.songLanguage !== draft.songLanguage || next.readingSet !== draft.readingSet || next.massDay !== draft.massDay || JSON.stringify(next.readings) !== JSON.stringify(draft.readings)) return false;
      draft.acknowledged = next.acknowledged;
      for (const field of fields) field(next);
      Object.assign(draft.timeline, next.timeline);
      showTimes();
      sharing.prepareMessage();
      return true;
    },
  };
}

async function loadNews({ profileId, day }) {
  // Intentions are drafted only for Sundays, so other days need no request.
  if (!isSunday(day.date)) return undefined;
  const calendar = profiles[profileId].news ?? profileId;
  const where = { calendar, language, date: day.date };
  const data = await fetch(`/api/intentions/${calendar}/${language}/${day.date}.json`).then((response) => response.ok ? response.json() : null).catch(() => null);
  return newsIntentions(data, where);
}

const openMassKey = "tageswort.liturgy-plan.open";

/** `onPlan` hears whether a plan is open, which keeps its Sunday on the screen. */
export function initLiturgyPlan(section, onPlan) {
  const generate = section.querySelector("[data-generate-liturgy]");
  if (!generate) return null;
  const status = section.querySelector("[data-liturgy-plan-status]");
  const target = section.querySelector("[data-liturgy-draft]");
  const tools = section.querySelector("[data-liturgy-masses]");
  const visitDrafts = new Map();
  let context;
  // The key of the Sunday's first Mass, and of the one that is open.
  let first;
  let key;

  const read = (mass) => visitDrafts.get(mass) ?? readLocal(mass, null);
  const storedKeys = () => {
    try {
      return Object.keys(localStorage);
    } catch {
      return [];
    }
  };
  const elsewhere = section.querySelector("[data-plans-elsewhere]");
  /** Plans the reader edited for the same day under another calendar or language. They are easily taken for lost after a change in Settings. */
  function showElsewhere() {
    const places = new Map();
    for (const stored of context ? storedKeys() : []) {
      if (!stored.startsWith(planPrefix) || !lastEdit(stored) || readLocal(stored, null)?.removed) continue;
      const setting = planSetting(stored.slice(planPrefix.length));
      if (setting.date !== context.date || !Object.hasOwn(profiles, setting.calendar) || !Object.hasOwn(languages, setting.language)) continue;
      if (setting.calendar === context.calendar.id && setting.language === language) continue;
      places.set(`${setting.calendar} ${setting.language}`, setting);
    }
    const names = new Intl.DisplayNames([language], { type: "language", fallback: "code" });
    elsewhere.replaceChildren(...[...places.values()].map((setting) => {
      const line = node("p", `${t("plan.elsewhere", { place: `${languageName(names, setting.language)} (${profileLabel(setting.calendar)})` })} `);
      const link = node("a", t("plan.openElsewhere"));
      link.href = `/?lang=${setting.language}&calendar=${setting.calendar}#liturgy/${setting.date}`;
      line.append(link);
      return line;
    }));
    elsewhere.hidden = !places.size;
  }
  const masses = () => massesOf(first, [...storedKeys(), ...visitDrafts.keys()], read);
  const massNumber = () => masses().indexOf(key) + 1;
  // The plan on the screen: its key, its heading, and how it takes over another version.
  let shown;
  const massLabel = (mass, index) => {
    const { readingSet, service } = read(mass) ?? {};
    return [t("plan.mass", { number: index + 1 }), context.readingSets.includes(readingSet) && readingLabel(readingSet), service?.text?.trim()].filter(Boolean).join(" · ");
  };

  // After a reload the Mass that was open comes back, so an edit doesn't land in another one.
  function openMass(mass) {
    key = mass;
    try {
      sessionStorage.setItem(openMassKey, mass);
    } catch {
      // Without session storage a reload opens the first Mass.
    }
  }
  function lastOpenMass() {
    try {
      const mass = sessionStorage.getItem(openMassKey);
      return masses().includes(mass) ? mass : first;
    } catch {
      return first;
    }
  }

  function showMasses() {
    const all = masses();
    const add = button(t("plan.addMass"), () => {
      const mass = anotherMass(first);
      const copy = copyForMass(visitDrafts.get(key));
      visitDrafts.set(mass, copy);
      writeLocal(mass, copy);
      openMass(mass);
      showDraft(false);
      // The time is what differs first.
      target.querySelector('[data-plan-field="service"]').select();
    });
    const content = [];
    if (all.length > 1) {
      const choices = node("div", "", "mass-choices");
      choices.setAttribute("role", "group");
      choices.setAttribute("aria-label", t("plan.masses"));
      choices.append(...all.map((mass, index) => {
        const choice = button(massLabel(mass, index), () => {
          openMass(mass);
          showDraft(false);
          tools.querySelector('[aria-pressed="true"]').focus();
        });
        choice.setAttribute("aria-pressed", String(mass === key));
        return choice;
      }));
      content.push(choices);
    }
    const actions = node("div", "", "actions");
    actions.append(add);
    if (key !== first) {
      actions.append(button(t("plan.removeMass"), () => {
        const mass = key;
        if (!confirm(t("plan.removeMassConfirm", { mass: massLabel(mass, all.indexOf(mass)) }))) return;
        visitDrafts.delete(mass);
        writeLocal(mass, removedMass);
        openMass(first);
        showDraft(true);
      }));
    }
    content.push(actions, node("p", t("plan.addMassHint"), "quiet"));
    tools.replaceChildren(...content);
    tools.hidden = false;
  }

  // The parts of the Mass that the reader opened stay open when the same plan is drawn again.
  const openParts = () => [...target.querySelectorAll("details[data-mass-part][open]")].map((part) => part.dataset.massPart);
  const openAgain = (names) => {
    for (const name of names) target.querySelector(`details[data-mass-part="${name}"]`)?.setAttribute("open", "");
  };

  /** Finds the same control in the next drawing: by its own mark, or by the part of the Mass it opens. */
  function placeOf(element) {
    const part = element.localName === "summary" && element.parentElement.dataset.massPart;
    if (part) return `details[data-mass-part="${part}"] > summary`;
    const mark = [...element.attributes].find(({ name }) => name.startsWith("data-"));
    return mark && `${element.localName}[${mark.name}="${CSS.escape(mark.value)}"]`;
  }

  function showDraft(focus) {
    const draftKey = key;
    const stored = readLocal(draftKey, null);
    const draft = visitDrafts.get(draftKey) ?? makeDraft(context, stored);
    visitDrafts.set(draftKey, draft);
    if (!stored) writeLocal(draftKey, draft, { modified: null });
    const save = () => {
      writeLocal(draftKey, draft);
      labelMasses();
    };
    // Whatever draws the plan, `shown` has to be that drawing, or changes from another tab reach fields nobody sees.
    const draw = () => {
      const open = shown?.key === draftKey ? openParts() : [];
      shown = { key: draftKey, ...renderDraft(target, context.forSet(draft.readingSet), draft, save, massNumber, draw) };
      openAgain(open);
    };
    draw();
    onPlan(true);
    showMasses();
    generate.textContent = t("liturgy.open");
    if (focus) shown.heading.focus();
  }

  /** The choice of Masses shows the parish and time as they are typed. */
  function labelMasses() {
    const choice = tools.querySelector('.mass-choices [aria-pressed="true"]');
    if (choice) choice.textContent = massLabel(key, massNumber() - 1);
  }

  generate.addEventListener("click", () => {
    const heading = target.querySelector("h2");
    if (heading) heading.focus();
    else if (context) showDraft(true);
  });
  function showSelection() {
    onPlan(false);
    target.replaceChildren();
    shown = undefined;
    tools.hidden = true;
    generate.disabled = !context;
    generate.textContent = t("liturgy.generate");
    if (context && (visitDrafts.has(key) || readLocal(key, null))) showDraft(false);
  }
  onStorageChange(({ key: changed, source }) => {
    if (changed.startsWith(prayerPrefix)) shown?.showPrayers();
    if (changed === modifiedKey || (source !== "user" && changed.startsWith(planPrefix))) showElsewhere();
    if (source === "user" || !changed.startsWith(planPrefix)) return;
    // An edit that still waits to be saved is newer than what another tab or device wrote.
    if (unsavedKeys().includes(changed)) return;
    const stored = readLocal(changed, null);
    if (context && changed === key && shown?.key === key && stored && !stored.removed && shown.takeOver(makeDraft(context, stored))) {
      labelMasses();
      return;
    }
    visitDrafts.delete(changed);
    if (!context || !isMassOf(first, changed)) return;
    if (!masses().includes(key)) openMass(first);
    else if (changed !== key) {
      if (!tools.hidden) showMasses();
      return;
    }
    // Drawing the plan again would lose the field someone is typing in.
    const active = target.contains(document.activeElement) ? document.activeElement : undefined;
    const place = active && placeOf(active);
    const { selectionStart, selectionEnd } = active ?? {};
    const open = shown?.key === key ? openParts() : [];
    showSelection();
    openAgain(open);
    const field = place && target.querySelector(place);
    if (field) {
      field.focus({ preventScroll: true });
      // Only text fields have a selection.
      if (typeof selectionStart === "number") field.setSelectionRange(selectionStart, selectionEnd);
    }
  });
  let current = 0;
  return async (selection) => {
    const version = ++current;
    const [repertoire, themes, news] = selection
      ? await Promise.all([loadRepertoire(settings().repertoire), readingThemes(selection.event?.key, selection.day.sunday_cycle), loadNews(selection)])
      : [null, [], undefined];
    if (version !== current) return;
    context = selection && makeContext(selection, repertoire, themes, news);
    status.textContent = selection && !context ? t(planObstacle(selection.day, selection.event)) : "";
    // A plan is written in one language, so each language keeps its own draft.
    first = context && planPrefix + [context.calendar.id, context.date, ...(language === "en" ? [] : [language])].join(".");
    key = context && lastOpenMass();
    showSelection();
    showElsewhere();
  };
}
