/** A document that was generated rather than edited yields to any edit. */
const unedited = "1970-01-01T00:00:00.000Z";

/** Compares JSON values. The account store doesn't keep the order of object keys. */
export function sameValue(a, b) {
  if (a === b) return true;
  if (!a || !b || typeof a !== "object" || typeof b !== "object" || Array.isArray(a) !== Array.isArray(b)) return false;
  const keys = Object.keys(a).filter((key) => a[key] !== undefined);
  return keys.length === Object.keys(b).filter((key) => b[key] !== undefined).length
    && keys.every((key) => sameValue(a[key], b[key]));
}

/**
 * Decides which copy of each document to keep: the one edited last.
 * `local` maps keys to { value, modified }; `remote` holds { key, value, modified_at } rows.
 */
export function reconcile(local, remote) {
  const plan = { apply: [], settle: [], push: [] };
  const rows = new Map(remote.map((row) => [row.key, row]));
  for (const row of remote) {
    const own = local.get(row.key);
    if (own && sameValue(own.value, row.value)) plan.settle.push(row);
    else if (!own || Date.parse(own.modified ?? unedited) <= Date.parse(row.modified_at)) plan.apply.push(row);
    else plan.push.push({ key: row.key, value: own.value, modified_at: own.modified });
  }
  for (const [key, { value, modified }] of local) {
    if (!rows.has(key)) plan.push.push({ key, value, modified_at: modified ?? unedited });
  }
  return plan;
}
