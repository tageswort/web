/**
 * Prayer intentions drafted from the week's news by the private recipe, published as
 * /api/intentions/<calendar>/<language>/<date>.json. Only well-formed entries are shown.
 */
export function newsIntentions(data, { calendar, language, date }) {
  const none = { world: [], needs: [] };
  if (data?.format !== "tageswort.intentions/1" || data.calendar !== calendar || data.language !== language || data.date !== date) return none;
  const valid = (entry) => typeof entry?.text === "string" && entry.text.length >= 20 && entry.text.length <= 300
    && typeof entry.source?.outlet === "string" && typeof entry.source?.title === "string"
    && typeof entry.source?.url === "string" && /^https:\/\//.test(entry.source.url);
  const pick = (list) => (Array.isArray(list) ? list.filter(valid) : []).slice(0, 3);
  return { world: pick(data.world), needs: pick(data.needs) };
}
