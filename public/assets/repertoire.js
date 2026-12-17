/**
 * Song lists ("repertoires"): titles and songbook numbers with the parts of Mass,
 * seasons, and celebrations they suit. A list never holds lyrics or melodies.
 * docs/song-lists.md describes the format.
 */
export const repertoireFormat = "tageswort.repertoire/1";
export const songParts = ["entrance", "gifts", "communion", "closing"];
export const seasons = ["ADVENT", "CHRISTMAS", "LENT", "EASTER_TRIDUUM", "EASTER", "ORDINARY_TIME"];
// Account sync stores a document of up to 64 KB, and the database writes JSON a little longer.
export const limits = { bytes: 50000, songs: 1000, songbooks: 20, name: 120, title: 120, number: 12, note: 200, short: 12, tag: 60 };

const identifier = /^[a-z0-9][a-z0-9-]{0,59}$/;
const eventKey = /^[A-Za-z][A-Za-z0-9_]{0,59}$/;
const listFields = new Set(["format", "id", "name", "language", "songbooks", "songs"]);
const songFields = new Set(["title", "book", "number", "parts", "seasons", "celebrations", "themes", "note"]);

class InvalidList extends Error {}

function text(value, path, max, required = true) {
  if (value === undefined && !required) return undefined;
  if (typeof value !== "string" || !value.trim()) throw new InvalidList(`${path} must be text.`);
  if (value.length > max) throw new InvalidList(`${path} is longer than ${max} characters. A list holds titles and numbers, never lyrics.`);
  return value.trim();
}

function list(value, path, check) {
  if (value === undefined) return [];
  if (!Array.isArray(value)) throw new InvalidList(`${path} must be a list.`);
  return [...new Set(value.map((item, index) => check(item, `${path}[${index}]`)))];
}

function onlyFields(object, allowed, path) {
  if (!object || typeof object !== "object" || Array.isArray(object)) throw new InvalidList(`${path} must be an object.`);
  const extra = Object.keys(object).find((key) => !allowed.has(key));
  if (extra) throw new InvalidList(`${path}.${extra} isn't part of the format. A list holds titles and numbers, never lyrics.`);
}

/** Returns { repertoire } for a valid list, or { error } in English. */
export function validateRepertoire(data) {
  try {
    onlyFields(data, listFields, "list");
    if (data.format !== repertoireFormat) throw new InvalidList(`list.format must be "${repertoireFormat}".`);
    if (typeof data.id !== "string" || !identifier.test(data.id)) throw new InvalidList("list.id must use lowercase letters, digits, and hyphens.");
    if (typeof data.language !== "string" || !/^[a-z]{2,3}$/.test(data.language)) throw new InvalidList("list.language must be a language code such as id or en.");
    const name = text(data.name, "list.name", limits.name);
    if (data.songbooks !== undefined && (!Array.isArray(data.songbooks) || data.songbooks.length > limits.songbooks)) {
      throw new InvalidList(`list.songbooks must be a list of at most ${limits.songbooks} songbooks.`);
    }
    const songbooks = (data.songbooks ?? []).map((book, index) => {
      const path = `songbooks[${index}]`;
      onlyFields(book, new Set(["id", "title", "short"]), path);
      if (typeof book.id !== "string" || !identifier.test(book.id)) throw new InvalidList(`${path}.id must use lowercase letters, digits, and hyphens.`);
      return { id: book.id, title: text(book.title, `${path}.title`, limits.name), short: text(book.short, `${path}.short`, limits.short, false) };
    });
    const books = new Set(songbooks.map((book) => book.id));
    if (!Array.isArray(data.songs) || data.songs.length > limits.songs) throw new InvalidList(`list.songs must be a list of at most ${limits.songs} songs.`);
    const songs = data.songs.map((song, index) => {
      const path = `songs[${index}]`;
      onlyFields(song, songFields, path);
      const parts = list(song.parts, `${path}.parts`, (part, at) => {
        if (!songParts.includes(part)) throw new InvalidList(`${at} must be one of ${songParts.join(", ")}.`);
        return part;
      });
      if (!parts.length) throw new InvalidList(`${path}.parts must name at least one part of Mass.`);
      if (song.book !== undefined && !books.has(song.book)) throw new InvalidList(`${path}.book must be the id of a songbook in list.songbooks.`);
      return {
        title: text(song.title, `${path}.title`, limits.title),
        book: song.book,
        number: song.number === undefined ? undefined : text(String(song.number), `${path}.number`, limits.number),
        parts,
        seasons: list(song.seasons, `${path}.seasons`, (season, at) => {
          if (!seasons.includes(season)) throw new InvalidList(`${at} must be one of ${seasons.join(", ")}.`);
          return season;
        }),
        celebrations: list(song.celebrations, `${path}.celebrations`, (key, at) => {
          if (typeof key !== "string" || !eventKey.test(key)) throw new InvalidList(`${at} must be a calendar event key such as Epiphany.`);
          return key;
        }),
        themes: list(song.themes, `${path}.themes`, (theme, at) => text(theme, at, limits.tag)),
        note: text(song.note, `${path}.note`, limits.note, false),
      };
    });
    return { repertoire: { format: repertoireFormat, id: data.id, name, language: data.language, songbooks, songs } };
  } catch (error) {
    if (error instanceof InvalidList) return { error: error.message };
    throw error;
  }
}

/** Shows a song as "Title (PS 442)" when it has a songbook number. */
export function songLabel(song, repertoire) {
  if (!song.book || !song.number) return song.title;
  const book = repertoire.songbooks.find((item) => item.id === song.book);
  return `${song.title} (${book.short ?? book.id.toUpperCase()} ${song.number})`;
}

/**
 * Suggests songs for one part of Mass: first those for the celebration, then those
 * for the season, then those for any time. The order in the list breaks ties.
 */
export function suggestSongs(repertoire, part, { key, season }, limit = 5) {
  const scored = [];
  repertoire?.songs.forEach((song, index) => {
    if (!song.parts.includes(part)) return;
    const forCelebration = song.celebrations.includes(key);
    const forSeason = song.seasons.includes(season);
    const anyTime = !song.celebrations.length && !song.seasons.length;
    const score = forCelebration ? 3 : forSeason ? 2 : anyTime ? 1 : 0;
    if (score) scored.push({ score, index, song });
  });
  scored.sort((a, b) => b.score - a.score || a.index - b.index);
  return scored.slice(0, limit).map(({ song }) => [songLabel(song, repertoire), song.note ?? ""]);
}
