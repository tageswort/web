import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { repertoireFormat, seasons, songLabel, songLanguages, songParts, suggestSongs, themeVocabulary, validateRepertoire } from "../public/assets/repertoire.js";
import english from "../public/assets/locales/en.js";
import { planObstacle } from "../public/assets/liturgy-plan.js";
import { profiles } from "../public/assets/profiles.js";

const folder = new URL("../public/repertoires/", import.meta.url);
const read = (name) => JSON.parse(readFileSync(new URL(name, folder)));
const base = { format: repertoireFormat, id: "test", name: "Test", language: "en" };

test("a list holds titles and numbers, never lyrics", () => {
  const song = { title: "O Come, O Come, Emmanuel", parts: ["entrance"] };
  assert.ok(validateRepertoire({ ...base, songs: [song] }).repertoire);
  const rejected = [
    [{ ...song, lyrics: "O come, O come..." }, /isn't part of the format/],
    [{ ...song, note: "x".repeat(201) }, /longer than 200/],
    [{ ...song, title: "x".repeat(121) }, /longer than 120/],
    [{ ...song, parts: ["psalm"] }, /must be one of entrance/],
    [{ ...song, parts: [] }, /at least one part/],
    [{ ...song, seasons: ["SUMMER"] }, /must be one of ADVENT/],
    [{ ...song, celebrations: ["<script>"] }, /calendar event key/],
    [{ ...song, book: "ps" }, /songbook in list.songbooks/],
    [{ ...song, themes: ["hopefulness"] }, /must be one of the themes/],
  ];
  for (const [bad, message] of rejected) assert.match(validateRepertoire({ ...base, songs: [bad] }).error, message);
  assert.match(validateRepertoire({ ...base, format: "other", songs: [] }).error, /format/);
  assert.match(validateRepertoire({ ...base, id: "Not Valid", songs: [] }).error, /id/);
  assert.match(validateRepertoire(null).error, /object/);
});

test("suggestions prefer the celebration, then the season, then any time", () => {
  const { repertoire } = validateRepertoire({
    ...base,
    songbooks: [{ id: "ps", title: "Puji Syukur", short: "PS" }],
    songs: [
      { title: "Any time", parts: ["entrance", "closing"] },
      { title: "Advent", parts: ["entrance"], seasons: ["ADVENT"] },
      { title: "Christmas", parts: ["entrance"], seasons: ["CHRISTMAS"] },
      { title: "Fourth Sunday", parts: ["entrance"], celebrations: ["Advent4"], book: "ps", number: "444" },
    ],
  });
  const titles = (key, season, part = "entrance") => suggestSongs(repertoire, part, { key, season }).map(([label]) => label);
  assert.deepEqual(titles("Advent4", "ADVENT"), ["Fourth Sunday (PS 444)", "Advent", "Any time"]);
  assert.deepEqual(titles("Advent3", "ADVENT"), ["Advent", "Any time"]);
  assert.deepEqual(titles("OrdSunday5", "ORDINARY_TIME", "closing"), ["Any time"]);
  assert.deepEqual(suggestSongs(null, "entrance", { key: "x", season: "ADVENT" }), []);
  assert.equal(songLabel({ title: "Plain" }, repertoire), "Plain");
});

test("the published lists are valid", () => {
  const files = readdirSync(folder).filter((name) => name.endsWith(".json") && name !== "index.json" && name !== "schema.json");
  assert.ok(files.length >= 8);
  for (const name of files) {
    const { repertoire, error } = validateRepertoire(read(name));
    assert.ok(repertoire, `${name}: ${error}`);
    assert.equal(`${repertoire.id}.json`, name);
  }
  const index = read("index.json");
  for (const item of index.lists) assert.ok(validateRepertoire(read(`${item.id}.json`)).repertoire, item.id);
});

test("each built-in list covers every part of a Sunday Mass", () => {
  for (const language of ["de", "en", "es", "fil", "fr", "id", "it", "nl", "pt"]) {
    const { repertoire } = validateRepertoire(read(`default-${language}.json`));
    for (const season of ["ADVENT", "CHRISTMAS", "LENT", "EASTER", "ORDINARY_TIME"]) {
      for (const part of songParts) {
        assert.ok(suggestSongs(repertoire, part, { key: "none", season }).length, `${language} ${season} ${part}`);
      }
    }
  }
});

// Two songs for a whole year made every English draft look like the one before.
test("the English list varies the songs through the year", () => {
  const { repertoire } = validateRepertoire(read("default-en.json"));
  const themes = read("../api/reading-themes.json").celebrations;
  const used = { gifts: {}, closing: {} };
  let sundays = 0;
  for (const year of [2026, 2027]) {
    for (const day of JSON.parse(readFileSync(new URL(`../public/api/calendar/${year}/us.json`, import.meta.url))).days) {
      if (new Date(`${day.date}T00:00:00Z`).getUTCDay() !== 0) continue;
      sundays += 1;
      const { key } = day.events.reduce((highest, event) => (event.rank > highest.rank ? event : highest));
      for (const part of Object.keys(used)) {
        const [[title]] = suggestSongs(repertoire, part, { key, season: day.season, themes: themes[key]?.[day.sunday_cycle], date: day.date });
        used[part][title] = (used[part][title] ?? 0) + 1;
      }
    }
  }
  for (const counts of Object.values(used)) {
    assert.ok(Object.keys(counts).length >= 20, JSON.stringify(counts));
    assert.ok(Math.max(...Object.values(counts)) <= sundays / 8, JSON.stringify(counts));
  }
});

test("celebrations name events that exist in the calendar", () => {
  const keys = new Set();
  for (const year of [2026, 2027]) {
    for (const event of JSON.parse(readFileSync(new URL(`../public/api/calendar/${year}/nz.json`, import.meta.url))).days.flatMap((day) => day.events)) keys.add(event.key);
  }
  for (const name of readdirSync(folder).filter((file) => file.startsWith("default-"))) {
    for (const song of read(name).songs) for (const key of song.celebrations ?? []) assert.ok(keys.has(key), `${name}: ${key}`);
  }
});

test("the JSON schema matches the validator", () => {
  const schema = read("schema.json");
  const song = schema.properties.songs.items;
  assert.equal(schema.properties.format.const, repertoireFormat);
  assert.deepEqual(song.properties.parts.items.enum, songParts);
  assert.deepEqual(song.properties.seasons.items.enum, seasons);
  assert.deepEqual(song.properties.themes.items.enum, themeVocabulary);
  assert.equal(song.properties.language.pattern, "^[a-z]{2,3}$");
  assert.equal(song.additionalProperties, false);
});

test("a spreadsheet becomes a song list", async () => {
  const { songListFromCSV, parseCSV } = await import("../tools/song-list-from-csv.mjs");
  assert.deepEqual(parseCSV('a,"b, ""c"""\r\n1,2\n'), [["a", 'b, "c"'], ["1", "2"]]);
  const csv = "approved,book,number,title,parts,seasons,celebrations,themes,note,language\nyes,ps,442,O Datanglah Imanuel,entrance closing,advent,,Waiting hope,,id\n,ps,1,Not approved,entrance,,,,,\nYES,ps,451,Malam Kudus,communion,CHRISTMAS,Christmas,,Dear to many,\nyes,ps,623,Salve Regina,closing,,,mary,,LA\n";
  const list = songListFromCSV(csv, { id: "kki-test", name: "KKI", language: "id", songbook: ["ps=Puji Syukur=PS"] });
  assert.deepEqual(list.songs, [
    { title: "O Datanglah Imanuel", book: "ps", number: "442", parts: ["entrance", "closing"], seasons: ["ADVENT"], themes: ["waiting", "hope"] },
    { title: "Malam Kudus", book: "ps", number: "451", parts: ["communion"], seasons: ["CHRISTMAS"], celebrations: ["Christmas"], note: "Dear to many" },
    { title: "Salve Regina", book: "ps", number: "623", language: "la", parts: ["closing"], themes: ["mary"] },
  ]);
  assert.throws(() => songListFromCSV("title,parts\nX,psalm\n", { id: "x", name: "X", language: "en" }), /must be one of/);
});

test("songs that share the readings' themes come first, without leaving the season", () => {
  const { repertoire } = validateRepertoire({
    ...base,
    songs: [
      { title: "Praise", parts: ["gifts", "entrance"], themes: ["praise"] },
      { title: "Calling", parts: ["gifts"], themes: ["calling", "service"] },
      { title: "Calling and the Word", parts: ["gifts"], themes: ["calling", "word"], note: "A note of its own" },
      { title: "Ordinary Time", parts: ["entrance"], seasons: ["ORDINARY_TIME"] },
      { title: "Advent", parts: ["entrance"], seasons: ["ADVENT"] },
      { title: "Calling, word, and faith", parts: ["entrance"], themes: ["calling", "word", "faith"] },
    ],
  });
  const day = { key: "OrdSunday2", season: "ORDINARY_TIME", themes: ["calling", "word", "faith"] };
  const describe = (shared) => `Shares ${shared.join(", ")}.`;
  assert.deepEqual(suggestSongs(repertoire, "gifts", day, 5, describe), [
    ["Calling and the Word", "A note of its own"], ["Calling", "Shares calling."], ["Praise", ""],
  ]);
  // Three shared themes outweigh Ordinary Time, but never a great season.
  assert.deepEqual(suggestSongs(repertoire, "entrance", day).map(([title]) => title), ["Calling, word, and faith", "Ordinary Time", "Praise"]);
  assert.deepEqual(suggestSongs(repertoire, "entrance", { ...day, key: "Advent2", season: "ADVENT" }).map(([title]) => title), ["Advent", "Calling, word, and faith", "Praise"]);
});

test("every Sunday and feast of the calendars has themes for its readings", () => {
  const data = read("../api/reading-themes.json");
  assert.deepEqual(data.themes, themeVocabulary);
  assert.deepEqual(Object.keys(english.themes), themeVocabulary);
  for (const [key, cycles] of Object.entries(data.celebrations)) {
    assert.deepEqual(Object.keys(cycles), ["A", "B", "C"], key);
    for (const themes of Object.values(cycles)) {
      assert.ok(themes.length >= 2 && themes.every((theme) => themeVocabulary.includes(theme)), key);
    }
  }
  for (const year of [2026, 2027]) {
    for (const calendar of Object.keys(profiles)) {
      for (const day of JSON.parse(readFileSync(new URL(`../public/api/calendar/${year}/${calendar}.json`, import.meta.url))).days) {
        const sunday = new Date(`${day.date}T00:00:00Z`).getUTCDay() === 0;
        const main = day.events.reduce((best, event) => !best || event.rank > best.rank ? event : best, null);
        const isPlanned = main.rank >= 6 && !planObstacle(day, main);
        if ((sunday && main.readings) || isPlanned) assert.ok(data.celebrations[main.key]?.[day.sunday_cycle], `${calendar} ${day.date} ${main.key}`);
      }
    }
  }
});

test("songs that fit equally well take turns, and better ones stay first", () => {
  const { repertoire } = validateRepertoire({ ...base, songs: [
    { title: "A", parts: ["closing"] }, { title: "B", parts: ["closing"] }, { title: "C", parts: ["closing"] }, { title: "Fits", parts: ["closing"], themes: ["hope"] },
  ] });
  const titles = (date) => suggestSongs(repertoire, "closing", { key: "x", season: "ORDINARY_TIME", themes: ["hope"], date }).map(([title]) => title);
  const weeks = ["2027-01-17", "2027-01-24", "2027-01-31"].map(titles);
  assert.deepEqual(weeks.map(([first]) => first), ["Fits", "Fits", "Fits"]);
  assert.deepEqual(weeks.map(([, second]) => second).sort(), ["A", "B", "C"]);
  assert.deepEqual(titles("2027-01-17"), titles("2027-01-17"));
});

test("a song can be in another language than its list, and a plan can prefer that language", () => {
  const songs = [
    { title: "Gaudete", language: "la", parts: ["entrance"], seasons: ["ADVENT"] },
    { title: "Wake, O Wake", parts: ["entrance"], celebrations: ["Advent3"] },
    { title: "Rorate caeli", language: "la", parts: ["entrance"], seasons: ["ADVENT"], themes: ["waiting"] },
    { title: "Pupuji", language: "su", parts: ["entrance"] },
    { title: "Easter only", language: "la", parts: ["entrance"], seasons: ["EASTER"] },
    { title: "Same language", language: "en", parts: ["closing"] },
    { title: "Any time hymn", parts: ["entrance"] },
  ];
  const { repertoire } = validateRepertoire({ ...base, songs });
  assert.equal(repertoire.songs[5].language, undefined, "the list's own language isn't repeated");
  assert.deepEqual(songLanguages(repertoire), ["en", "la", "su"]);
  assert.equal(songLanguages(null).length, 0);
  const day = { key: "Advent3", season: "ADVENT", themes: ["waiting"] };
  const titles = (options) => suggestSongs(repertoire, "entrance", { ...day, ...options }).map(([title]) => title);
  assert.deepEqual(titles({}), ["Wake, O Wake", "Any time hymn", "Rorate caeli", "Gaudete", "Pupuji"], "the list's language first");
  assert.deepEqual(titles({ language: "la" }), ["Rorate caeli", "Gaudete", "Wake, O Wake", "Pupuji", "Any time hymn"], "Latin first, but never out of season");
  assert.deepEqual(titles({ language: "su" })[0], "Pupuji");
  for (const language of ["latin", "LA", 7, ""]) {
    assert.match(validateRepertoire({ ...base, songs: [{ title: "X", language, parts: ["entrance"] }] }).error, /language code/);
  }
});

test("built-in lists mark songs in another language", () => {
  const latin = (name) => read(name).songs.filter((song) => song.language === "la").map((song) => song.title);
  assert.deepEqual(latin("default-id.json"), ["Salve Regina", "Regina Caeli", "Ave Maria", "Ave Regina Caelorum", "Alma Redemptoris Mater"]);
  assert.deepEqual(latin("default-nl.json"), ["Ubi caritas", "Adoro te devote"]);
});

test("a spreadsheet with semicolons and without songbook titles can be converted", async () => {
  const { songListFromCSV } = await import("../tools/song-list-from-csv.mjs");
  const csv = "Titel;Book;Number;Parts;Language\r\nGroßer Gott, wir loben dich;GL;380;closing;\r\n\"Ubi caritas; et amor\";gl;445;communion;la\r\n";
  const list = songListFromCSV(csv.replace("Titel", "title"), { id: "imported", name: "St. Marien", language: "de" });
  assert.deepEqual(list.songbooks, [{ id: "gl", title: "GL", short: "GL" }]);
  assert.deepEqual(list.songs.map((song) => [song.title, song.book, song.number, song.language]), [
    ["Großer Gott, wir loben dich", "gl", "380", undefined],
    ["Ubi caritas; et amor", "gl", "445", "la"],
  ]);
  assert.ok(validateRepertoire(list).repertoire);
  assert.equal(songLabel(validateRepertoire(list).repertoire.songs[0], list), "Großer Gott, wir loben dich (GL 380)");
});
