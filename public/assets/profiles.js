import { language, languages, t } from "./i18n.js?v=54";

const universalis = (calendar) => ({ online: `https://universalis.com/${calendar}/mass.htm`, publisher: "Universalis" });
const schott = { online: "https://schott.erzabtei-beuron.de/", publisher: "Schott" };
const aelf = { online: "https://www.aelf.org/", publisher: "AELF" };
const usccb = { online: "https://bible.usccb.org/daily-bible-reading", publisher: "USCCB" };
const cei = { online: "https://www.chiesacattolica.it/liturgia-del-giorno/", publisher: "CEI" };
const america = (names) => names.split(" ").map((name) => `America/${name}`);

/**
 * Calendar profiles from Verse. The first profile for a country is its default. A variant with
 * other dates for a solemnity shares the news of the calendar named in `news`.
 */
export const profiles = {
  nz: { country: "NZ", ...universalis("nz"), zones: ["Pacific/Auckland", "Pacific/Chatham"] },
  // One time zone covers three language regions, so the reader's language chooses between them.
  ch: { country: "CH", label: "calendar.switzerlandGerman", ...schott, zones: ["Europe/Zurich"], byLanguage: { fr: "ch-fr", it: "ch-it" } },
  "ch-corpus-christi-sunday": { country: "CH", label: "calendar.switzerlandGerman", variant: "calendar.sundayCorpusChristi", news: "ch", ...schott },
  "ch-epiphany-january": { country: "CH", label: "calendar.switzerlandGerman", variant: "calendar.januaryEpiphany", news: "ch", ...schott },
  "ch-fr": { country: "CH", label: "calendar.switzerlandFrench", ...aelf },
  "ch-fr-corpus-christi-sunday": { country: "CH", label: "calendar.switzerlandFrench", variant: "calendar.sundayCorpusChristi", news: "ch-fr", ...aelf },
  "ch-it": { country: "CH", label: "calendar.switzerlandItalian", ...cei },
  de: { country: "DE", ...schott, zones: ["Europe/Berlin", "Europe/Busingen"] },
  us: { country: "US", ...usccb, zones: [...america("New_York Detroit Chicago Denver Boise Phoenix Los_Angeles Anchorage Juneau"), "Pacific/Honolulu"] },
  "us-ascension-thursday": { country: "US", variant: "calendar.thursdayAscension", ...usccb },
  at: { country: "AT", ...schott, zones: ["Europe/Vienna"] },
  au: { country: "AU", ...universalis("australia"), zones: ["Sydney", "Melbourne", "Brisbane", "Perth", "Adelaide", "Hobart", "Darwin", "Broken_Hill", "Lindeman", "Eucla", "Lord_Howe"].map((name) => `Australia/${name}`) },
  be: { country: "BE", ...aelf, zones: ["Europe/Brussels"] },
  br: { country: "BR", online: "https://www.cnbb.org.br/liturgia-diaria/", publisher: "CNBB", zones: america("Sao_Paulo Bahia Fortaleza Recife Maceio Belem Araguaina Manaus Cuiaba Campo_Grande Porto_Velho Boa_Vista Santarem Rio_Branco Noronha") },
  ca: { country: "CA", ...universalis("canada"), zones: america("Toronto Vancouver Edmonton Winnipeg Halifax St_Johns Regina Moncton Glace_Bay Goose_Bay Whitehorse Iqaluit") },
  es: { country: "ES", online: "https://www.conferenciaepiscopal.es/evangelio/", publisher: "Conferencia Episcopal Española", zones: ["Europe/Madrid", "Atlantic/Canary", "Africa/Ceuta"] },
  fr: { country: "FR", ...aelf, zones: ["Europe/Paris"] },
  "gb-england-wales": { country: "GB", label: "calendar.englandWales", ...universalis("europe.england"), zones: ["Europe/London"] },
  ie: { country: "IE", online: "https://www.catholicbishops.ie/readings/", publisher: "Irish Catholic Bishops’ Conference", zones: ["Europe/Dublin"] },
  id: { country: "ID", online: "https://www.imankatolik.or.id/kalender.html", publisher: "Iman Katolik", zones: ["Asia/Jakarta", "Asia/Pontianak", "Asia/Makassar", "Asia/Jayapura"] },
  it: { country: "IT", ...cei, zones: ["Europe/Rome"] },
  mx: { country: "MX", online: "https://www.vaticannews.va/es/evangelio-de-hoy.html", publisher: "Vatican News", zones: america("Mexico_City Monterrey Merida Cancun Chihuahua Ciudad_Juarez Hermosillo Mazatlan Tijuana Matamoros Ojinaga Bahia_Banderas") },
  nl: { country: "NL", online: "https://rkliturgie.nl/", publisher: "Nationale Raad voor Liturgie", zones: ["Europe/Amsterdam"] },
  ph: { country: "PH", ...universalis("philippines"), zones: ["Asia/Manila"] },
  pt: { country: "PT", online: "https://www.liturgia.pt/", publisher: "Secretariado Nacional de Liturgia", zones: ["Europe/Lisbon", "Atlantic/Madeira", "Atlantic/Azores"] },
};

const countryNames = new Intl.DisplayNames([language], { type: "region" });

export function profileLabel(id) {
  const { country, label, variant } = profiles[id];
  const name = label ? t(label) : countryNames.of(country);
  return variant ? `${name} · ${t(variant)}` : name;
}

/** The time zone shows where a reader is, while many keep their browser in US English. */
export function suggestProfile(zone, tags) {
  const ids = Object.keys(profiles);
  const inLanguage = (id) => profiles[id].byLanguage?.[tags[0]?.split("-")[0].toLowerCase()] ?? id;
  const local = ids.find((id) => profiles[id].zones?.includes(zone));
  if (local) return inLanguage(local);
  for (const tag of tags) {
    const [code, ...subtags] = tag.split("-");
    const region = subtags.find((part) => /^[a-z]{2}$/i.test(part))?.toUpperCase();
    const match = region
      ? ids.find((id) => profiles[id].country === region)
      : ids.find((id) => id === code.toLowerCase() && Object.hasOwn(languages, id));
    if (match) return inLanguage(match);
  }
  return Object.hasOwn(profiles, language) ? language : "nz";
}

export function browserProfile() {
  return suggestProfile(Intl.DateTimeFormat().resolvedOptions().timeZone, navigator.languages ?? [navigator.language]);
}
