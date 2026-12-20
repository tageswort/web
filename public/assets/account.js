import { privacyURL, t, termsURL } from "./i18n.js?v=44";
import { isSynced, markSynced, onStorageChange, readLocal, removeLocal, saveAgain, settingsKey, syncedDocuments, writeLocal } from "./storage.js?v=44";
import { reconcile, sameValue } from "./sync.js?v=44";

const library = "/assets/vendor/supabase-js-2.120.1.js";
const sessionKey = "tageswort.auth";
// Names the account that the documents in this browser belong to.
const ownerKey = "tageswort.account";
const returnKey = "tageswort.account.return";
const providerNames = { google: "Google", apple: "Apple", azure: "Microsoft", github: "GitHub", facebook: "Facebook" };

/** Checks /api/account.json. Anything a browser shouldn't hold turns accounts off. */
export function accountConfig(config) {
  const { url, key } = config ?? {};
  const providers = (config?.providers ?? []).filter((provider) => Object.hasOwn(providerNames, provider));
  if (typeof url !== "string" || typeof key !== "string" || !key || !providers.length) return null;
  let address;
  try {
    address = new URL(url);
  } catch {
    return null;
  }
  const isLocal = ["localhost", "127.0.0.1"].includes(address.hostname);
  if (address.protocol !== "https:" && !isLocal) return null;
  if (isSecretKey(key)) {
    console.error("Accounts are off: /api/account.json holds a secret key. Replace it with the publishable key and revoke the secret.");
    return null;
  }
  return { url: address.origin, host: address.host, key, providers };
}

function isSecretKey(key) {
  if (key.startsWith("sb_secret_")) return true;
  try {
    const payload = key.split(".")[1].replaceAll("-", "+").replaceAll("_", "/");
    return JSON.parse(atob(payload)).role === "service_role";
  } catch {
    return false;
  }
}

function element(tag, text, className = "") {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = className;
  return node;
}

function link(text, url) {
  const anchor = element("a", text);
  anchor.href = url;
  return anchor;
}

function button(text, action, className = "secondary") {
  const control = element("button", text, className);
  control.type = "button";
  control.addEventListener("click", action);
  return control;
}

function loadLibrary() {
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = library;
    script.addEventListener("load", () => resolve(globalThis.supabase));
    script.addEventListener("error", () => {
      script.remove();
      reject(new Error("Unable to load the sign-in library"));
    });
    document.head.append(script);
  });
}

// How often an open page asks whether another device changed something, and how long after it was last used.
const checkEvery = 15 * 1000;
const checkWhileUsed = 10 * 60 * 1000;

export async function initAccount(section) {
  const config = accountConfig(await fetch("/api/account.json").then((response) => response.ok ? response.json() : null).catch(() => null));
  if (!config) return;

  const content = section.querySelector("[data-account-content]");
  const status = section.querySelector("[data-account-status]");
  let connection;
  let client;
  let user;
  let running;
  let runAgain = false;
  let timer;
  let isLeaving = false;
  let lastCheck = 0;
  let lastUse = Date.now();
  // When each document in the account was edited, as this page last saw it.
  const seen = new Map();

  function connect() {
    return connection ??= loadLibrary().then(({ createClient }) => {
      client = createClient(config.url, config.key, {
        auth: { flowType: "pkce", storageKey: sessionKey, persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
      });
      client.auth.onAuthStateChange((event, session) => {
        // The library holds its session lock during this callback, so start requests afterwards.
        setTimeout(() => setUser(session?.user ?? null));
      });
      return client.auth.initialize();
    }).catch((error) => {
      connection = undefined;
      throw error;
    });
  }

  function setUser(next) {
    if (next?.id === user?.id) return;
    user = next;
    isLeaving = false;
    seen.clear();
    showAccount();
    if (!user) return;
    const owner = readLocal(ownerKey, null);
    if (owner && owner !== user.id) clearDocuments({ includeSettings: true });
    writeLocal(ownerKey, user.id);
    sync();
  }

  // The documents as the account is known to hold them since the last sync began.
  const confirmed = new Map();

  function clearDocuments({ includeSettings }) {
    for (const key of syncedDocuments().keys()) {
      if (includeSettings || key !== settingsKey) removeLocal(key);
    }
    markSynced(settingsKey, null);
  }

  /** Progress and plans edited since the account last received them, or that never reached it. */
  function unconfirmed() {
    return [...syncedDocuments()].filter(([key, { value }]) => key !== settingsKey
      && !(confirmed.has(key) && sameValue(confirmed.get(key), value))).map(([key]) => key);
  }

  /** Runs one sync at a time and resolves to whether the account is up to date. */
  function sync() {
    clearTimeout(timer);
    timer = undefined;
    if (!user) return Promise.resolve(false);
    if (running) {
      runAgain = true;
      return running;
    }
    status.textContent = t("account.syncing");
    running = (async () => {
      do {
        runAgain = false;
        await syncOnce(user.id);
      } while (runAgain && user);
      return true;
    })().catch(() => false).then((succeeded) => {
      running = undefined;
      if (user) status.textContent = t(succeeded ? "account.synced" : "account.syncFailed");
      return succeeded;
    });
    return running;
  }

  async function syncOnce(userId) {
    confirmed.clear();
    const savedHere = saveAgain();
    const documents = client.from("user_documents");
    const { data: rows, error } = await documents.select("key,value,modified_at");
    if (error) throw error;
    if (user?.id !== userId) throw new Error("The account changed during sync");
    lastCheck = Date.now();
    for (const { key, modified_at: modified } of rows) seen.set(key, modified);
    const { apply, settle, push } = reconcile(syncedDocuments(), rows.filter(({ key }) => isSynced(key)));
    for (const { key, value, modified_at: modified } of settle) {
      markSynced(key, modified);
      confirmed.set(key, value);
    }
    let applied = true;
    for (const { key, value, modified_at: modified } of apply) {
      if (writeLocal(key, value, { modified, source: "sync" })) confirmed.set(key, value);
      else applied = false;
    }
    if (push.length) await upload(push);
    // The devices match only if this one could save everything, too.
    if (!applied || !savedHere) throw new Error("This browser couldn't save a document");
  }

  async function upload(push) {
    const { data: saved, error: pushError } = await client.from("user_documents")
      .upsert(push, { onConflict: "user_id,key" }).select("key,modified_at");
    if (pushError) throw pushError;
    const sent = new Map(push.map((row) => [row.key, row.value]));
    const current = syncedDocuments();
    for (const { key, modified_at: modified } of saved) {
      confirmed.set(key, sent.get(key));
      seen.set(key, modified);
      // Keep the local time if the reader edited the document during the request.
      if (JSON.stringify(current.get(key)?.value) === JSON.stringify(sent.get(key))) markSynced(key, modified);
    }
    // The server skips a document when another device saved a newer one first.
    if (saved.length < push.length) runAgain = true;
  }

  /**
   * Asks only for the times of the edits, and syncs if another device changed something. Not while
   * someone fills in a form: its text isn't saved yet, and new settings can load the page again.
   */
  async function checkForChanges() {
    const now = Date.now();
    if (!user || running || isLeaving || document.visibilityState !== "visible") return;
    if (now - lastCheck < checkEvery || now - lastUse > checkWhileUsed) return;
    if (document.activeElement?.matches("form :is(input, select, textarea)")) return;
    lastCheck = now;
    const { id } = user;
    const { data: rows, error } = await client.from("user_documents").select("key,modified_at");
    if (error || user?.id !== id || isLeaving) return;
    if (rows.some(({ key, modified_at: modified }) => seen.get(key) !== modified)) sync();
  }

  async function signIn(provider) {
    status.textContent = t("account.connecting");
    for (const control of content.querySelectorAll("button")) control.disabled = true;
    try {
      await connect();
      sessionStorage.setItem(returnKey, location.hash);
      const { error } = await client.auth.signInWithOAuth({
        provider,
        options: { redirectTo: location.origin + location.pathname, ...(provider === "azure" ? { scopes: "email" } : {}) },
      });
      if (error) throw error;
    } catch {
      showAccount();
      status.textContent = t("account.signInFailed");
    }
  }

  async function signOut() {
    isLeaving = true;
    // An edit made during the last upload, here or in another tab, needs one more.
    let synced = await sync();
    for (let attempt = 0; synced && unconfirmed().length && attempt < 3; attempt++) synced = await sync();
    const { error } = await client.auth.signOut({ scope: "local" });
    if (error) {
      isLeaving = false;
      status.textContent = t("account.signOutFailed");
      return;
    }
    clearTimeout(timer);
    timer = undefined;
    setUser(null);
    // Only what the account holds in this very version leaves the browser.
    const pending = new Set(unconfirmed());
    const saved = synced && !pending.size;
    if (synced) {
      for (const key of syncedDocuments().keys()) if (key !== settingsKey && !pending.has(key)) removeLocal(key);
    }
    if (saved) {
      markSynced(settingsKey, null);
      writeLocal(ownerKey, null);
    }
    status.textContent = t(saved ? "account.signedOut" : "account.signedOutPending");
  }

  async function deleteAccount() {
    if (!confirm(t("account.deleteConfirm"))) return;
    isLeaving = true;
    const { error } = await client.rpc("delete_account");
    if (error) {
      isLeaving = false;
      status.textContent = t("account.deleteFailed");
      return;
    }
    // The session no longer exists on the server, so an error here changes nothing.
    await client.auth.signOut({ scope: "local" });
    setUser(null);
    writeLocal(ownerKey, null);
    status.textContent = t("account.deleted");
  }

  function showAccount() {
    status.textContent = "";
    const actions = element("div", "", "actions");
    if (user) {
      const name = user.email || user.user_metadata?.name || providerNames[user.app_metadata?.provider] || user.id;
      actions.append(button(t("account.sync"), sync), button(t("account.signOut"), signOut), button(t("account.delete"), deleteAccount));
      content.replaceChildren(element("p", t("account.signedIn", { name })), actions);
      return;
    }
    actions.append(...config.providers.map((provider) =>
      button(t("account.continue", { provider: providerNames[provider] }), () => signIn(provider))));
    const consent = element("p", `${t("account.consent")} `, "quiet");
    consent.append(link(t("footer.privacy"), privacyURL), " · ", link(t("footer.terms"), termsURL));
    content.replaceChildren(element("p", t("account.intro", { host: config.host }), "quiet"), consent, actions);
  }

  onStorageChange(({ key, source }) => {
    if (source !== "user" || !user || !isSynced(key)) return;
    clearTimeout(timer);
    timer = setTimeout(sync, 1500);
  });
  document.addEventListener("visibilitychange", () => {
    // Fetch other devices' changes on return, and send pending edits when leaving.
    if (document.visibilityState === "visible" || timer) sync();
  });
  window.addEventListener("online", sync);
  // A page that nobody uses stops asking, and asks at once when someone returns to it.
  for (const use of ["focus", "pointerdown", "pointermove", "keydown"]) {
    window.addEventListener(use, () => {
      lastUse = Date.now();
      checkForChanges();
    }, { passive: true });
  }
  // More often than it asks, or a check that comes a moment too early would cost a whole round.
  setInterval(checkForChanges, checkEvery / 5);

  showAccount();
  section.hidden = false;

  const query = new URLSearchParams(location.search);
  const isReturning = query.has("code") || query.has("error");
  if (!isReturning && !readLocal(sessionKey, null)) return;
  const result = await connect().catch((error) => ({ error }));
  if (!isReturning) return;
  for (const name of ["code", "error", "error_code", "error_description"]) query.delete(name);
  const view = readReturnView();
  history.replaceState(null, "", location.pathname + (query.size ? `?${query}` : ""));
  location.hash = view;
  if (result.error) status.textContent = t("account.signInFailed");
}

function readReturnView() {
  const view = sessionStorage.getItem(returnKey) || "#settings";
  sessionStorage.removeItem(returnKey);
  return view;
}
