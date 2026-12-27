import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";
import { latinTexts, massOrder, ruleNumbers, vestments, withoutAmen } from "../public/assets/mass-order.js";
import { planObstacle } from "../public/assets/liturgy-plan.js";

const assets = new URL("../public/assets/", import.meta.url);
const locales = await Promise.all(readdirSync(new URL("locales/", assets)).map(async (name) => (await import(new URL(`locales/${name}`, assets))).default));

/** Every celebration that can be planned, in every country and year. */
const celebrations = ["2026", "2027"].flatMap((year) => {
  const folder = new URL(`../public/api/calendar/${year}/`, import.meta.url);
  return readdirSync(folder).filter((name) => name.endsWith(".json")).flatMap((name) => JSON.parse(readFileSync(new URL(name, folder), "utf8")).days.flatMap((day) => {
    const event = day.events.reduce((highest, item) => !highest || item.rank > highest.rank ? item : highest, null);
    return event && !planObstacle(day, event) ? [{ key: event.key, season: day.season, date: day.date, calendar: name.replace(".json", "") }] : [];
  }));
});
const parts = (celebration) => Object.values(massOrder(celebration)).slice(1).flat();
const find = (celebration, name) => parts(celebration).find((part) => part.name === name);
const sunday = (key, season = "ORDINARY_TIME", more = {}) => ({ key, season, date: "2027-03-07", ...more });

test("every celebration that can be planned has a colour and all its parts", () => {
  assert.ok(celebrations.length > 1500);
  for (const celebration of celebrations) {
    assert.ok(vestments(celebration.key), celebration.key);
    const names = parts(celebration).map(({ name }) => name);
    assert.equal(new Set(names).size, names.length);
    for (const name of ["greeting", "penitential", "kyrie", "gloria", "collect", "homily", "creed", "gifts", "offerings", "preface", "holy", "eucharisticPrayer", "mystery", "father", "peace", "lamb", "communion", "postcommunion", "blessing", "dismissal"]) {
      assert.ok(names.includes(name), `${celebration.key} ${name}`);
    }
  }
});

test("the vestments follow no. 346", () => {
  const colors = { Advent1: "violet", Advent3: "rose", Christmas: "white", OrdSunday2: "green", Lent1: "violet", Lent4: "rose", StJoseph: "white", PalmSun: "red", Easter: "white", Easter6: "white",
    Pentecost: "red", Trinity: "white", StsPeterPaulAp: "red", AllSaints: "white", ChristKing: "white", ImmaculateConception: "white" };
  for (const [key, color] of Object.entries(colors)) assert.equal(vestments(key), color, key);
  assert.equal(vestments("SomethingNew"), undefined);
  assert.equal(vestments("ImmaculateConception", "es"), "whiteOrBlue");
});

test("the Gloria is left out on the Sundays of Advent and Lent only", () => {
  const without = new Set(celebrations.filter((celebration) => find(celebration, "gloria").state === "notToday").map(({ key }) => key));
  assert.deepEqual([...without].sort(), ["Advent1", "Advent2", "Advent3", "Advent4", "Lent1", "Lent2", "Lent3", "Lent4", "Lent5", "PalmSun"]);
});

test("no Alleluia in Lent, also on a solemnity", () => {
  const rules = (key, season) => find(sunday(key, season), "readers").rules;
  for (const key of ["StJoseph", "StPatrick"]) assert.ok(rules(key, "LENT").includes("lentAcclamation"));
  assert.ok(rules("Annunciation", "EASTER").includes("alleluia"));
  assert.equal(find(sunday("StJoseph", "LENT"), "gloria").state, undefined);
});

test("the sequence belongs to Easter Sunday and Pentecost Day, and is optional on Corpus Christi", () => {
  assert.deepEqual(find(sunday("Easter", "EASTER"), "sequence").rules, ["sequence"]);
  assert.ok(find(sunday("Pentecost", "EASTER", { readingSet: "day" }), "sequence"));
  assert.equal(find(sunday("Pentecost", "EASTER", { readingSet: "vigil" }), "sequence"), undefined);
  assert.equal(find(sunday("CorpusChristi"), "sequence").state, "optional");
  assert.equal(find(sunday("OrdSunday3"), "sequence"), undefined);
});

test("days with rules of their own", () => {
  assert.ok(find(sunday("Christmas", "CHRISTMAS"), "creed").rules.includes("genuflect"));
  assert.ok(find(sunday("OrdSunday3"), "creed").rules.includes("bow"));
  assert.ok(find(sunday("Easter2", "EASTER"), "dismissal").rules.includes("doubleAlleluia"));
  assert.ok(!find(sunday("Easter3", "EASTER"), "dismissal").rules.includes("doubleAlleluia"));
  // The greeting opens the commemoration of the Lord's entrance; after a procession, Mass goes on with the Collect.
  assert.deepEqual(massOrder(sunday("PalmSun", "LENT")).introductory.map(({ name, state }) => [name, state]), [["greeting", undefined], ["palms", undefined],
    ["penitential", "onlySimpleEntrance"], ["kyrie", "afterProcession"], ["gloria", "notToday"], ["collect", undefined]]);
  for (const readingSet of ["vigil", "day"]) assert.ok(find(sunday("Pentecost", "EASTER", { readingSet }), "dismissal").rules.includes("doubleAlleluia"), readingSet);
  // The sprinkling with water is for Sundays; a solemnity on a weekday has the Penitential Act.
  assert.ok(!find({ key: "StJoseph", season: "LENT", date: "2027-03-19" }, "penitential").rules.includes("sprinkling"));
  assert.deepEqual(massOrder(sunday("Lent4", "LENT")).details, []);
  assert.deepEqual(massOrder(sunday("Lent3", "LENT")).details, ["lentDecoration"]);
  assert.deepEqual(massOrder(sunday("Advent2", "ADVENT")).details, ["adventDecoration"]);
  assert.deepEqual(massOrder(sunday("Christmas", "CHRISTMAS")).details, ["genuflect"]);
});

test("every language explains exactly the parts, rules, and colours in use", () => {
  const all = [...celebrations, sunday("Pentecost", "EASTER", { readingSet: "vigil" })];
  const names = new Set(all.flatMap((celebration) => parts(celebration).map(({ name }) => name)));
  const rules = new Set(all.flatMap((celebration) => [...massOrder(celebration).details, ...parts(celebration).flatMap((part) => part.rules)]));
  const sorted = (values) => [...values].sort();
  assert.deepEqual(sorted(Object.keys(ruleNumbers)), sorted([...rules, "vestments"]));
  for (const { code, order } of locales) {
    assert.deepEqual(sorted(Object.keys(order.parts)), sorted(names), code);
    assert.deepEqual(sorted(Object.keys(order.rules)), sorted(rules), code);
    assert.deepEqual(sorted(Object.keys(order.colors)), sorted(new Set(celebrations.map(({ key, calendar }) => vestments(key, calendar)))), code);
    assert.ok(order.number.includes("{n}") && order.vestments.includes("{color}"), code);
  }
});

test("the Our Father at Mass has no Amen, in any language", () => {
  for (const { code, prayers } of locales) {
    if (code === "fr") continue; // French has a link here instead of the words.
    const prayer = withoutAmen(prayers.father[1]);
    assert.notEqual(prayer, prayers.father[1], code);
    assert.doesNotMatch(prayer, /Am[eéi][nm]/, code);
  }
  assert.doesNotMatch(latinTexts.father, /Amen/);
});

// The page and the README promise it: modern translations of the Missal aren't copied.
test("only the Creed and the Our Father have words in a modern language", () => {
  const plan = readFileSync(new URL("liturgy-plan.js", assets), "utf8");
  assert.deepEqual([...plan.matchAll(/locale\.prayers\.(\w+)/g)].map(([, name]) => name).filter((name, index, list) => list.indexOf(name) === index), ["creed", "father"]);
});

// AELF's terms allow its translations only with permission.
test("the French Creed and Our Father are links, and every other prayer has words", () => {
  const linked = locales.flatMap(({ code, prayers }) => Object.entries(prayers)
    .filter(([, [name, words, { source } = {}]]) => {
      assert.ok(name && Boolean(words) !== Boolean(source), code);
      return source;
    })
    .map(([key, [, , { source: [text, url], note }]]) => {
      assert.match(url, /^https:\/\/eglise\.catholique\.fr\//);
      assert.ok(text.includes("eglise.catholique.fr") && note.includes("AELF"));
      return `${code} ${key}`;
    }));
  assert.deepEqual(linked, ["fr creed", "fr father"]);
  assert.doesNotMatch(readFileSync(new URL("locales/fr.js", assets), "utf8"), /que ton nom soit sanctifié|le Père tout-puissant, créateur/i);
});

// ICEL allows its texts on non-commercial websites without a fee if they are exact and carry its notice.
test("the English Creed is the one of the Missal, line by line, with the notice of ICEL", () => {
  const [, words, { note }] = locales.find(({ code }) => code === "en").prayers.creed;
  assert.equal(createHash("sha256").update(words).digest("hex"), "ec1daa9d867a5cf16352ae861422256a3669565c34c62c2447e039ad69074f39");
  assert.deepEqual(note, ["The English translation of the Apostles’ Creed from ", { title: "The Roman Missal" },
    " © 2010, International Commission on English in the Liturgy Corporation. All rights reserved."]);
});

test("a usual Sunday has its parts in this order", () => {
  assert.deepEqual(Object.values(massOrder(sunday("OrdSunday3"))).slice(1).map((section) => section.map(({ name }) => name)), [
    ["greeting", "penitential", "kyrie", "gloria", "collect"],
    ["readers", "homily", "creed"],
    ["intentions"],
    ["gifts", "offerings", "eucharisticPrayer", "preface", "holy", "mystery", "doxology", "father", "peace", "lamb", "communion", "postcommunion"],
    ["announcements", "blessing", "dismissal"],
  ]);
});

// Compared with the text on vatican.va. A changed number has to be looked up there first.
test("each rule names its place in the General Instruction", () => {
  assert.deepEqual(ruleNumbers, {
    greeting: 50, penitential: 51, sprinkling: 51, kyrie: 52, gloria: 53, noGloria: 53, collect: 54, palms: null,
    readers: "57–59", psalm: 61, alleluia: 62, lentAcclamation: 62, passion: null, sequence: 64, optionalSequence: 64,
    homily: 66, homilySunday: 66, creed: "68, 137", bow: 137, genuflect: 137, apostlesCreed: null, baptismalPromises: null,
    intentionsLed: 71, intentionsOrder: 70, intentionsStyle: 71,
    gifts: 73, offerings: "77, 146", preface: "78–79, 148", holy: 79, eucharisticPrayer: 147, prayerChoice: 365, mystery: 151, doxology: "79, 151, 180, 236",
    father: 81, peace: 82, lamb: 83, invitation: 157, communion: 86, communionMinisters: 162, thanksgiving: 88, postcommunion: 89,
    announcements: 90, blessing: 90, lentBlessing: null, overPeople: null, dismissal: 90, doubleAlleluia: null,
    adventDecoration: "305, 313", lentDecoration: "305, 313", vestments: 346,
  });
});

// Compared with the Vatican's Compendium and other published copies. A changed text has to be compared again.
test("the Latin prayers are the ones that were checked", () => {
  const digests = {
    penitential: "5427874532063f14",
    kyrie: "338dbda4151b48cd",
    gloria: "471892d91067bf1b",
    creed: "ee00882533fbbd01",
    offerings: "1837093e1ac1a184",
    holy: "c69128dea3073a4f",
    mystery: "0000568b7af14266",
    father: "996472b4ee9c687a",
    lamb: "1689c4a4379b6c54",
    communion: "f2b4fc01eeee1ec8",
  };
  assert.deepEqual(Object.fromEntries(Object.entries(latinTexts).map(([name, text]) => [name, createHash("sha256").update(text).digest("hex").slice(0, 16)])), digests);
});

test("the prayer over the people is a part of its own on the Sundays of Lent in the United States", () => {
  const concluding = (celebration) => massOrder(celebration).concluding.map(({ name }) => name);
  for (const calendar of ["us", "us-ascension-thursday"]) {
    const lent = celebrations.filter((celebration) => celebration.calendar === calendar && concluding(celebration).includes("overPeople"));
    assert.deepEqual(lent.map(({ key }) => key), ["Lent1", "Lent2", "Lent3", "Lent4", "Lent5", "PalmSun", "Lent1", "Lent2", "Lent3", "Lent4", "Lent5", "PalmSun"], calendar);
    for (const celebration of lent) {
      assert.deepEqual(concluding(celebration), ["announcements", "overPeople", "blessing", "dismissal"]);
      assert.deepEqual(find(celebration, "blessing").rules, ["blessing"]);
    }
  }
  // Elsewhere the local Missal decides, and a solemnity in Lent has no such prayer.
  assert.deepEqual(find(sunday("Lent1", "LENT", { calendar: "nz" }), "blessing").rules, ["blessing", "lentBlessing"]);
  assert.ok(!concluding(sunday("Lent1", "LENT", { calendar: "nz" })).includes("overPeople"));
  assert.ok(!concluding({ key: "StJoseph", season: "LENT", date: "2027-03-19", calendar: "us" }).includes("overPeople"));
});

test("the Eucharistic Prayer goes from the Preface to the great Amen", () => {
  const { eucharist } = massOrder(sunday("OrdSunday3"));
  assert.deepEqual(eucharist.filter(({ within }) => within === "eucharisticPrayer").map(({ name }) => name), ["preface", "holy", "mystery", "doxology"]);
});

test("the two creeds have names of their own in every language", () => {
  for (const { order } of locales) assert.notEqual(order.apostlesCreed, order.niceneCreed);
});
