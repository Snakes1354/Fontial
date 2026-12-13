// Fontial background worker: playtime tracking, break reminders, day/night theme switching
// and the first-run setup guide.
// Once a minute it asks Roblox whether you're in a game (the same "presence" your friends see).

const GAME_KEY = "fontial_play_game";   // { "YYYY-MM-DD": seconds in game }
const STATE_KEY = "fontial_play_state"; // { sessionStart, lastInGame, reminded, lastStatus }
const USER_KEY = "fontial_user";        // { id } written by the content script
const SETTINGS_KEY = "fontial_settings";
const PROFILES_KEY = "fontial_profiles";      // saved themes: [{ name, look, image? }]
const IMG_KEY = "fontial_bgImage";
const SCHEDULE_KEY = "fontial_schedule_last"; // "day|Theme name" last applied by the schedule
const TICK = 1; // minutes

// Chrome runs this as a service worker; Firefox loads shared/defaults.js first from the manifest.
if (typeof importScripts === "function" && !globalThis.FONTIAL) importScripts("shared/defaults.js");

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

// Day & night themes: when the schedule crosses into the other half of the day (or you pick a
// different theme for the current half), switch to that saved theme once. You can still change
// things by hand in between; the next switch happens at the next boundary.
async function themeTick() {
  const all = await get([SETTINGS_KEY, PROFILES_KEY, SCHEDULE_KEY]);
  const s = all[SETTINGS_KEY];
  const F = globalThis.FONTIAL;
  if (!s || !s.schedule || !s.schedule.enabled || !F) return;
  const slot = F.scheduleSlot(s.schedule);
  const name = s.schedule[slot];
  const marker = `${slot}|${name}`;
  if (!name || all[SCHEDULE_KEY] === marker) return;
  const profile = (Array.isArray(all[PROFILES_KEY]) ? all[PROFILES_KEY] : []).find((p) => p.name === name);
  if (!profile) return;
  const next = F.applyLook(F.merge(F.clone(F.DEFAULTS), s), profile.look);
  const out = { [SETTINGS_KEY]: next, [SCHEDULE_KEY]: marker };
  if (profile.image) out[IMG_KEY] = profile.image;
  await set(out);
}

function schedule() {
  chrome.alarms.get("fontial-tick", (a) => {
    if (!a) chrome.alarms.create("fontial-tick", { periodInMinutes: TICK, delayInMinutes: 0.1 });
  });
}

chrome.alarms.onAlarm.addListener((a) => {
  if (a.name !== "fontial-tick") return;
  themeTick().catch(() => {});
  tick();
});
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && (changes[SETTINGS_KEY] || changes[PROFILES_KEY])) themeTick().catch(() => {});
});
chrome.runtime.onStartup.addListener(schedule);
chrome.runtime.onInstalled.addListener((details) => {
  schedule();
  if (details.reason === "install") chrome.tabs.create({ url: chrome.runtime.getURL("welcome/welcome.html") });
});
schedule();
