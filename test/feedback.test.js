import assert from "node:assert/strict";
import { test } from "node:test";
import { feedbackAddress, feedbackHref } from "../public/assets/feedback.js";

const parse = (href) => {
  const url = new URL(href);
  return { to: url.pathname, subject: url.searchParams.get("subject"), body: url.searchParams.get("body") };
};

test("a report opens a prepared email to Tageswort", () => {
  const mail = parse(feedbackHref({ topic: "Daily verse", date: "2026-12-18", calendar: "New Zealand", quote: "Romans 15:13: Now may the God of hope …" }));
  assert.equal(mail.to, feedbackAddress);
  assert.match(mail.subject, /^Tageswort · Daily verse · .*2026 · New Zealand · English$/);
  assert.match(mail.body, /^About this:\r\nRomans 15:13: Now may the God of hope …\r\n\r\nWhat’s wrong:\r\n/);
});

test("a general report and a very long item stay short", () => {
  assert.equal(parse(feedbackHref()).subject, "Tageswort · Feedback · English");
  const long = parse(feedbackHref({ topic: "x", quote: "a".repeat(5000) }));
  assert.ok(long.body.length < 700);
  assert.match(long.body, /a…\r\n/);
  assert.ok(feedbackHref({ quote: "a".repeat(5000) }).length < 2000, "mail programs accept the address");
});

test("quotes can't add other recipients or headers", () => {
  const href = feedbackHref({ topic: "x", quote: "evil@example.org?cc=a@b.c&bcc=d@e.f\r\nBcc: g@h.i" });
  const url = new URL(href);
  assert.deepEqual([...url.searchParams.keys()], ["subject", "body"]);
  assert.equal(url.pathname, feedbackAddress);
});

test("a correction asks for the words and the suggestion, and names the view", () => {
  const mail = parse(feedbackHref({ topic: "Suggest a correction", view: "Rosary", questions: ["Original words", "Suggested correction"] }));
  assert.equal(mail.subject, "Tageswort · Suggest a correction · Rosary · English");
  assert.match(mail.body, /^Original words:\r\n\r\n\r\nSuggested correction:/);
});
