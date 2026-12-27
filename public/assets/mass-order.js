/**
 * The order of the usual Mass: every part in its place, with the rules that fit the day. The rules are our
 * own summaries of the General Instruction of the Roman Missal, whose numbers stand beside them.
 */

// Summaries without a number follow the rubrics of the Roman Missal itself.
export const ruleNumbers = {
  greeting: 50, penitential: 51, sprinkling: 51, kyrie: 52, gloria: 53, noGloria: 53, collect: 54, palms: null,
  readers: "57–59", psalm: 61, alleluia: 62, lentAcclamation: 62, passion: null, sequence: 64, optionalSequence: 64,
  homily: 66, homilySunday: 66, creed: "68, 137", bow: 137, genuflect: 137, apostlesCreed: null, baptismalPromises: null,
  intentionsLed: 71, intentionsOrder: 70, intentionsStyle: 71,
  gifts: 73, offerings: "77, 146", preface: "78–79, 148", holy: 79, eucharisticPrayer: 147, prayerChoice: 365, mystery: 151, doxology: "79, 151, 180, 236",
  father: 81, peace: 82, lamb: 83, invitation: 157, communion: 86, communionMinisters: 162, thanksgiving: 88, postcommunion: 89,
  announcements: 90, blessing: 90, lentBlessing: null, overPeople: null, dismissal: 90, doubleAlleluia: null,
  adventDecoration: "305, 313", lentDecoration: "305, 313", vestments: 346,
};

/** The people's parts in Latin, as in the Roman Missal. They are free to use, unlike most modern translations. */
export const latinTexts = {
  penitential: "Confiteor Deo omnipotenti et vobis, fratres, quia peccavi nimis cogitatione, verbo, opere et omissione: mea culpa, mea culpa, mea maxima culpa. Ideo precor beatam Mariam semper Virginem, omnes Angelos et Sanctos, et vos, fratres, orare pro me ad Dominum Deum nostrum.",
  kyrie: "Kyrie, eleison. Christe, eleison. Kyrie, eleison.",
  gloria: "Gloria in excelsis Deo et in terra pax hominibus bonae voluntatis. Laudamus te, benedicimus te, adoramus te, glorificamus te, gratias agimus tibi propter magnam gloriam tuam, Domine Deus, Rex caelestis, Deus Pater omnipotens. Domine Fili unigenite, Iesu Christe, Domine Deus, Agnus Dei, Filius Patris, qui tollis peccata mundi, miserere nobis; qui tollis peccata mundi, suscipe deprecationem nostram. Qui sedes ad dexteram Patris, miserere nobis. Quoniam tu solus Sanctus, tu solus Dominus, tu solus Altissimus, Iesu Christe, cum Sancto Spiritu: in gloria Dei Patris. Amen.",
  creed: "Credo in unum Deum, Patrem omnipotentem, factorem caeli et terrae, visibilium omnium et invisibilium. Et in unum Dominum Iesum Christum, Filium Dei unigenitum, et ex Patre natum ante omnia saecula. Deum de Deo, lumen de lumine, Deum verum de Deo vero, genitum, non factum, consubstantialem Patri: per quem omnia facta sunt. Qui propter nos homines et propter nostram salutem descendit de caelis. Et incarnatus est de Spiritu Sancto ex Maria Virgine, et homo factus est. Crucifixus etiam pro nobis sub Pontio Pilato; passus et sepultus est, et resurrexit tertia die, secundum Scripturas, et ascendit in caelum, sedet ad dexteram Patris. Et iterum venturus est cum gloria, iudicare vivos et mortuos, cuius regni non erit finis. Et in Spiritum Sanctum, Dominum et vivificantem: qui ex Patre Filioque procedit. Qui cum Patre et Filio simul adoratur et conglorificatur: qui locutus est per prophetas. Et unam, sanctam, catholicam et apostolicam Ecclesiam. Confiteor unum baptisma in remissionem peccatorum. Et exspecto resurrectionem mortuorum, et vitam venturi saeculi. Amen.",
  offerings: "Suscipiat Dominus sacrificium de manibus tuis ad laudem et gloriam nominis sui, ad utilitatem quoque nostram totiusque Ecclesiae suae sanctae.",
  holy: "Sanctus, Sanctus, Sanctus Dominus Deus Sabaoth. Pleni sunt caeli et terra gloria tua. Hosanna in excelsis. Benedictus qui venit in nomine Domini. Hosanna in excelsis.",
  mystery: "Mortem tuam annuntiamus, Domine, et tuam resurrectionem confitemur, donec venias.",
  father: "Pater noster, qui es in caelis: sanctificetur nomen tuum; adveniat regnum tuum; fiat voluntas tua, sicut in caelo, et in terra. Panem nostrum cotidianum da nobis hodie; et dimitte nobis debita nostra, sicut et nos dimittimus debitoribus nostris; et ne nos inducas in tentationem; sed libera nos a malo.",
  lamb: "Agnus Dei, qui tollis peccata mundi: miserere nobis. Agnus Dei, qui tollis peccata mundi: miserere nobis. Agnus Dei, qui tollis peccata mundi: dona nobis pacem.",
  communion: "Domine, non sum dignus, ut intres sub tectum meum, sed tantum dic verbo et sanabitur anima mea.",
};

const penitentialSunday = /^(Advent|Lent)\d$|^PalmSun$/;
const red = new Set(["PalmSun", "Pentecost", "StsPeterPaulAp", "StJamesPatronSpain"]);
const white = new Set(["MaryMotherOfGod", "Christmas", "Christmas2", "Epiphany", "BaptismLord", "HolyFamily", "StJoseph", "Annunciation",
  "Easter", "Ascension", "Trinity", "CorpusChristi", "SacredHeart", "NativityJohnBaptist", "Assumption", "AllSaints", "ImmaculateConception",
  "ChristKing", "SantoNino", "GuadalupePatronMexico", "StNicholasFlue", "StPatrick",
  "AparecidaPatronBrazil", "HelpChristiansAustralia", "Willibrord", "VerjaardagWijdingKerken"]);

/** The colour of the vestments (General Instruction, no. 346), or nothing for a celebration that isn't known here. */
export function vestments(key, calendar) {
  // The Missal of Spain also allows blue on this day.
  if (key === "ImmaculateConception" && calendar === "es") return "whiteOrBlue";
  if (red.has(key)) return "red";
  if (key === "Advent3" || key === "Lent4") return "rose";
  if (penitentialSunday.test(key)) return "violet";
  if (/^OrdSunday\d+$/.test(key)) return "green";
  return white.has(key) || /^Easter[2-7]$/.test(key) ? "white" : undefined;
}

// Dioceses there say that the prayer over the people is required on the Sundays of Lent. Elsewhere the local Missal decides.
const prayerOverPeople = new Set(["us", "us-ascension-thursday"]);

const isSunday = (date) => new Date(`${date}T00:00:00Z`).getUTCDay() === 0;

/**
 * The parts of a Mass by section. A part has the names of its `rules`, a `state` such as "notToday" if there is
 * one, `advice` when it only explains and isn't a part to print, and `within` when it belongs to the part of that
 * name. `season` and `key` come from the calendar, whose id is `calendar`.
 */
export function massOrder({ key, season, date, calendar, readingSet = "" }) {
  const isPalmSunday = key === "PalmSun";
  const isPenitential = penitentialSunday.test(key);
  const isDay = readingSet !== "vigil";
  const mustHaveSequence = key === "Easter" || (key === "Pentecost" && isDay);
  const part = (name, rules = [name], more = {}) => ({ name, rules, ...more });
  const isLentSunday = isPenitential && season === "LENT";
  const needsPrayer = isLentSunday && prayerOverPeople.has(calendar);
  // The Eucharistic Prayer goes from the Preface to the great Amen (General Instruction, no. 79).
  const inPrayer = (name) => part(name, [name], { within: "eucharisticPrayer" });
  const kneels = key === "Christmas" || key === "Annunciation";
  return {
    // What the whole team should know first. Laetare Sunday and solemnities are exceptions from the rule for Lent.
    details: [...(isPenitential && key !== "Lent4" ? [season === "ADVENT" ? "adventDecoration" : "lentDecoration"] : []), ...(kneels ? ["genuflect"] : [])],
    introductory: [
      part("greeting"),
      ...(isPalmSunday ? [part("palms")] : []),
      part("penitential", ["penitential", ...(isSunday(date) && !isPalmSunday ? ["sprinkling"] : [])], isPalmSunday ? { state: "onlySimpleEntrance" } : {}),
      part("kyrie", ["kyrie"], isPalmSunday ? { state: "afterProcession" } : {}),
      isPenitential ? part("gloria", ["noGloria"], { state: "notToday" }) : part("gloria"),
      part("collect"),
    ],
    word: [
      part("readers", ["readers", "psalm", season === "LENT" ? "lentAcclamation" : "alleluia", ...(isPalmSunday ? ["passion"] : [])], { advice: true }),
      ...(mustHaveSequence ? [part("sequence")] : key === "CorpusChristi" ? [part("sequence", ["optionalSequence"], { state: "optional" })] : []),
      part("homily", ["homily", "homilySunday"]),
      part("creed", ["creed", kneels ? "genuflect" : "bow", "apostlesCreed", ...(key === "Easter" ? ["baptismalPromises"] : [])]),
    ],
    faithful: [part("intentions", ["intentionsLed", "intentionsOrder", "intentionsStyle"], { advice: true })],
    eucharist: [
      part("gifts"), part("offerings"),
      part("eucharisticPrayer", ["eucharisticPrayer", "prayerChoice"]), inPrayer("preface"), inPrayer("holy"), inPrayer("mystery"), inPrayer("doxology"),
      part("father"), part("peace"), part("lamb"), part("communion", ["invitation", "communion", "communionMinisters", "thanksgiving"]), part("postcommunion"),
    ],
    concluding: [
      part("announcements"),
      ...(needsPrayer ? [part("overPeople")] : []),
      part("blessing", ["blessing", ...(isLentSunday && !needsPrayer ? ["lentBlessing"] : [])]),
      part("dismissal", ["dismissal", ...(["Easter", "Easter2", "Pentecost"].includes(key) ? ["doubleAlleluia"] : [])]),
    ],
  };
}

/** The Our Father as it is prayed at Mass: without the Amen, because the priest goes on. */
export function withoutAmen(prayer) {
  return prayer.replace(/\s*Am[eéi][nm]\.$/u, "");
}
