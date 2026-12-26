import { language, t } from "./i18n.js?v=46";
import { prayerLimits, removePrayer, savedPrayers, savePrayer } from "./my-prayers.js?v=46";
import { onStorageChange, prayerPrefix } from "./storage.js?v=46";

function button(text, action, className = "secondary") {
  const control = document.createElement("button");
  control.type = "button";
  control.className = className;
  control.textContent = text;
  control.addEventListener("click", action);
  return control;
}

// What is typed but not saved yet, so that it survives when the page loads again, as for another language.
const unfinishedKey = "tageswort.prayer-form";

function readUnfinished() {
  try {
    const { text, opened } = JSON.parse(sessionStorage.getItem(unfinishedKey)) ?? {};
    return typeof text === "string" ? { text, opened: typeof opened?.text === "string" ? opened : null } : null;
  } catch {
    return null;
  }
}

function keepUnfinished(value) {
  try {
    if (value) sessionStorage.setItem(unfinishedKey, JSON.stringify(value));
    else sessionStorage.removeItem(unfinishedKey);
  } catch {
    // Without session storage the text stays on this page only.
  }
}

let isWriting = () => false;
let postponed;

/** Runs an action that would interrupt someone who is writing a prayer, once they have saved or cancelled it. */
export function afterWriting(action) {
  if (isWriting()) postponed = action;
  else action();
}

/** The reader's own prayers in Settings, to add, change, and remove. */
export function initPrayerSettings(section) {
  const list = section.querySelector("[data-prayer-list]");
  const status = section.querySelector("[data-prayer-status]");
  const add = section.querySelector("[data-prayer-add]");
  const form = section.querySelector("form");
  const field = form.elements.prayer;
  // Why a prayer can't be saved stands beside the form, which can be far from the end of the list.
  const problem = form.querySelector("[data-prayer-problem]");
  let isOpen = false;
  // The prayer in the form as it was when it was opened, or null for a new one.
  let opened = null;

  const itemWith = (text) => [...list.children].find((item) => item.firstChild.textContent === text);
  const hasChanges = () => field.value.trim() !== (opened?.text ?? "");
  isWriting = () => isOpen && hasChanges();

  /** Opens the form in place of the prayer, or below the list. No other prayer can be edited then, but removed to make room. */
  function open(prayer = null, text = prayer?.text ?? "") {
    isOpen = true;
    opened = prayer;
    field.value = text;
    itemWith(prayer?.text)?.replaceChildren(form);
    for (const control of list.querySelectorAll("[data-prayer-edit]")) control.disabled = true;
    form.hidden = false;
    add.hidden = true;
    status.textContent = "";
    problem.textContent = "";
  }

  /** Goes back to the prayer that was open, or to the button for another one. */
  function close(text = opened?.text) {
    isOpen = false;
    opened = null;
    keepUnfinished(null);
    form.hidden = true;
    list.after(form);
    show();
    (itemWith(text)?.querySelector("button") ?? add).focus();
    const action = postponed;
    postponed = undefined;
    action?.();
  }

  function show() {
    // Drawing the list again would move the form and lose the place someone is typing in.
    if (isOpen) return;
    add.hidden = false;
    list.replaceChildren(...savedPrayers(language).map((prayer) => {
      const item = document.createElement("li");
      const text = document.createElement("p");
      text.className = "own-prayer";
      text.textContent = prayer.text;
      if (prayer.language) text.lang = prayer.language;
      const actions = document.createElement("div");
      actions.className = "actions";
      const name = prayer.text.slice(0, 60);
      const edit = button(t("prayers.edit"), () => {
        open(prayer);
        field.focus();
      });
      edit.dataset.prayerEdit = "";
      const remove = button(t("plan.removeItem"), () => {
        if (!confirm(t("plan.removeItemConfirm", { title: name }))) return;
        status.textContent = "";
        problem.textContent = "";
        removePrayer(prayer.text);
        // While someone is writing, only this entry goes. The list is drawn again afterwards.
        item.remove();
        show();
        (isOpen ? field : add).focus();
      });
      edit.setAttribute("aria-label", `${t("prayers.edit")} · ${name}`);
      remove.setAttribute("aria-label", `${t("plan.removeItem")} · ${name}`);
      actions.append(edit, remove);
      item.append(text, actions);
      return item;
    }));
    list.hidden = !list.children.length;
  }

  add.addEventListener("click", () => {
    open();
    field.focus();
  });
  field.addEventListener("input", () => keepUnfinished(hasChanges() ? { text: field.value, opened } : null));
  form.querySelector("[data-prayer-cancel]").addEventListener("click", () => {
    status.textContent = "";
    close();
  });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const result = savePrayer(field.value, { language, opened });
    if (["saved", "separate", "waiting"].includes(result)) {
      // While the browser refuses to store it, the notice at the bottom of the page says so.
      status.textContent = result === "waiting" ? "" : t(result === "saved" ? "prayers.kept" : "prayers.separate");
      close(field.value.trim());
      return;
    }
    problem.textContent = result === "empty" ? "" : t(`prayers.${result}`, { count: result === "full" ? prayerLimits.items : prayerLimits.text });
    field.focus();
  });
  onStorageChange(({ key }) => {
    if (key.startsWith(prayerPrefix)) show();
  });
  show();
  const unfinished = readUnfinished();
  if (unfinished) open(unfinished.opened, unfinished.text);
}
