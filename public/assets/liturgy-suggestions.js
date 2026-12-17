import { formatCitation } from "./citations.js?v=9";
import { locale } from "./i18n.js?v=9";
import { songParts, suggestSongs } from "./repertoire.js?v=9";

// Each locale explains these passages in the same order.
const reflectionPassages = {
  ADVENT: ["Isaiah 40:3–5", "Romans 15:4–6"],
  CHRISTMAS: ["John 1:14", "Galatians 4:4–7"],
  LENT: ["Joel 2:12–13", "Matthew 6:1–6, 16–18"],
  EASTER: ["Romans 6:4", "1 Peter 1:3–5"],
  ORDINARY_TIME: ["James 1:22–25", "Colossians 3:12–17"],
};

const gospelPassages = [
  ["Luke 1:26-38", "Luke 1:38"],
  ["Matthew 2:1-12", "Matthew 2:10–11"],
  ["John 1:35-42", "1 Samuel 3:10"],
  ["John 20:19-31", "John 20:26–29"],
];

export const musicParts = songParts;
export const intentionParts = ["church", "world", "needs", "community"];

/** Music comes from the active song list. The other suggestions come with the language. */
export function liturgySuggestions(season, event, repertoire = null, content = locale.plan) {
  const gospel = gospelPassages.findIndex(([citation]) => event.readings.gospel.includes(citation));
  return {
    reflection: [
      ...(gospel === -1 ? [] : [[formatCitation(gospelPassages[gospel][1]), content.gospels[gospel]]]),
      ...reflectionPassages[season].map((passage, index) => [formatCitation(passage), content.reflections[season][index]]),
    ],
    music: Object.fromEntries(songParts.map((part) => [part, suggestSongs(repertoire, part, { key: event.key, season })])),
    intentions: {
      ...content.intentions,
      church: [[content.church[season], content.churchReason], ...content.intentions.church],
    },
  };
}
