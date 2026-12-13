// Fontial background worker: playtime tracking, break reminders, updates and the first-run setup guide.
// Once a minute it asks Roblox whether you're in a game (the same "presence" your friends see).

const GAME_KEY = "fontial_play_game";   // { "YYYY-MM-DD": seconds in game }
const STATE_KEY = "fontial_play_state"; // { sessionStart, lastInGame, reminded, lastStatus }
const USER_KEY = "fontial_user";        // { id } written by the content script
const SETTINGS_KEY = "fontial_settings";
const TICK = 1; // minutes

let csrf = "";

const dayKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const get = (keys) => new Promise((r) => chrome.storage.local.get(keys, r));
const set = (obj) => new Promise((r) => chrome.storage.local.set(obj, r));

async function userId() {
  const d = await get([USER_KEY]);
  if (d[USER_KEY] && d[USER_KEY].id) return d[USER_KEY].id;
  const r = await fetch("https://users.roblox.com/v1/users/authenticated", { credentials: "include" });
  if (!r.ok) return null;
  const j = await r.json();
  if (j && j.id) await set({ [USER_KEY]: { id: j.id } });
  return j && j.id;
}

// Roblox POST endpoints want a CSRF token: the first try returns 403 with the token in a header.
async function robloxPost(url, body) {
  for (let i = 0; i < 2; i++) {
    const r = await fetch(url, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json", ...(csrf ? { "X-CSRF-TOKEN": csrf } : {}) },
      body: JSON.stringify(body)
    });
    const t = r.headers.get("x-csrf-token");
    if (r.status === 403 && t) { csrf = t; continue; }
    return r;
  }
  return null;
}

async function myPresence() {
  const id = await userId();
  if (!id) return null;
  const r = await robloxPost("https://presence.roblox.com/v1/presence/users", { userIds: [Number(id)] });
  if (!r || !r.ok) return null;
  const j = await r.json();
  return (j.userPresences || [])[0] || null;
}

async function tick() {
  const all = await get([SETTINGS_KEY, STATE_KEY, GAME_KEY]);
  const s = all[SETTINGS_KEY] || {};
  const pt = s.playtime || { enabled: true, remind: false, remindAfter: 60 };
  if (s.enabled === false || pt.enabled === false) return;

  let presence = null;
  try { presence = await myPresence(); } catch { /* offline or signed out */ }
  const now = Date.now();
  const st = all[STATE_KEY] || {};
  const inGame = !!presence && presence.userPresenceType === 2;
  st.lastStatus = presence ? presence.userPresenceType : -1;
  st.checkedAt = now;

  if (inGame) {
    const games = all[GAME_KEY] || {};
    const k = dayKey();
    games[k] = (games[k] || 0) + TICK * 60;
    // keep five weeks
    for (const d of Object.keys(games).sort().slice(0, -35)) delete games[d];
    if (!st.sessionStart || now - (st.lastInGame || 0) > 3 * 60 * 1000) {
      st.sessionStart = now;
      st.reminded = 0;
    }
    st.lastInGame = now;
    await set({ [GAME_KEY]: games });

    const mins = Math.round((now - st.sessionStart) / 60000);
    const every = Math.max(10, Number(pt.remindAfter) || 60);
    if (pt.remind && mins >= every * ((st.reminded || 0) + 1)) {
      st.reminded = (st.reminded || 0) + 1;
      const h = Math.floor(mins / 60), m = mins % 60;
      chrome.notifications.create(`fontial-break-${now}`, {
        type: "basic",
        iconUrl: "icons/icon128.png",
        title: "Time for a quick break? 🧃",
        message: `You've been playing Roblox for ${h ? `${h}h ` : ""}${m}m. Stretch, drink some water and rest your eyes.`,
        priority: 1
      });
    }
  }
  await set({ [STATE_KEY]: st });
}

function schedule() {
  chrome.alarms.get("fontial-tick", (a) => {
    if (!a) chrome.alarms.create("fontial-tick", { periodInMinutes: TICK, delayInMinutes: 0.1 });
  });
}

// ---------- Updates ----------
// Chrome only auto-updates Web Store extensions. For a "Load unpacked" copy, the little
// "Turn on auto-update" helper on your PC downloads new versions into the Fontial folder.
// Here we notice the new files on disk and reload ourselves, so you don't have to touch anything.
const UPDATE_KEY = "fontial_update"; // { latest, current, checkedAt, notified, auto }
const REMOTE_MANIFEST = "https://raw.githubusercontent.com/Snakes1354/Fontial/HEAD/extension/manifest.json";
const ZIP_URL = "https://github.com/Snakes1354/Fontial/raw/HEAD/fontial-extension.zip";

function newer(a, b) { // is version a newer than b?
  const pa = String(a || "0").split(".").map(Number), pb = String(b || "0").split(".").map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const x = pa[i] || 0, y = pb[i] || 0;
    if (x !== y) return x > y;
  }
  return false;
}

async function readLocal(path) {
  try {
    const r = await fetch(chrome.runtime.getURL(path) + "?t=" + Date.now(), { cache: "no-store" });
    return r.ok ? await r.json() : null;
  } catch { return null; } // missing, or half-written mid-update
}

async function checkDisk() {
  const m = await readLocal("manifest.json");
  const running = chrome.runtime.getManifest().version;
  if (m && m.version && m.version !== running) {
    await set({ fontial_reloaded: { from: running, to: m.version, at: Date.now() } });
    chrome.runtime.reload();
  }
}

async function checkRemote() {
  const current = chrome.runtime.getManifest().version;
  const d = await get([UPDATE_KEY]);
  const u = d[UPDATE_KEY] || {};
  try {
    const r = await fetch(REMOTE_MANIFEST + "?t=" + Date.now(), { cache: "no-store" });
    if (r.ok) { const j = await r.json(); if (j.version) u.latest = j.version; }
  } catch { /* offline */ }
  u.current = current;
  u.checkedAt = Date.now();
  u.auto = await readLocal("update-status.json");
  const autoOn = !!(u.auto && u.auto.auto && Date.now() - Date.parse(u.auto.lastRun) < 26 * 3600 * 1000);
  if (u.latest && newer(u.latest, current) && u.notified !== u.latest && !autoOn) {
    u.notified = u.latest;
    chrome.notifications.create("fontial-update", {
      type: "basic",
      iconUrl: "icons/icon128.png",
      title: `Fontial ${u.latest} is out ✨`,
      message: "Double-click \"Update Fontial\" in your Fontial folder (or \"Turn on auto-update\" so it happens by itself).",
      priority: 1
    });
  }
  await set({ [UPDATE_KEY]: u });
  return u;
}

chrome.notifications.onClicked.addListener((id) => {
  if (id === "fontial-update") chrome.tabs.create({ url: ZIP_URL });
});

chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  if (msg && msg.type === "fontial-check-update") { checkRemote().then(reply); return true; }
});

function scheduleUpdates() {
  chrome.alarms.get("fontial-update-check", (a) => {
    if (!a) chrome.alarms.create("fontial-update-check", { periodInMinutes: 360, delayInMinutes: 1 });
  });
}

chrome.alarms.onAlarm.addListener((a) => {
  if (a.name === "fontial-tick") { checkDisk(); tick(); }
  if (a.name === "fontial-update-check") checkRemote();
});
chrome.runtime.onStartup.addListener(() => { schedule(); scheduleUpdates(); checkRemote(); });
chrome.runtime.onInstalled.addListener((details) => {
  schedule();
  scheduleUpdates();
  if (details.reason === "install") chrome.tabs.create({ url: chrome.runtime.getURL("welcome/welcome.html") });
  if (details.reason === "update" && details.previousVersion !== chrome.runtime.getManifest().version) {
    chrome.notifications.create("fontial-updated", {
      type: "basic",
      iconUrl: "icons/icon128.png",
      title: `Fontial updated to ${chrome.runtime.getManifest().version} 🎉`,
      message: "Your themes and settings were kept. Refresh Roblox to see what's new.",
      priority: 0
    });
  }
});
schedule();
scheduleUpdates();
