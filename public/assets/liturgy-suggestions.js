import { formatCitation } from "./citations.js?v=40";
import { formatDate, locale, t } from "./i18n.js?v=40";
import { draftDate } from "./intentions.js?v=40";
import { songParts, suggestSongs } from "./repertoire.js?v=40";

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

export function themeNames(themes, names = locale.themes) {
  return themes.map((theme) => names[theme] ?? theme);
}

/** The usual intentions take turns, so that two Sundays in a row don't offer the same ones first. */
function takeTurns(list, date) {
  const turn = (date ? Math.floor(Date.parse(`${date}T00:00:00Z`) / (7 * 86400000)) : 0) % list.length;
  return [...list.slice(turn), ...list.slice(0, turn)];
}

/** Music comes from the active song list. The other suggestions come with the language. */
export function liturgySuggestions(season, event, { repertoire = null, content = locale.plan, themes = [], news = { world: [], needs: [] }, songLanguage, date } = {}) {
  // News drafts follow the usual intention, which stays the default, each with its reason and a link to the report.
  const fromNews = (list) => list.map(({ text, source }) => [text, [t("plan.newsReason", { outlet: source.outlet }),
    source.generated && t("plan.newsDate", { date: formatDate(draftDate(source.generated)) })].filter(Boolean).join(" "), source]);
  const describe = (shared) => t("plan.themesMatch", { themes: themeNames(shared).join(", ") });
  const world = takeTurns(content.intentions.world, date);
  const needs = takeTurns(content.intentions.needs, date);
  const gospel = gospelPassages.findIndex(([citation]) => event.readings.gospel.includes(citation));
  return {
    reflection: [
      ...(gospel === -1 ? [] : [[formatCitation(gospelPassages[gospel][1]), content.gospels[gospel]]]),
      ...reflectionPassages[season].map((passage, index) => [formatCitation(passage), content.reflections[season][index]]),
    ],
    music: Object.fromEntries(songParts.map((part) => [part, suggestSongs(repertoire, part, { key: event.key, season, themes, language: songLanguage, date }, 5, describe)])),
    intentions: {
      ...content.intentions,
      // The prayer for the Church follows the readings. The one of the season comes next.
      church: [...themes.map((theme) => [content.themed[theme], describe([theme])]), [content.church[season], content.churchReason], ...content.intentions.church],
      world: [world[0], ...fromNews(news.world), ...world.slice(1)],
      needs: [needs[0], ...fromNews(news.needs), ...needs.slice(1)],
      community: takeTurns(content.intentions.community, date),
    },
  };
}
