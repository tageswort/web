import { readLocal, writeLocal } from "./preferences.js";

const novenaKey = "tageswort.novena.hope";
const rosaryKey = "tageswort.rosary";
const byId = (id) => document.getElementById(id);

const days = [
  ["Beginning again", "Isaiah 43:19", "Lord, help me notice the small beginnings you place before me today. Give me the courage to take one faithful step. Amen."],
  ["Trusting in the dark", "John 1:5", "Jesus, stay close when the way ahead is hard to see. Teach me to hold on to your light. Amen."],
  ["Sharing the burden", "Galatians 6:2", "Lord, open my eyes to someone who is carrying too much. Give me the time and generosity to help. Amen."],
  ["Waiting with patience", "Romans 12:12", "God of hope, keep my heart steady while I wait. Help me stay present and kind in the meantime. Amen."],
  ["Receiving rest", "Matthew 11:28", "Jesus, I bring you all that has made me weary. Let me rest in your care and receive the care of others. Amen."],
  ["Giving thanks", "Psalm 118:24", "Lord, help me receive this day with gratitude. Let me notice a gift I might otherwise have passed by. Amen."],
  ["Making peace", "Matthew 5:9", "God of peace, give me the humility to listen and the courage to repair what I can. Amen."],
  ["Doing good", "Galatians 6:9", "Lord, sustain me in the good I have begun. Give me patience when the work is slow and no one sees it. Amen."],
  ["Passing on hope", "Romans 15:13", "God of hope, let the joy and peace you give me reach someone else today through what I say and do. Amen."],
];

export function initNovena() {
  const stored = readLocal(novenaKey, []);
  const prayed = new Set(Array.isArray(stored) ? stored.filter((day) => Number.isInteger(day) && day >= 0 && day < days.length) : []);
  let selected = days.findIndex((_, day) => !prayed.has(day));
  if (selected === -1) selected = days.length - 1;
  const buttons = days.map((_, day) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = String(day + 1);
    button.addEventListener("click", () => { selected = day; render(); });
    return button;
  });
  byId("novena-days").replaceChildren(...buttons);
  function render() {
    const [title, reference, prayer] = days[selected];
    byId("novena-step").textContent = `Day ${selected + 1} of ${days.length}`;
    byId("novena-title").textContent = title;
    byId("novena-reference").textContent = reference;
    byId("novena-prayer").textContent = prayer;
    byId("novena-progress").textContent = `${prayed.size} of ${days.length} days prayed`;
    byId("novena-complete").textContent = prayed.has(selected) ? "Unmark this day" : "Mark this day prayed";
    byId("novena-reset").hidden = prayed.size !== days.length;
    buttons.forEach((button, day) => {
      button.setAttribute("aria-pressed", String(day === selected));
      button.setAttribute("aria-label", `Day ${day + 1}${prayed.has(day) ? ", prayed" : ""}`);
      button.classList.toggle("complete", prayed.has(day));
    });
  }
  byId("novena-complete").addEventListener("click", () => {
    if (prayed.has(selected)) prayed.delete(selected);
    else prayed.add(selected);
    writeLocal(novenaKey, [...prayed]);
    render();
  });
  byId("novena-reset").addEventListener("click", () => {
    prayed.clear();
    selected = 0;
    writeLocal(novenaKey, []);
    render();
  });
  render();
}

const mysteries = {
  joyful: ["The Annunciation", "The Visitation", "The Nativity", "The Presentation", "The Finding in the Temple"],
  sorrowful: ["The Agony in the Garden", "The Scourging at the Pillar", "The Crowning with Thorns", "The Carrying of the Cross", "The Crucifixion"],
  glorious: ["The Resurrection", "The Ascension", "The Descent of the Holy Spirit", "The Assumption", "The Coronation of Mary"],
  luminous: ["The Baptism in the Jordan", "The Wedding at Cana", "The Proclamation of the Kingdom", "The Transfiguration", "The Institution of the Eucharist"],
};

// Traditional prayer texts. The Rosary page links to the USCCB guide and the Holy See's mysteries.
const prayers = {
  cross: ["Sign of the Cross", "In the name of the Father, and of the Son, and of the Holy Spirit. Amen."],
  creed: ["Apostles’ Creed", "I believe in God, the Father almighty, Creator of heaven and earth; and in Jesus Christ, his only Son, our Lord; who was conceived by the Holy Spirit, born of the Virgin Mary, suffered under Pontius Pilate, was crucified, died, and was buried. He descended into hell; the third day he rose again from the dead. He ascended into heaven and is seated at the right hand of God the Father almighty. From there he shall come to judge the living and the dead. I believe in the Holy Spirit, the holy catholic Church, the communion of saints, the forgiveness of sins, the resurrection of the body, and life everlasting. Amen."],
  father: ["Our Father", "Our Father, who art in heaven, hallowed be thy name. Thy kingdom come, thy will be done, on earth as it is in heaven. Give us this day our daily bread, and forgive us our trespasses, as we forgive those who trespass against us. And lead us not into temptation, but deliver us from evil. Amen."],
  mary: ["Hail Mary", "Hail Mary, full of grace, the Lord is with thee. Blessed art thou among women, and blessed is the fruit of thy womb, Jesus. Holy Mary, Mother of God, pray for us sinners, now and at the hour of our death. Amen."],
  glory: ["Glory Be", "Glory be to the Father, and to the Son, and to the Holy Spirit. As it was in the beginning, is now, and ever shall be, world without end. Amen."],
  queen: ["Hail, Holy Queen", "Hail, holy Queen, mother of mercy, our life, our sweetness, and our hope. To thee do we cry, poor banished children of Eve. To thee do we send up our sighs, mourning and weeping in this valley of tears. Turn then, most gracious advocate, thine eyes of mercy toward us. And after this, our exile, show unto us the blessed fruit of thy womb, Jesus. O clement, O loving, O sweet Virgin Mary."],
  closing: ["Closing prayer", "O God, whose only-begotten Son, by his life, death, and resurrection, has purchased for us the rewards of eternal life, grant, we beseech thee, that while meditating on these mysteries of the most holy Rosary of the Blessed Virgin Mary, we may imitate what they contain and obtain what they promise, through the same Christ our Lord. Amen."],
};

function todayMysteries() {
  return ["glorious", "joyful", "sorrowful", "glorious", "luminous", "sorrowful", "joyful"][new Date().getDay()];
}

function stepsFor(mysterySet) {
  const steps = [
    { prayer: "cross", label: "Opening prayers" },
    { prayer: "creed", label: "Opening prayers" },
    { prayer: "father", label: "Opening prayers" },
    ...["Faith", "Hope", "Charity"].map((label) => ({ prayer: "mary", label })),
    { prayer: "glory", label: "Opening prayers" },
  ];
  mysteries[mysterySet].forEach((mystery, index) => {
    const label = `Decade ${index + 1} of 5`;
    steps.push({ prayer: "father", mystery, label });
    for (let bead = 1; bead <= 10; bead++) steps.push({ prayer: "mary", mystery, label, bead });
    steps.push({ prayer: "glory", mystery, label });
  });
  for (const prayer of ["queen", "closing", "cross"]) steps.push({ prayer, label: "Closing prayers" });
  return steps;
}

export function initRosary() {
  const saved = readLocal(rosaryKey, {});
  let group = Object.hasOwn(mysteries, saved.group) ? saved.group : todayMysteries();
  const progress = saved.progress && typeof saved.progress === "object" ? saved.progress : {};
  const picker = byId("rosary-mysteries");
  const beads = Array.from({ length: 10 }, () => document.createElement("span"));
  byId("rosary-beads").replaceChildren(...beads);
  function currentStep(steps) {
    const index = progress[group];
    return Number.isInteger(index) && index >= 0 && index <= steps.length ? index : 0;
  }
  function render() {
    const steps = stepsFor(group);
    const index = currentStep(steps);
    const step = steps[index];
    picker.value = group;
    const [title, prayer] = step ? prayers[step.prayer] : ["Rosary complete", ""];
    byId("rosary-title").textContent = title;
    byId("rosary-step").textContent = step ? `${step.label}${step.bead ? ` · Bead ${step.bead} of 10` : ""}` : "";
    byId("rosary-mystery").textContent = step?.mystery ?? "";
    byId("rosary-prayer").textContent = prayer;
    byId("rosary-beads").hidden = !step?.bead;
    beads.forEach((bead, i) => {
      bead.classList.toggle("prayed", i + 1 < step?.bead);
      bead.classList.toggle("current", i + 1 === step?.bead);
    });
    byId("rosary-back").disabled = index === 0;
    byId("rosary-next").disabled = !step;
    byId("rosary-next").textContent = index === steps.length - 1 ? "Finish Rosary" : "Next prayer";
    byId("rosary-reset").disabled = index === 0;
  }
  function save() {
    writeLocal(rosaryKey, { group, progress });
    render();
  }
  picker.addEventListener("change", () => { group = picker.value; save(); });
  byId("rosary-today").addEventListener("click", () => { group = todayMysteries(); save(); });
  byId("rosary-back").addEventListener("click", () => {
    progress[group] = Math.max(0, currentStep(stepsFor(group)) - 1);
    save();
  });
  byId("rosary-next").addEventListener("click", () => {
    const steps = stepsFor(group);
    progress[group] = Math.min(steps.length, currentStep(steps) + 1);
    save();
  });
  byId("rosary-reset").addEventListener("click", () => { progress[group] = 0; save(); });
  render();
}
