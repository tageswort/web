import { t } from "./i18n.js?v=41";
import { onUnsavedChange, planPrefix, prayerPrefix, saveAgain, unsavedKeys } from "./storage.js?v=41";

const hasPlan = (keys) => keys.some((key) => key.startsWith(planPrefix));
const hasOwnText = (keys) => hasPlan(keys) || keys.some((key) => key.startsWith(prayerPrefix));

/** Tells the reader when an edit isn't saved, for as long as that is so. */
export function initSaveNotice(notice) {
  onUnsavedChange((keys) => {
    if (!keys.length) {
      notice.hidden = true;
      notice.replaceChildren();
      return;
    }
    // The notice is read aloud once, not with every further letter.
    const text = t("save.failed") + (hasPlan(keys) ? ` ${t("save.failedPlan")}` : "");
    if (!notice.hidden && notice.firstChild?.textContent === text) return;
    const message = document.createElement("p");
    message.textContent = text;
    const again = document.createElement("button");
    again.type = "button";
    again.className = "secondary";
    again.textContent = t("save.retry");
    again.addEventListener("click", saveAgain);
    notice.hidden = false;
    notice.replaceChildren(message, again);
  });
  document.addEventListener("visibilitychange", () => { if (unsavedKeys().length) saveAgain(); });
  // What someone wrote is worth the browser's own question before the page closes; a rosary bead isn't.
  window.addEventListener("beforeunload", (event) => {
    if (hasOwnText(unsavedKeys()) && !saveAgain()) event.preventDefault();
  });
}
