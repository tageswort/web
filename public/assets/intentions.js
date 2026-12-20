/**
 * Prayer intentions drafted from the week's news by the private recipe, published as
 * /api/intentions/<calendar>/<language>/<date>.json. Only well-formed entries are shown, and
 * only from sections marked as checked: no draft is offered that skipped the recipe's check.
 */
export const validSource = (source) => typeof source?.outlet === "string" && typeof source.title === "string"
  && typeof source.url === "string" && /^https:\/\//.test(source.url);

/** The reader's date of an ISO time, or undefined. An earlier draft can stay when later news has nothing suitable. */
export function draftDate(generated) {
  const time = new Date(generated ?? "");
  if (Number.isNaN(time.getTime())) return undefined;
  return [time.getFullYear(), time.getMonth() + 1, time.getDate()].map((part) => String(part).padStart(2, "0")).join("-");
}

export function newsIntentions(data, { calendar, language, date }) {
  const none = { world: [], needs: [] };
  if (data?.format !== "tageswort.intentions/1" || data.calendar !== calendar || data.language !== language || data.date !== date) return none;
  const valid = (entry) => typeof entry?.text === "string" && entry.text.length >= 20 && entry.text.length <= 300
    && validSource(entry.source);
  const pick = (name) => {
    if (data.sections?.[name]?.checked !== true) return [];
    const generated = data.sections[name].generated ?? data.generated;
    return (Array.isArray(data[name]) ? data[name].filter(valid) : []).slice(0, 3)
      .map(({ text, source: { outlet, title, url } }) => ({ text, source: { outlet, title, url, ...(draftDate(generated) ? { generated } : {}) } }));
  };
  return { world: pick("world"), needs: pick("needs") };
}
