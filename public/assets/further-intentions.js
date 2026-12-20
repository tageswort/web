/**
 * The Prayer of the Faithful usually has four intentions: for the Church, the world, people in
 * need, and the community. A team can leave some out and add others of its own.
 */
import { validSource } from "./intentions.js?v=38";

export const furtherLimits = { items: 6, text: 600 };

/** The usual intentions a saved plan leaves out. Their text stays saved, so they can come back. */
export const validOmitted = (saved, parts) => parts.filter((part) => Array.isArray(saved) && saved.includes(part));

/** The team's own intentions in a saved plan, without anything that doesn't belong there. */
export function validFurther(saved) {
  const seen = new Set();
  return (Array.isArray(saved) ? saved : []).filter((item) => {
    const valid = /^[a-z0-9]{1,20}$/.test(item?.id ?? "") && typeof item.text === "string" && !seen.has(item.id);
    if (valid) seen.add(item.id);
    return valid;
  }).slice(0, furtherLimits.items).map(({ id, text, source }) =>
    ({ id, text: text.slice(0, furtherLimits.text), ...(validSource(source) ? { source } : {}) }));
}

export function newIntention(now = Date.now(), random = Math.random()) {
  return { id: `${now.toString(36)}${Math.floor(random * 1296).toString(36).padStart(2, "0")}`, text: "" };
}
