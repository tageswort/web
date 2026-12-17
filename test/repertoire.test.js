import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { repertoireFormat, seasons, songLabel, songParts, suggestSongs, validateRepertoire } from "../public/assets/repertoire.js";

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
  for (const language of ["de", "en", "es", "fr", "id", "it", "nl", "pt"]) {
    const { repertoire } = validateRepertoire(read(`default-${language}.json`));
    for (const season of ["ADVENT", "CHRISTMAS", "LENT", "EASTER", "ORDINARY_TIME"]) {
      for (const part of songParts) {
        assert.ok(suggestSongs(repertoire, part, { key: "none", season }).length, `${language} ${season} ${part}`);
      }
    }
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
  assert.equal(song.additionalProperties, false);
});

test("a spreadsheet becomes a song list", async () => {
  const { songListFromCSV, parseCSV } = await import("../tools/song-list-from-csv.mjs");
  assert.deepEqual(parseCSV('a,"b, ""c"""\r\n1,2\n'), [["a", 'b, "c"'], ["1", "2"]]);
  const csv = "approved,book,number,title,parts,seasons,celebrations,note\nyes,ps,442,O Datanglah Imanuel,entrance closing,advent,,\n,ps,1,Not approved,entrance,,,\nYES,ps,451,Malam Kudus,communion,CHRISTMAS,Christmas,Dear to many\n";
  const list = songListFromCSV(csv, { id: "kki-test", name: "KKI", language: "id", songbook: ["ps=Puji Syukur=PS"] });
  assert.deepEqual(list.songs, [
    { title: "O Datanglah Imanuel", book: "ps", number: "442", parts: ["entrance", "closing"], seasons: ["ADVENT"] },
    { title: "Malam Kudus", book: "ps", number: "451", parts: ["communion"], seasons: ["CHRISTMAS"], celebrations: ["Christmas"], note: "Dear to many" },
  ]);
  assert.throws(() => songListFromCSV("title,parts\nX,psalm\n", { id: "x", name: "X", language: "en" }), /must be one of/);
});
