import { language, t } from "./i18n.js?v=42";
import { prayerLimits, removePrayer, savedPrayers, savePrayer } from "./my-prayers.js?v=42";
import { onStorageChange, prayerPrefix } from "./storage.js?v=42";

function button(text, action, className = "secondary") {
  const control = document.createElement("button");
  control.type = "button";
  control.className = className;
  control.textContent = text;
  control.addEventListener("click", action);
  return control;
}

/** The reader's own prayers in Settings, to add, change, and remove. */
export function initPrayerSettings(section) {
  const list = section.querySelector("[data-prayer-list]");
  const status = section.querySelector("[data-prayer-status]");
  const add = section.querySelector("[data-prayer-add]");
  const form = section.querySelector("form");
  const field = form.elements.prayer;
  // The key of the prayer in the form, or "" for a new one; undefined while the form is closed.
  let editing;

  const itemOf = (key) => [...list.children].find((item) => item.dataset.prayer === key);

  function open(key = "", text = "") {
    close();
    editing = key;
    field.value = text;
    itemOf(key)?.replaceChildren(form);
    form.hidden = false;
    add.hidden = !key;
    status.textContent = "";
    field.focus();
  }

  function close() {
    editing = undefined;
    form.hidden = true;
    list.after(form);
    show();
  }

  function show() {
    // Drawing the list again would move the form and lose the place someone is typing in.
    if (editing !== undefined) return;
    add.hidden = false;
    list.replaceChildren(...savedPrayers(language).map((prayer) => {
      const item = document.createElement("li");
      item.dataset.prayer = prayer.key;
      const text = document.createElement("p");
      text.className = "own-prayer";
      text.textContent = prayer.text;
      if (prayer.language) text.lang = prayer.language;
      const actions = document.createElement("div");
      actions.className = "actions";
      const name = prayer.text.slice(0, 60);
      const edit = button(t("prayers.edit"), () => open(prayer.key, prayer.text));
      const remove = button(t("plan.removeItem"), () => {
        if (!confirm(t("plan.removeItemConfirm", { title: name }))) return;
        status.textContent = "";
        removePrayer(prayer.key);
        show();
        add.focus();
      });
      edit.setAttribute("aria-label", `${t("prayers.edit")} · ${name}`);
      remove.setAttribute("aria-label", `${t("plan.removeItem")} · ${name}`);
      actions.append(edit, remove);
      item.append(text, actions);
      return item;
    }));
    list.hidden = !list.children.length;
  }

  /** Goes back to the prayer that was changed, or to the button for another one. */
  function leave(key) {
    close();
    (itemOf(key)?.querySelector("button") ?? add).focus();
  }

  add.addEventListener("click", () => open());
  form.querySelector("[data-prayer-cancel]").addEventListener("click", () => {
    status.textContent = "";
    leave(editing);
  });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const result = savePrayer(field.value, { language, key: editing || undefined });
    if (["saved", "waiting"].includes(result)) {
      leave(editing);
      // While the browser refuses to store it, the notice at the bottom of the page says so.
      status.textContent = result === "saved" ? t("prayers.kept") : "";
      return;
    }
    status.textContent = result === "empty" ? "" : t(`prayers.${result}`, { count: result === "full" ? prayerLimits.items : prayerLimits.text });
    field.focus();
  });
  onStorageChange(({ key }) => {
    if (key.startsWith(prayerPrefix)) show();
  });
  show();
}
