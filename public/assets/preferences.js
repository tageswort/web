import { bibleEditions, editionChoices } from "./bible-text.js?v=46";
import { chooseLanguage, language, languageCode, languages, t } from "./i18n.js?v=46";
import { afterWriting } from "./prayer-settings.js?v=46";
import { browserProfile, profileLabel, profiles } from "./profiles.js?v=46";
import { hostedLists } from "./songs.js?v=46";
import { onStorageChange, readLocal, settingsKey, writeLocal } from "./storage.js?v=46";

let visitSettings;

// A community can share a link such as /?lang=id&calendar=nz.
function linked(name, choices) {
  const given = new URLSearchParams(globalThis.location?.search).get(name) ?? "";
  const value = name === "lang" ? languageCode(given) : given;
  if (name === "repertoire") return /^[a-z0-9-]{1,60}$/.test(value) ? value : undefined;
  return Object.hasOwn(choices, value) ? value : undefined;
}
const linkedProfile = linked("calendar", profiles);
const linkedLanguage = linked("lang", languages);
const linkedRepertoire = linked("repertoire");
if ((linkedProfile || linkedLanguage || linkedRepertoire) && !readLocal(settingsKey, null)?.profile) {
  // On a first visit the link becomes the reader's own setting, which also keeps it for a
  // home screen icon. A setting saved in the reader's account still takes precedence.
  writeLocal(settingsKey, {
    ...readLocal(settingsKey, {}),
    profile: linkedProfile ?? browserProfile(), appearance: "system", language: linkedLanguage ?? "system", repertoire: linkedRepertoire ?? "default",
  }, { modified: null });
}

/** The settings in use: the reader's own, with those of a community link on top while it is in the address. */
export function settings() {
  if (visitSettings) return visitSettings;
  const own = ownSettings();
  return {
    ...own,
    profile: linked("calendar", profiles) ?? own.profile,
    language: linked("lang", languages) ?? own.language,
    repertoire: linked("repertoire") ?? own.repertoire,
  };
}

function ownSettings() {
  const saved = readLocal(settingsKey, {});
  return {
    profile: Object.hasOwn(profiles, saved.profile) ? saved.profile : browserProfile(),
    appearance: ["system", "light", "dark"].includes(saved.appearance) ? saved.appearance : "system",
    language: Object.hasOwn(languages, saved.language ?? "") ? saved.language : "system",
    repertoire: typeof saved.repertoire === "string" ? saved.repertoire : "default",
    // Whether the Prayer of the Faithful offers drafts written with AI. Only a reader who asks for them gets them.
    intentionDrafts: saved.intentionDrafts === true,
    // The Bible text for the readings: a translation in the reader's language if there is one.
    bible: saved.bible === "none" || Object.hasOwn(bibleEditions, saved.bible ?? "") ? saved.bible : editionChoices(language).preferred,
  };
}

/** Remembers whether the reader wants drafts for the Prayer of the Faithful, next to the other settings. */
export function chooseIntentionDrafts(wanted) {
  const didSave = writeLocal(settingsKey, { ...readLocal(settingsKey, {}), intentionDrafts: wanted });
  if (visitSettings || !didSave) visitSettings = { ...settings(), intentionDrafts: wanted };
}

const pageLanguage = (choice) => chooseLanguage(null, choice, navigator.languages);

/** Whether the link in the address shows something else than the reader's own settings would. */
function isVisit() {
  const own = ownSettings();
  const current = settings();
  return current.profile !== own.profile || current.repertoire !== own.repertoire || pageLanguage(current.language) !== pageLanguage(own.language);
}

export function populateProfiles(select, profile) {
  const options = Object.keys(profiles).map((id) => new Option(profileLabel(id), id, false, id === profile));
  select.replaceChildren(...options.sort((a, b) => a.text.localeCompare(b.text, language)));
}

export function initSettings(onChange) {
  const form = document.getElementById("preferences");
  const { profile: profileField, appearance: appearanceField, language: languageField, repertoire: songsField, bible: bibleField } = form.elements;
  const languageNames = new Intl.DisplayNames([language], { type: "language" });
  bibleField.append(new Option(t("settings.bibleNone"), "none"), ...editionChoices(language).choices.map((id) => {
    const edition = bibleEditions[id];
    // A translation in another language says which.
    const other = edition.language === language ? "" : ` · ${languageNames.of(edition.language).replace(/^./, (letter) => letter.toLocaleUpperCase(language))}`;
    return new Option(edition.name + other, id);
  }));
  for (const [code, name] of Object.entries(languages)) {
    const option = new Option(name, code);
    option.lang = code;
    languageField.add(option);
  }
  const linkNotice = document.querySelector("[data-link-settings]");
  function show(current) {
    linkNotice.hidden = Boolean(visitSettings) || !isVisit();
    populateProfiles(profileField, current.profile);
    appearanceField.value = current.appearance;
    bibleField.value = current.bible;
    languageField.value = current.language;
    document.documentElement.dataset.appearance = current.appearance;
    const shared = new URL("/", location.origin);
    shared.searchParams.set("lang", current.language === "system" ? language : current.language);
    shared.searchParams.set("calendar", current.profile);
    // An imported list is private to the reader, so only a published list can be shared.
    if (current.repertoire !== "default") shared.searchParams.set("repertoire", current.repertoire);
    shareField.value = shared.href;
    showSongLists(current.repertoire);
  }
  async function showSongLists(choice) {
    const options = [new Option(t("settings.songsDefault"), "default")];
    for (const item of await hostedLists()) options.push(new Option(item.name, item.id));
    songsField.replaceChildren(...options);
    songsField.value = options.some((option) => option.value === choice) ? choice : "default";
  }
  const shareField = document.querySelector("[data-share-link]");
  const shareStatus = document.querySelector("[data-share-status]");
  document.querySelector("[data-share-copy]").addEventListener("click", async () => {
    shareStatus.textContent = "";
    shareField.select();
    // A browser can refuse the clipboard; then the selected link is there to copy by hand.
    const copied = navigator.clipboard ? await navigator.clipboard.writeText(shareField.value).then(() => true, () => false) : false;
    shareStatus.textContent = t(copied ? "settings.copied" : "settings.copyFailed");
  });
  // Someone with settings of their own who opened a community link keeps its view until they decide.
  const visiting = isVisit();
  show(settings());
  linkNotice.querySelector("button").addEventListener("click", () => {
    const own = ownSettings();
    visitSettings = own;
    openPage(own, true);
    visitSettings = undefined;
    show(own);
    onChange(own);
    form.elements.profile.focus();
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const next = { profile: profileField.value, appearance: appearanceField.value, language: languageField.value, repertoire: songsField.value, bible: bibleField.value,
      intentionDrafts: settings().intentionDrafts };
    visitSettings = next;
    const didSave = writeLocal(settingsKey, next);
    show(next);
    onChange(next);
    document.getElementById("settings-status").textContent = t(didSave ? "settings.saved" : "settings.visit");
    openPage(next, didSave);
  });
  onStorageChange(({ key, source }) => {
    if (key !== settingsKey || source === "user") return;
    visitSettings = undefined;
    if (visiting && isVisit()) {
      show(settings());
      return;
    }
    const next = ownSettings();
    show(next);
    onChange(next);
    // Another language loads the page again, which waits for a prayer someone is writing.
    afterWriting(() => openPage(ownSettings(), true));
  });
}

/**
 * Text is translated while the page loads, so another language needs a fresh page.
 * Saved settings replace those of a community link, so the link leaves the address.
 */
function openPage({ language: choice, profile, repertoire }, saved) {
  const next = pageLanguage(choice);
  const url = new URL(location.href);
  url.searchParams.delete("lang");
  url.searchParams.delete("calendar");
  url.searchParams.delete("repertoire");
  if (!saved && choice !== "system") url.searchParams.set("lang", next);
  if (!saved) url.searchParams.set("calendar", profile);
  if (!saved && repertoire !== "default") url.searchParams.set("repertoire", repertoire);
  const isCurrent = url.href === location.href;
  if (next === language) {
    if (!isCurrent) history.replaceState(null, "", url);
  } else if (isCurrent) location.reload();
  else location.replace(url);
}
