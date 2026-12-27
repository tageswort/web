import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { editionPassage, passages } from "../public/assets/bible-passages.js";
import { bibleEditions, citationSpans, editionChoices, selectVerses } from "../public/assets/bible-text.js";
import { corrections, hebrewPsalm, lectionaryChapters, lectionaryNumber, mapping, markJoined, verseText } from "../tools/bible-texts.mjs";

const index = JSON.parse(readFileSync(new URL("../public/data/bible-index.json", import.meta.url)));
const codes = Object.fromEntries(index.books.map((book) => [book.name, book.id]));
const spans = (citation) => citationSpans(citation, codes)?.map(({ book, chapter, from, to }) => `${book} ${chapter}:${from}-${to === Infinity ? "end" : to}`);

test("citations become the verses they name", () => {
  assert.deepEqual(spans("Isaiah 8:23-9:3"), ["ISA 8:23-end", "ISA 9:1-3"]);
  assert.deepEqual(spans("Psalm 51:3-4, 12-13, 14 and 17"), ["PSA 51:3-4", "PSA 51:12-13", "PSA 51:14-14", "PSA 51:17-17"]);
  assert.deepEqual(spans("1 Corinthians 5:6b-8"), ["1CO 5:6-8"]);
  assert.deepEqual(spans("Jude 17, 20b-25"), ["JUD 1:17-17", "JUD 1:20-25"]);
  assert.deepEqual(spans("Psalm 42:2, 3; Psalm 43:3, 4"), ["PSA 42:2-2", "PSA 42:3-3", "PSA 43:3-3", "PSA 43:4-4"]);
  assert.deepEqual(spans("John 3:16-18; 4:5"), ["JHN 3:16-18", "JHN 4:5-5"]);
  assert.deepEqual(spans("Psalm 110:1b-e, 2"), ["PSA 110:1-1", "PSA 110:2-2"]);
  assert.deepEqual(spans("Psalm 23"), ["PSA 23:1-end"]);
  assert.equal(spans("Esther C:12, 14-16"), undefined, "lettered chapters stay references");
  assert.equal(spans("Esther 4:17k, 17l-17m"), undefined, "so do the lettered verses of Esther");
});

test("verses are taken only when every one is there", () => {
  const chapters = new Map([["PSA 23", { 1: "a", 2: "b", 3: "c" }], ["ISA 8", { 22: "x", 23: "y" }], ["ISA 9", { 1: "z", 2: "w" }]]);
  assert.deepEqual(selectVerses(citationSpans("Psalm 23:2-3", codes), chapters).map((verse) => verse.text), ["b", "c"]);
  assert.deepEqual(selectVerses(citationSpans("Isaiah 8:23-9:2", codes), chapters).map((verse) => `${verse.chapter}:${verse.verse}`), ["8:23", "9:1", "9:2"]);
  assert.equal(selectVerses(citationSpans("Psalm 23:2-6", codes), chapters), null, "a missing verse means no text rather than part of it");
  // A whole psalm doesn't need a numbered title.
  assert.equal(selectVerses(citationSpans("Psalm 23", codes), new Map([["PSA 23", { 2: "b" }]])).length, 1);
});

test("a verse divided between stanzas is shown once, and only skipped verses leave a gap", () => {
  const shown = (citation, chapters) => selectVerses(citationSpans(citation, codes), new Map(Object.entries(chapters)))
    .map((verse) => `${verse.skipped ? "… " : ""}${verse.verse}`);
  const psalm = Object.fromEntries(Array.from({ length: 13 }, (_, index) => [index + 1, "text"]));
  assert.deepEqual(shown("Psalm 23:1-3a, 3b-4, 5, 6", { "PSA 23": psalm }), ["1", "2", "3", "4", "5", "6"]);
  assert.deepEqual(shown("Psalm 96:1-2, 2-3, 11-12, 13", { "PSA 96": psalm }), ["1", "2", "3", "… 11", "12", "13"]);
  assert.deepEqual(shown("Psalm 29:1-2, 3-4, 3, 9-10", { "PSA 29": psalm }), ["1", "2", "3", "4", "… 9", "10"]);
  // The World English Bible has no Acts 8:37, so nothing was left out between 36 and 38.
  const acts = { 35: "a", 36: "b", 38: "c", 39: "d" };
  assert.deepEqual(shown("Acts 8:35-39", { "ACT 8": acts }), ["35", "36", "38", "39"]);
  assert.deepEqual(shown("Acts 8:35, 38", { "ACT 8": acts }), ["35", "… 38"]);
  // The same chapter and verse number in two books are two verses.
  assert.deepEqual(shown("John 1:7; Luke 1:7", { "JHN 1": psalm, "LUK 1": psalm }), ["7", "… 7"]);
});

test("a verse without words of its own shows the one that holds them", () => {
  const latin = new Map([["PSA 16", { 9: "i", 10: "j and k", 11: "" }]]);
  const shown = (citation) => selectVerses(citationSpans(citation, codes), latin)?.map(({ verse, text, skipped }) => `${skipped ? "… " : ""}${verse} ${text}`);
  assert.deepEqual(shown("Psalm 16:11"), ["10 j and k"]);
  assert.deepEqual(shown("Psalm 16:9-11"), ["9 i", "10 j and k"]);
  assert.deepEqual(shown("Psalm 16:9, 11"), ["9 i", "10 j and k"]);
  const books = new Map([["PSA", new Map([[16, { 10: "j and k" }]])]]);
  markJoined(books, ["PSA 16:11"]);
  assert.deepEqual(books.get("PSA").get(16), { 10: "j and k", 11: "" });
});

test("a citation leads to the verses that hold its words in each edition", () => {
  assert.equal(editionPassage("Sirach 17:20-24", false), "Sirach 17:24-29");
  assert.equal(editionPassage("Sirach 17:20-24", true), "Sirach 17:20-28");
  assert.equal(editionPassage("Judith 13:18-19", false), "Judith 13:18-19");
  assert.equal(editionPassage("Cf. Luke 4:18", true), "Luke 4:18-19");
  assert.equal(editionPassage("John 3:16", true), "John 3:16");
  assert.equal(editionPassage("Sirach 1:1-10", true), null, "nobody has compared this reading yet");
  // The World English Bible has another chapter 5 of Esther, so this one stays a reference there.
  const esther = "Esther 5:1b-2; 7:2b-3";
  assert.equal(citationSpans(editionPassage(esther, false), codes), null);
  for (const [citation, { english, vulgate }] of Object.entries(passages)) {
    for (const passage of [citation === esther ? undefined : citation, english, vulgate]) if (passage) assert.ok(citationSpans(passage, codes), passage);
  }
});

test("each language offers its own translations first", () => {
  assert.deepEqual(editionChoices("en"), { choices: ["web-catholic", "douay-rheims", "vulgate"], preferred: "web-catholic" });
  assert.deepEqual(editionChoices("id"), { choices: ["web-catholic", "douay-rheims", "vulgate"], preferred: "none" });
});

test("the build renumbers verses as the lectionary does", () => {
  const english = mapping({ "MAL 4:1-6": "MAL 3:19-24", "PSA 51:1-19": "PSA 51:3-21", "PSA 51:0": "PSA 51:2" });
  assert.deepEqual(english("MAL", 4, 2), ["MAL", 3, 20]);
  assert.deepEqual(english("PSA", 51, 1), ["PSA", 51, 3]);
  assert.deepEqual(english("JHN", 3, 16), ["JHN", 3, 16]);
  assert.deepEqual(hebrewPsalm(50, 3), [51, 3]);
  assert.deepEqual(hebrewPsalm(9, 22), [10, 1]);
  assert.deepEqual(hebrewPsalm(115, 1), [116, 10]);
  assert.deepEqual(hebrewPsalm(147, 1), [147, 12]);
  assert.deepEqual(lectionaryNumber("S3Y", 1, 29), ["DAN", 3, 52]);
  assert.deepEqual(lectionaryNumber("DAN", 3, 28), ["DAN", 3, 95]);
  assert.deepEqual(lectionaryNumber("SUS", 1, 1), ["DAN", 13, 1]);
  assert.equal(verseText([{ text: "ALEPH", descriptive: true }, "Blessed are the undefiled"]), "Blessed are the undefiled");
  assert.equal(verseText(["[Miserere ", { text: "mei,", poem: 1 }, { noteId: 3 }, " Deus]"]), "Miserere mei, Deus");
});

// The numbers that readers meet in their Bible and in the lectionary, through the whole build.
test("a verse keeps its words when its number changes", () => {
  const edition = (book, chapter, verses) => ({ books: [{ id: book, chapters: [{ chapter: { number: chapter,
    content: Object.entries(verses).map(([number, text]) => ({ type: "verse", number: Number(number), content: [text] })) } }] }] });
  const english = mapping({ "PSA 34:1-22": "PSA 34:2-23", "PSA 46:1-11": "PSA 46:2-12" });
  const built = (...parts) => lectionaryChapters(edition(...parts), english).get(parts[0]).get(parts[1]);
  assert.equal(built("PSA", 46, { 10: "Be still, and know that I am God." })[11], "Be still, and know that I am God.");
  assert.equal(built("PSA", 34, { 18: "The LORD is near" })[19], "The LORD is near");
  assert.equal(built("JHN", 3, { 16: "For God so loved the world" })[16], "For God so loved the world");
});

// John 6:51 has two verses in the Vulgate, and Isaiah 63:19 ends with the first words of chapter 64 in English Bibles.
test("no words are lost where two verses become one", () => {
  const edition = (id, chapters) => ({ books: [{ id, chapters: Object.entries(chapters).map(([number, verses]) => ({ chapter: { number: Number(number),
    content: Object.entries(verses).map(([verse, text]) => ({ type: "verse", number: Number(verse), content: [text] })) } })) }] });
  const latin = mapping({ "JHN 6:51": "JHN 6:51", "JHN 6:52": "JHN 6:51", "JHN 6:53-72": "JHN 6:52-71", "ISA 8:22": "ISA 8:23", "ISA 9:1": "ISA 8:23", "ISA 9:2-21": "ISA 9:1-20",
    "JON 1:17": "JON 2:1", "JON 2:1-10": "JON 2:2-11", ...corrections.vul });
  const john = lectionaryChapters(edition("JHN", { 6: { 51: "I am the living bread", 52: "my flesh for the life of the world", 53: "strove" } }), latin).get("JHN").get(6);
  assert.deepEqual(john, { 51: "I am the living bread my flesh for the life of the world", 52: "strove" });
  const isaiah = lectionaryChapters(edition("ISA", { 8: { 22: "distress" }, 9: { 1: "Zabulon", 2: "a great light" } }), latin).get("ISA");
  assert.deepEqual([isaiah.get(8), isaiah.get(9)], [{ 22: "distress", 23: "Zabulon" }, { 1: "a great light" }]);
  assert.deepEqual(lectionaryChapters(edition("JON", { 2: { 1: "a great fish", 10: "praise", 11: "dry land" } }), latin).get("JON").get(2), { 1: "a great fish", 10: "praise", 11: "dry land" });
  const english = mapping({ "ISA 64:2-12": "ISA 64:1-11", "ESG 1:2": "ESG 1:1b", "ESG 1:19-39": "ESG 1:2-22", ...corrections.eng });
  const advent = lectionaryChapters(edition("ISA", { 63: { 19: "never ruled" }, 64: { 1: "tear the heavens", 2: "brushwood" } }), english).get("ISA");
  assert.deepEqual([advent.get(63), advent.get(64)], [{ 19: "never ruled tear the heavens" }, { 1: "brushwood" }]);
  assert.deepEqual(lectionaryChapters(edition("ESG", { 1: { 2: "a Greek addition", 19: "in those days" } }), english).get("EST").get(1), { 2: "in those days" });
});

// Forms that the site can't read. Anything new on this list needs a look.
const unreadable = ["Esther 4:17k, 17l-17m, 17r-17t", "Esther 5:1b-2; 7:2b-3", "Esther C:12, 14-16, 23-25"];

// The first and last words of readings that an edition counts or divides in its own way, read one by one. A build
// that only finds every number can still show other verses, so these compare the words.
const words = {
  "web-catholic": {
    "Sirach 44:1-15": ["Let us now praise famous men", "The congregation proclaims their praise"],
    "Daniel 3:52, 53, 54, 55, 56": ["“Blessed are you, O Lord, you God of our fathers", "Blessed are you in the firmament of heaven"],
    "Daniel 3:57-59": ["O all you works of the Lord", "O you heavens, bless the Lord"],
    "Daniel 3:68, 69, 70, 71, 72, 73, 74": ["O you dews and storms of snow", "O let the earth bless the Lord"],
    "Daniel 6:12-28": ["Then these men assembled together, and found Daniel", "He delivers and rescues"],
    "2 Corinthians 13:11-13": ["Finally, brothers, rejoice", "The grace of the Lord Jesus Christ"],
    "Sirach 17:20-24": ["However to those who repent he grants a return", "How great is the mercy of the Lord"],
    "Sirach 24:1-4, 12-16": ["Wisdom will praise her own soul", "I took root in a people that was honored"],
    "Sirach 47:2-11": ["As is the fat when it is separated", "The Lord took away his sins"],
    "Sirach 39:6-10": ["If the great Lord wills", "Nations will declare his wisdom"],
    "Isaiah 63:16b-17, 19b; 64:2-7": ["For you are our Father", "But now, LORD, you are our Father"],
  },
  "douay-rheims": {
    "Esther 5:1b-2; 7:2b-3": ["on the third day Esther put on her royal apparel", "my people for which I request"],
    "Sirach 44:1-15": ["Let us now praise men of renown", "the church declare their praise"],
    "Judith 13:18-19": ["And Ozias the prince of the people of Israel, said to her", "Because he hath so magnified thy name"],
    "Psalm 11:4, 5 and 7": ["The Lord is in his holy temple", "For the Lord is just"],
    "Psalm 126:5-6": ["They that sow in tears", "Going they went and wept, casting their seeds. But coming"],
    "Psalm 44:24-25": ["Arise, why sleepest thou", "Why turnest thou"],
    "Psalm 56:12-13": ["In God have I hoped", "In me, O God, are vows to thee"],
    "Sirach 47:2-11": ["And as the fat taken away from the flesh", "The Lord took away his sins"],
    "Sirach 39:6-10": ["For if it shall please the great Lord", "Nations shall declare his wisdom"],
    "1 Thessalonians 4:13-18": ["And we will not have you ignorant", "Wherefore, comfort ye one another"],
    "2 Thessalonians 2:14-17": ["Whereunto also he hath called you", "Exhort your hearts"],
    "Isaiah 45:21-25": ["Tell ye, and come", "In the Lord shall all the seed of Israel"],
    "Job 42:12-17": ["And the Lord blessed the latter end of Job", "And Job lived after these things"],
  },
  vulgate: {
    "Judith 13:18-19": ["Porro Ozias princeps populi", "quia hodie nomen tuum ita magnificavit"],
    "Psalm 11:4, 5 and 7": ["Dominus in templo sancto suo", "Quoniam justus Dominus"],
    "Psalm 16:9-11": ["Propter hoc lætatum est cor meum", "Quoniam non derelinques animam meam"],
    "Psalm 126:5-6": ["Qui seminant in lacrimis", "Euntes ibant et flebant, mittentes semina sua. Venientes"],
    "Sirach 47:2-11": ["Et quasi adeps separatus a carne", "Dominus purgavit peccata ipsius"],
    "1 Thessalonians 4:13-14": ["Nolumus autem vos ignorare", "Si enim credimus"],
    "2 Timothy 4:10": ["Demas enim me reliquit", "Demas enim me reliquit"],
    "John 11:56-57": ["Quærebant ergo Jesum", "Quærebant ergo Jesum"],
  },
};

const calendars = new URL("../public/api/calendar/", import.meta.url);
function bundledCitations() {
  const citations = new Set();
  const walk = (value) => {
    if (Array.isArray(value)) value.forEach(walk);
    else if (value && typeof value === "object") {
      for (const [key, inner] of Object.entries(value)) {
        if (key !== "readings" && key !== "suggested_readings") walk(inner);
        else for (const reading of Object.values(inner ?? {})) {
          for (const text of typeof reading === "string" ? [reading] : Object.values(reading ?? {})) {
            if (typeof text === "string") text.split("|").forEach((part) => citations.add(part.trim()));
          }
        }
      }
    }
  };
  for (const year of readdirSync(calendars)) {
    for (const file of readdirSync(new URL(`${year}/`, calendars)).filter((name) => name.endsWith(".json"))) walk(JSON.parse(readFileSync(new URL(`${year}/${file}`, calendars))));
  }
  assert.ok(citations.size > 1500);
  return citations;
}

test("every citation of the calendars can be read", { skip: !existsSync(calendars) && "export the calendar first" }, () => {
  assert.deepEqual([...bundledCitations()].filter((citation) => !citationSpans(citation, codes)).sort(), unreadable);
});

// These books differ so much between the editions that each reading has to be compared by its words.
test("every reading from Sirach, Tobit, and Judith was compared", { skip: !existsSync(calendars) && "export the calendar first" }, () => {
  assert.deepEqual([...bundledCitations()].filter((citation) => editionPassage(citation, false) === null).sort(), []);
});

for (const edition of Object.keys(bibleEditions)) {
  const folder = new URL(`../public/bible/${edition}/`, import.meta.url);
  const files = new Map();
  const chapterOf = (book, chapter) => {
    const name = `${book}/${chapter}.json`;
    if (!files.has(name)) files.set(name, existsSync(new URL(name, folder)) ? JSON.parse(readFileSync(new URL(name, folder))) : null);
    return files.get(name);
  };
  const versesOf = (citation) => {
    const found = citationSpans(editionPassage(citation, Boolean(bibleEditions[edition].vulgate)), codes);
    return selectVerses(found, new Map(found.map(({ book, chapter }) => [`${book} ${chapter}`, chapterOf(book, chapter)])));
  };
  const skip = !existsSync(folder) && "public/bible isn't built";

  test(`${edition} shows every reading, each verse once`, { skip }, () => {
    const missing = [];
    const repeated = [];
    for (const citation of bundledCitations()) {
      // The Latin editions have one of them after all.
      if (unreadable.includes(citation) && !citationSpans(editionPassage(citation, Boolean(bibleEditions[edition].vulgate)), codes)) continue;
      const verses = versesOf(citation);
      if (!verses) missing.push(citation);
      else if (new Set(verses.map(({ book, chapter, verse }) => `${book} ${chapter}:${verse}`)).size < verses.length) repeated.push(citation);
    }
    assert.deepEqual(missing.sort(), []);
    assert.deepEqual(repeated, []);
  });

  test(`${edition} begins and ends a reading where the lectionary does`, { skip }, () => {
    for (const [citation, [first, last]] of Object.entries(words[edition])) {
      const verses = versesOf(citation);
      const begins = (verse, text) => assert.ok(verse.text.toLowerCase().includes(text.toLowerCase()), `${citation}: expected "${text}", got "${verse.text}"`);
      begins(verses[0], first);
      begins(verses.at(-1), last);
    }
  });
}
