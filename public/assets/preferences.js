import { chooseLanguage, language, languages, t } from "./i18n.js?v=11";
import { browserProfile, profileLabel, profiles } from "./profiles.js?v=11";
import { hostedLists, importedList } from "./songs.js?v=11";
import { limits, validateRepertoire } from "./repertoire.js?v=11";
import { importedListKey, onStorageChange, readLocal, removeLocal, settingsKey, writeLocal } from "./storage.js?v=11";

let visitSettings;

// A community can share a link such as /?lang=id&calendar=nz.
function linked(name, choices) {
  const value = new URLSearchParams(globalThis.location?.search).get(name) ?? "";
  if (name === "repertoire") return /^[a-z0-9-]{1,60}$/.test(value) && value !== "imported" ? value : undefined;
  return Object.hasOwn(choices, value) ? value : undefined;
}
const linkedProfile = linked("calendar", profiles);
const linkedLanguage = linked("lang", languages);
const linkedRepertoire = linked("repertoire");
if ((linkedProfile || linkedLanguage || linkedRepertoire) && !readLocal(settingsKey, null)) {
  // On a first visit the link becomes the reader's own setting, which also keeps it for a
  // home screen icon. A setting saved in the reader's account still takes precedence.
  writeLocal(settingsKey, {
    profile: linkedProfile ?? browserProfile(), appearance: "system", language: linkedLanguage ?? "system", repertoire: linkedRepertoire ?? "default",
  }, { modified: null });
}

export function settings() {
  if (visitSettings) return visitSettings;
  const saved = readLocal(settingsKey, {});
  return {
    profile: linked("calendar", profiles) ?? (Object.hasOwn(profiles, saved.profile) ? saved.profile : browserProfile()),
    appearance: ["system", "light", "dark"].includes(saved.appearance) ? saved.appearance : "system",
    language: Object.hasOwn(languages, saved.language ?? "") ? saved.language : "system",
    repertoire: linked("repertoire") ?? (typeof saved.repertoire === "string" ? saved.repertoire : "default"),
  };
}

export function populateProfiles(select, profile) {
  const options = Object.keys(profiles).map((id) => new Option(profileLabel(id), id, false, id === profile));
  select.replaceChildren(...options.sort((a, b) => a.text.localeCompare(b.text, language)));
}

export function initSettings(onChange) {
  const form = document.getElementById("preferences");
  const { profile: profileField, appearance: appearanceField, language: languageField, repertoire: songsField } = form.elements;
  for (const [code, name] of Object.entries(languages)) {
    const option = new Option(name, code);
    option.lang = code;
    languageField.add(option);
  }
  function show(current) {
    populateProfiles(profileField, current.profile);
    appearanceField.value = current.appearance;
    languageField.value = current.language;
    document.documentElement.dataset.appearance = current.appearance;
    const shared = new URL("/", location.origin);
    shared.searchParams.set("lang", current.language === "system" ? language : current.language);
    shared.searchParams.set("calendar", current.profile);
    // An imported list is private to the reader, so only a published list can be shared.
    if (!["default", "imported"].includes(current.repertoire)) shared.searchParams.set("repertoire", current.repertoire);
    shareField.value = shared.href;
    showSongLists(current.repertoire);
  }
  async function showSongLists(choice) {
    const imported = importedList();
    const options = [new Option(t("settings.songsDefault"), "default")];
    for (const item of await hostedLists()) options.push(new Option(item.name, item.id));
    if (imported) options.push(new Option(t("settings.songsImported", { name: imported.name }), "imported"));
    songsField.replaceChildren(...options);
    songsField.value = options.some((option) => option.value === choice) ? choice : "default";
    songsRemove.hidden = !imported;
  }
  const songsStatus = document.querySelector("[data-songs-status]");
  const songsRemove = document.querySelector("[data-songs-remove]");
  function saveSongList(choice) {
    const next = { ...settings(), repertoire: choice };
    visitSettings = next;
    writeLocal(settingsKey, next);
    show(next);
    onChange(next);
  }
  document.querySelector("[data-songs-file]").addEventListener("change", async (event) => {
    const [file] = event.target.files;
    event.target.value = "";
    if (!file) return;
    let result;
    try {
      result = validateRepertoire(JSON.parse(await file.text()));
    } catch {
      result = { error: "The file isn't valid JSON." };
    }
    if (result.repertoire && new Blob([JSON.stringify(result.repertoire)]).size > limits.bytes) {
      result = { error: `The list is larger than ${limits.bytes / 1000} KB. Split it or shorten the notes.` };
    }
    if (result.error) {
      songsStatus.textContent = t("settings.songsInvalid", { reason: result.error });
      return;
    }
    writeLocal(importedListKey, result.repertoire);
    saveSongList("imported");
    songsStatus.textContent = t("settings.songsDone", { name: result.repertoire.name, count: result.repertoire.songs.length });
  });
  songsRemove.addEventListener("click", () => {
    removeLocal(importedListKey);
    saveSongList(settings().repertoire === "imported" ? "default" : settings().repertoire);
    songsStatus.textContent = t("settings.songsRemoved");
  });
  const shareField = document.querySelector("[data-share-link]");
  const shareStatus = document.querySelector("[data-share-status]");
  document.querySelector("[data-share-copy]").addEventListener("click", () => {
    shareField.select();
    navigator.clipboard?.writeText(shareField.value).then(() => { shareStatus.textContent = t("settings.copied"); }, () => {});
  });
  show(settings());

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const next = { profile: profileField.value, appearance: appearanceField.value, language: languageField.value, repertoire: songsField.value };
    visitSettings = next;
    const didSave = writeLocal(settingsKey, next);
    show(next);
    onChange(next);
    document.getElementById("settings-status").textContent = t(didSave ? "settings.saved" : "settings.visit");
    openPage(next, didSave);
  });
  onStorageChange(({ key, source }) => {
    if (![settingsKey, importedListKey].includes(key) || source === "user") return;
    visitSettings = undefined;
    const next = settings();
    show(next);
    onChange(next);
    openPage(next, true);
  });
}

/**
 * Text is translated while the page loads, so another language needs a fresh page.
 * Saved settings replace those of a community link, so the link leaves the address.
 */
function openPage({ language: choice, profile, repertoire }, saved) {
  const next = chooseLanguage(null, choice, navigator.languages);
  const url = new URL(location.href);
  url.searchParams.delete("lang");
  url.searchParams.delete("calendar");
  url.searchParams.delete("repertoire");
  if (!saved && choice !== "system") url.searchParams.set("lang", next);
  if (!saved) url.searchParams.set("calendar", profile);
  if (!saved && !["default", "imported"].includes(repertoire)) url.searchParams.set("repertoire", repertoire);
  const isCurrent = url.href === location.href;
  if (next === language) {
    if (!isCurrent) history.replaceState(null, "", url);
  } else if (isCurrent) location.reload();
  else location.replace(url);
}
