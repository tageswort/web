import { readLocal, settingsKey } from "./storage.js?v=48";
import english from "./locales/en.js?v=48";

export const languages = {
  de: "Deutsch",
  en: "English",
  es: "Español",
  fil: "Filipino (Tagalog)",
  fr: "Français",
  id: "Bahasa Indonesia",
  it: "Italiano",
  nl: "Nederlands",
  pt: "Português",
};

/** Some browsers and links call Filipino by its older code, "tl". */
export const languageCode = (code) => code === "tl" ? "fil" : code;

/** Picks the first supported language: the URL, the saved setting, then the browser. */
export function chooseLanguage(requested, saved, preferred) {
  const choices = [requested, saved, ...preferred.map((tag) => tag.split("-")[0].toLowerCase())].map(languageCode);
  return choices.find((code) => Object.hasOwn(languages, code ?? "")) ?? "en";
}

const browserLanguages = globalThis.navigator?.languages ?? [];

const requested = new URLSearchParams(globalThis.location?.search).get("lang");
const chosen = chooseLanguage(requested, readLocal(settingsKey, {}).language, browserLanguages);
export const locale = chosen === "en" ? english
  : await import(`./locales/${chosen}.js?v=48`).then((module) => module.default, () => english);
export const language = locale.code;
/** Between a label and its value. French sets a space before the colon. */
export const colon = language === "fr" ? "\u00a0: " : ": ";

const dateLocale = browserLanguages.find((tag) => tag.split("-")[0].toLowerCase() === language)
  ?? (language === "en" ? "en-NZ" : language);
const dateFormat = new Intl.DateTimeFormat(dateLocale, { dateStyle: "long", timeZone: "UTC" });

export function t(key, values = {}) {
  const text = locale.ui[key] ?? english.ui[key] ?? key;
  return text.replace(/\{(\w+)\}/g, (placeholder, name) => values[name] ?? placeholder);
}

export function formatDate(date) {
  return dateFormat.format(new Date(`${date}T00:00:00Z`));
}

const timeFormat = new Intl.DateTimeFormat(dateLocale, { timeStyle: "short", timeZone: "UTC" });

const weekdayFormat = new Intl.DateTimeFormat(dateLocale, { dateStyle: "full", timeZone: "UTC" });

/** A date with its weekday, where a day could be mistaken for another. */
export function formatWeekday(date) {
  return weekdayFormat.format(new Date(`${date}T00:00:00Z`));
}

/** A time such as "18:30" in the form the reader is used to. */
export function formatTime(time) {
  return timeFormat.format(new Date(`1970-01-01T${time}:00Z`));
}

export const privacyURL = language === "de" ? "/datenschutz/" : "/privacy/";
export const termsURL = language === "de" ? "/nutzungsbedingungen/" : "/terms/";

/** Replaces the English page text. Elements name their text with data-i18n. */
export function translatePage() {
  document.documentElement.lang = language;
  for (const link of document.querySelectorAll("[data-privacy]")) link.href = privacyURL;
  for (const link of document.querySelectorAll("[data-terms]")) link.href = termsURL;
  if (locale === english) return;
  for (const element of document.querySelectorAll("[data-i18n]")) element.textContent = t(element.dataset.i18n);
  for (const element of document.querySelectorAll("[data-i18n-label]")) {
    element.setAttribute("aria-label", t(element.dataset.i18nLabel));
  }
  for (const element of document.querySelectorAll("[data-english-only]")) element.remove();
}
