import { chooseLanguage, language, languages, t } from "./i18n.js?v=5";
import { browserProfile, profileLabel, profiles } from "./profiles.js?v=5";
import { onStorageChange, readLocal, settingsKey, writeLocal } from "./storage.js?v=5";

let visitSettings;

export function settings() {
  if (visitSettings) return visitSettings;
  const saved = readLocal(settingsKey, {});
  return {
    profile: Object.hasOwn(profiles, saved.profile) ? saved.profile : browserProfile(),
    appearance: ["system", "light", "dark"].includes(saved.appearance) ? saved.appearance : "system",
    language: Object.hasOwn(languages, saved.language ?? "") ? saved.language : "system",
  };
}

export function populateProfiles(select, profile) {
  const options = Object.keys(profiles).map((id) => new Option(profileLabel(id), id, false, id === profile));
  select.replaceChildren(...options.sort((a, b) => a.text.localeCompare(b.text, language)));
}

export function initSettings(onChange) {
  const form = document.getElementById("preferences");
  const { profile: profileField, appearance: appearanceField, language: languageField } = form.elements;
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
  }
  show(settings());

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const next = { profile: profileField.value, appearance: appearanceField.value, language: languageField.value };
    visitSettings = next;
    const didSave = writeLocal(settingsKey, next);
    show(next);
    onChange(next);
    document.getElementById("settings-status").textContent = t(didSave ? "settings.saved" : "settings.visit");
    openInLanguage(next.language, didSave);
  });
  onStorageChange(({ key, source }) => {
    if (key !== settingsKey || source === "user") return;
    visitSettings = undefined;
    const next = settings();
    show(next);
    onChange(next);
    openInLanguage(next.language, true);
  });
}

/** Text is translated while the page loads, so another language needs a fresh page. */
function openInLanguage(choice, saved) {
  const next = chooseLanguage(null, choice, navigator.languages);
  const url = new URL(location.href);
  url.searchParams.delete("lang");
  if (!saved && choice !== "system") url.searchParams.set("lang", next);
  const isCurrent = url.href === location.href;
  if (next === language) {
    if (!isCurrent) history.replaceState(null, "", url);
  } else if (isCurrent) location.reload();
  else location.replace(url);
}
