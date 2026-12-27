import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { bookAliases, findBooks, referenceProblems } from "../public/assets/references.js";
import { songIndex, songProblems } from "../public/assets/plan-check.js";
import { validateRepertoire } from "../public/assets/repertoire.js";

const index = JSON.parse(readFileSync(new URL("../public/data/bible-index.json", import.meta.url)));
const books = async (language) => (await import(`../public/assets/locales/${language}.js`)).default.books ?? {};
const otherBooks = async (language) => (await import(`../public/assets/locales/${language}.js`)).default.otherBooks;
const problems = async (language, text) => referenceProblems(text, index, bookAliases(index, await books(language), await otherBooks(language)));

test("the Bible index has the 73 books with their chapters", () => {
  assert.equal(index.format, "tageswort.bible-index/1");
  assert.equal(index.books.length, 73);
  const chapters = Object.fromEntries(index.books.map((book) => [book.name, book.chapters]));
  assert.equal(chapters.John[2], 36);
  assert.equal(chapters.Psalm.length, 150);
  assert.equal(chapters.Psalm[118], 176);
  assert.equal(chapters.Psalm[50], 21, "Psalm 51 with its title, as Catholic Bibles count it");
  assert.equal(chapters.Daniel.length, 14);
  assert.equal(chapters.Daniel[2], 100);
  assert.equal(chapters.Malachi.length, 4);
  assert.equal(chapters.Malachi[2], 24, "Malachi 3:19-24 in Hebrew numbering");
  assert.equal(chapters.Esther.length, 16);
  assert.equal(chapters.Baruch.length, 6);
  assert.equal(chapters.Sirach.length, 51);
  assert.equal(new Set(index.books.map((book) => book.id)).size, 73);
});

test("every book of every language can be found by its name", async () => {
  for (const language of ["de", "en", "es", "fil", "fr", "id", "it", "nl", "pt"]) {
    const names = await books(language);
    const aliases = bookAliases(index, names, await otherBooks(language));
    for (const book of index.books) {
      const found = findBooks(names[book.name] ?? book.name, aliases);
      assert.equal(found[0], book.name, `${language}: ${names[book.name]}`);
    }
  }
});

test("references in each language's usual form pass", async () => {
  const valid = {
    id: ["Yoh 3:16", "Mzm 23:1-6", "Mat 5:1-12a", "Kis 2:1-11", "1 Kor 13:4-13", "Yes 8:23-9:3", "Dan 3:52-90", "Yoh 3:16-18; 4:5-42", "Yud 5", "Mal 3:19-20a", "Ester 14:3"],
    en: ["Jn 3:16", "Ps 51:3-4, 12-13", "Mt 5:1-12a", "Isaiah 8:23-9:3", "Phil 4:4-7", "Phlm 9-10", "Mt 5-7", "Ps 23 (22):1"],
    de: ["Joh 3,16", "Mt 5,1-12.48", "Jes 8,23 – 9,3", "Ps 22 (21),2-3", "1 Kor 13,4-13"],
    fil: ["Juan 3, 16", "Salmo 88, 2-3", "2 Corinto 5, 20 – 6, 2", "1 Mga Cronica 29, 10", "Mt 5:1-12"],
    fr: ["Jn 6, 51-58, 60", "Ps 22 (21), 8-9, 17-18a, 19-20, 22c-24a", "Is 8, 23b – 9, 3", "Si 17, 24-29", "Siracide 3, 2", "Ecclésiaste 1, 2", "Habacuc 1, 2"],
    es: ["Jn 3, 16", "Mt 28, 16-20"],
    it: ["Gv 3,16", "Gv 3, 16", "Mt 5,1-12a", "Sal 23, 1-6"],
    nl: ["Joh. 3, 16", "Mt. 5, 1-12a"],
    pt: ["Jo 3, 16", "Jo 6, 60", "Jó 42, 1-6", "Sl 23, 1-6"],
  };
  for (const [language, references] of Object.entries(valid)) {
    for (const reference of references) assert.deepEqual(await problems(language, reference), [], `${language}: ${reference}`);
  }
});

test("clear mistakes are reported with the book, chapter, and count", async () => {
  assert.deepEqual(await problems("id", "Yoh 3:99"), [{ kind: "verse", book: "John", chapter: 3, verse: 99, count: 36, reference: "Yoh 3:99" }]);
  assert.deepEqual(await problems("en", "Ps 151"), [{ kind: "chapter", book: "Psalm", chapter: 151, count: 150, reference: "Ps 151" }]);
  assert.equal((await problems("en", "Jn 3:99"))[0].book, "John", "the likelier of John and Jonah");
  assert.equal((await problems("de", "Mt 5,1-12.49"))[0].verse, 49);
  assert.equal((await problems("fr", "Is 8, 23b – 9, 30"))[0].chapter, 9);
  assert.deepEqual((await problems("id", "Yoh 3:16; 4:80")).map((problem) => problem.reference), ["4:80"]);
  assert.equal((await problems("en", "Phlm 30"))[0].count, 25);
  assert.deepEqual(await problems("id", "Matiuss 5:1"), [{ kind: "book", reference: "Matiuss 5:1", typed: "Matiuss", suggestion: "Matthew" }]);
});

test("text that isn't a reference is left alone", async () => {
  for (const text of ["Homili singkat tentang kasih", "Kein Bibeltext", "", "12:30 Uhr", "Lied 3"]) {
    assert.deepEqual(await problems("id", text), [], text);
  }
});

test("typed songs are compared with the song list", () => {
  const list = validateRepertoire(JSON.parse(readFileSync(new URL("../public/repertoires/default-id.json", import.meta.url)))).repertoire;
  const songs = songIndex(list);
  assert.equal(songs.name, "Puji Syukur");
  const music = (entrance, gifts, communion, closing) => ({ entrance: { text: entrance }, gifts: { text: gifts }, communion: { text: communion }, closing: { text: closing } });
  assert.deepEqual(songProblems(music("Wahai Saudara (PS 319)", "Highway to Hell", "Malam Kudus (PS 320)", "Lagu lain (PS 700)"), songs), [
    { kind: "outside", part: "gifts", title: "Highway to Hell" },
    { kind: "number", number: "PS 320", listed: "Awalilah Kurbanmu", part: "communion", title: "Malam Kudus (PS 320)" },
  ]);
  assert.deepEqual(songProblems(music("wahai saudara", "PS 319", "", "  "), songs), [{ kind: "twice", part: "gifts", title: "PS 319" }]);
  assert.deepEqual(songProblems(music("", "", "", ""), songs), []);
  assert.equal(songIndex(null).name, "");
});
