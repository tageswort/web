/**
 * Readings that an edition has under other verses than the lectionary cites.
 *
 * Sirach, Tobit, and Judith come down in versions that differ in length and order. English lectionaries count them
 * in one way, the World English Bible follows the Greek, and the Latin Bibles have verses of their own. No rule turns
 * one into the other, so every reading was compared by its words (docs/bible-texts.md): `english` are the verses in the
 * World English Bible, `vulgate` those in the Vulgate and the Douay-Rheims, and a missing one is as cited.
 */
export const passages = {
  "Judith 13:18-19": { vulgate: "Judith 13:23-25" },
  "Judith 13:18bcde, 19": { vulgate: "Judith 13:23-25" },
  "Sirach 2:1-11": { vulgate: "Sirach 2:1-13" },
  "Sirach 2:7-11": { vulgate: "Sirach 2:7-13" },
  "Sirach 3:17-24": { vulgate: "Sirach 3:19-26" },
  "Sirach 4:11-19": { vulgate: "Sirach 4:12-22" },
  "Sirach 5:1-8": { vulgate: "Sirach 5:1-10" },
  "Sirach 6:5-17": {},
  "Sirach 15:1-6": {},
  "Sirach 15:15-20": { vulgate: "Sirach 15:16-21" },
  "Sirach 17:1-15": { vulgate: "Sirach 17:1-13" },
  "Sirach 17:20-24": { english: "Sirach 17:24-29", vulgate: "Sirach 17:20-28" },
  "Sirach 24:1-4, 12-16": { english: "Sirach 24:1-2, 8-12" },
  "Sirach 24:17-22": { vulgate: "Sirach 24:23-31" },
  "Sirach 26:1-4, 13-16": { vulgate: "Sirach 26:1-4, 16-21" },
  "Sirach 27:30-28:7": { vulgate: "Sirach 27:33-28:9" },
  "Sirach 35:1-12": { vulgate: "Sirach 35:1-15" },
  "Sirach 36:1-2a, 5-6, 13-19": { english: "Sirach 36:1-2, 5-6, 11-17" },
  "Sirach 39:6-10": { vulgate: "Sirach 39:8-14" },
  "Sirach 39:6-11": { english: "Sirach 39:6-10", vulgate: "Sirach 39:8-14" },
  "Sirach 39:8-14": { english: "Sirach 39:6-10" },
  "Sirach 42:15-25": { vulgate: "Sirach 42:15-26" },
  "Sirach 44:1-15": {},
  "Sirach 44:1, 9-13": {},
  "Sirach 44:1, 10-15": {},
  "Sirach 47:2-11": { vulgate: "Sirach 47:2-13" },
  "Sirach 48:1-4, 9-11": {},
  "Sirach 48:1-14": { vulgate: "Sirach 48:1-15" },
  "Sirach 51:1-8": { vulgate: "Sirach 51:1-12" },
  "Sirach 51:12cd-20": { vulgate: "Sirach 51:17-28" },
  "Tobit 1:3; 2:1b-8": { vulgate: "Tobit 1:2-3; 2:1-8" },
  "Tobit 2:9-14": { vulgate: "Tobit 2:10-11, 19-22" },
  "Tobit 3:1-11a, 16-17a": { vulgate: "Tobit 3:1-13, 24-25" },
  "Tobit 6:10-11; 7:1, 9-17; 8:4-9a": { english: "Tobit 6:10-11; 7:1, 9-18; 8:4-8", vulgate: "Tobit 6:10-12; 7:1, 9-20; 8:4-10" },
  "Tobit 6:10-11; 7:1bcde, 9-17; 8:4-9a": { english: "Tobit 6:10-11; 7:1, 9-18; 8:4-8", vulgate: "Tobit 6:10-12; 7:1, 9-20; 8:4-10" },
  "Tobit 12:1, 5-15, 20": {},
  "Tobit 12:6-13": {},
  "Tobit 13:2, 3-4a, 4befghn, 7-8": { english: "Tobit 13:2-4, 6", vulgate: "Tobit 13:2-4, 6-8" },
  "Tobit 13:2, 6efgh, 7, 8": { english: "Tobit 13:2, 6" },
  // Here the letters are parts of a Hebrew verse. The World English Bible has the Greek chapter 5, which differs too much.
  "Esther 5:1b-2; 7:2b-3": { vulgate: "Esther 5:1-2; 7:2-3" },
  // The Greek song of the three young men lacks "frost and cold" in this edition.
  "Daniel 3:68, 69, 70, 71, 72, 73, 74": { english: "Daniel 3:68, 70-74" },
  // The Latin editions end these verses earlier, and the last idea of the reading stands in the next one.
  "Psalm 8:2-3a, 4-5, 6-7": { vulgate: "Psalm 8:2-3, 4-5, 6-8" },
  "Psalm 84:3, 4, 5-6, 12": { vulgate: "Psalm 84:3, 4, 5-6, 12-13" },
  "Luke 4:18": { vulgate: "Luke 4:18-19" },
  "Luke 9:43b-45": { vulgate: "Luke 9:44-45" },
  "Romans 5:1-2, 5-8": { vulgate: "Romans 5:1-2, 5-9" },
};

/** The books of which only the readings above are shown. Another one has to be compared first. */
const comparedBooks = /^(?:Judith|Sirach|Tobit) /;

/** The verses of a citation in an edition that follows the Vulgate or not, or null when nobody has compared them. */
export function editionPassage(citation, vulgate) {
  const plain = citation.replace(/^Cf\. /, "");
  if (!Object.hasOwn(passages, plain)) return comparedBooks.test(plain) ? null : citation;
  return passages[plain][vulgate ? "vulgate" : "english"] ?? plain;
}
