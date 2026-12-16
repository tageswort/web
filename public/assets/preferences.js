const settingsKey = "tageswort.settings";
let visitSettings;

export const profiles = {
  nz: { label: "New Zealand", online: "https://universalis.com/nz/mass.htm", publisher: "Universalis New Zealand" },
  de: { label: "Germany", online: "https://schott.erzabtei-beuron.de/", publisher: "Schott" },
  us: { label: "United States", online: "https://bible.usccb.org/daily-bible-reading", publisher: "USCCB" },
  "us-ascension-thursday": { label: "United States · Thursday Ascension", online: "https://bible.usccb.org/daily-bible-reading", publisher: "USCCB" },
};

export function readLocal(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

export function writeLocal(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function browserProfile() {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  if (["Pacific/Auckland", "Pacific/Chatham"].includes(zone)) return "nz";
  if (["Europe/Berlin", "Europe/Busingen"].includes(zone)) return "de";
  try {
    const region = new Intl.Locale(navigator.language).region?.toLowerCase();
    if (Object.hasOwn(profiles, region)) return region;
  } catch {
    // Use the site's default if the browser has no usable locale.
  }
  return "nz";
}

export function settings() {
  if (visitSettings) return visitSettings;
  const saved = readLocal(settingsKey, {});
  return {
    profile: Object.hasOwn(profiles, saved.profile) ? saved.profile : browserProfile(),
    appearance: ["system", "light", "dark"].includes(saved.appearance) ? saved.appearance : "system",
  };
}

export function populateProfiles(select, profile) {
  select.replaceChildren(...Object.entries(profiles).map(([value, item]) =>
    new Option(item.label, value, false, value === profile)));
}

export function initSettings(onChange) {
  const form = document.getElementById("preferences");
  const saved = settings();
  populateProfiles(form.elements.profile, saved.profile);
  form.elements.appearance.value = saved.appearance;
  document.documentElement.dataset.appearance = saved.appearance;
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const next = { profile: form.elements.profile.value, appearance: form.elements.appearance.value };
    visitSettings = next;
    const didSave = writeLocal(settingsKey, next);
    document.documentElement.dataset.appearance = next.appearance;
    onChange(next);
    document.getElementById("settings-status").textContent = didSave
      ? "Saved in this browser." : "Applied for this visit. Browser storage is unavailable.";
  });
}
