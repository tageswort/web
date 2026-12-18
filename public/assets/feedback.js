/**
 * "Report a problem" links. They open the reader's own email program with a message to
 * Tageswort that already says what it is about, so nothing is sent unless the reader
 * sends it. A database can replace this later without changing the links.
 */
import { formatDate, language, languages, t } from "./i18n.js?v=32";

export const feedbackAddress = "feedback@tageswort.com";

/** A mailto address with a subject like "Tageswort · Daily verse · 18 Dec 2026 · New Zealand · Bahasa Indonesia". */
export function feedbackHref({ topic, view, date, calendar, quote = "", questions = [t("feedback.wrong")] } = {}) {
  const subject = ["Tageswort", topic ?? t("feedback.footer"), view, date && formatDate(date), calendar, languages[language]].filter(Boolean).join(" · ");
  // Mail programs cut long addresses, so the quoted item stays short.
  const item = quote.trim().length > 600 ? `${quote.trim().slice(0, 600)}…` : quote.trim();
  const body = [...(item ? [`${t("feedback.quote")}:`, item, ""] : []), ...questions.flatMap((question) => [`${question}:`, "", ""])].join("\r\n");
  return `mailto:${feedbackAddress}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function feedbackLink(details, text = t("feedback.report")) {
  const link = document.createElement("a");
  link.className = "feedback-link";
  link.textContent = text;
  link.href = feedbackHref(details);
  return link;
}
