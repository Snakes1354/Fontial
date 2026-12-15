(() => {
  const F = globalThis.FONTIAL;
  let S = F.clone(F.DEFAULTS);
  let detected = [];
  let profiles = [];
  let saveTimer = null;
  let undoStack = [];

  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];

  function status(msg) {
    const el = $("#statusText");
    el.textContent = msg;
    $("#status").classList.add("flash");
    clearTimeout(status.t);
    status.t = setTimeout(() => { el.textContent = "Changes apply instantly"; $("#status").classList.remove("flash"); }, 1800);
  }

  // ---------- layout: each heading and the settings under it become one card ----------
  for (const pane of $$(".pane")) {
    const kids = [...pane.children];
    let card = null;
    for (const k of kids) {
      if (k.tagName === "H3" || !card) {
        card = document.createElement("div");
        card.className = "card";
        k.before(card);
      }
      card.appendChild(k);
    }
  }

  function save(now) {
    clearTimeout(saveTimer);
    const run = () => { saveTimer = null; return F.save(S).then(() => status("Saved ✓")); };
    if (now) run(); else saveTimer = setTimeout(run, 120);
  }

  // ---------- tabs ----------
  $$(".tab").forEach((t) => t.addEventListener("click", () => {
    $$(".tab").forEach((x) => x.classList.toggle("active", x === t));
    $$(".pane").forEach((p) => p.classList.toggle("active", p.dataset.pane === t.dataset.tab));
    document.querySelector("main").scrollTop = 0;
  }));

  // ---------- fonts ----------
  const fontSelect = $("#fontSelect");
  for (const [value, label] of F.FONTS) {
    const o = document.createElement("option");
    o.value = value;
    o.textContent = label;
    if (value) o.style.fontFamily = value;
    fontSelect.appendChild(o);
  }

  // ---------- generic binding ----------
  const inputs = $$("[data-path]");

  function render() {
    for (const el of inputs) {
      const v = F.getPath(S, el.dataset.path);
      if (el.type === "checkbox") el.checked = !!v;
      else if (document.activeElement !== el) el.value = v ?? "";
    }
    $$("output[data-for]").forEach((o) => (o.textContent = F.getPath(S, o.dataset.for)));
    for (const r of $$('input[type="range"]')) {
      const min = Number(r.min) || 0, max = Number(r.max) || 100;
      r.style.setProperty("--p", `${((Number(r.value) - min) / (max - min)) * 100}%`);
    }
    $$("[data-show]").forEach((g) => {
      const [path, val] = g.dataset.show.split("=");
      g.hidden = String(F.getPath(S, path)) !== val;
    });
    $$("[data-hide]").forEach((g) => {
      const [path, val] = g.dataset.hide.split("=");
      g.hidden = String(F.getPath(S, path)) === val;
    });
    // keep the popup's own controls readable when the accent is very light (e.g. white for glass)
    let ui = /^#[0-9a-f]{6}$/i.test(S.accent) ? S.accent : "#00a2ff";
    const n = parseInt(ui.slice(1), 16);
    const lum = (0.2126 * (n >> 16 & 255) + 0.7152 * (n >> 8 & 255) + 0.0722 * (n & 255)) / 255;
    if (lum > 0.75) ui = "#4f8cff";
    document.documentElement.style.setProperty("--accent", ui);
    renderSections();
    renderPins();
    renderPlay();
    renderWalls();
    renderAlerts();
    renderHero();
    $("#streamerChip").classList.toggle("on", !!S.streamer.enabled);
  }

  for (const el of inputs) {
    const ev = el.type === "checkbox" || el.tagName === "SELECT" || el.type === "color" ? "change" : "input";
    el.addEventListener(ev, () => {
      let v = el.type === "checkbox" ? el.checked : el.value;
      if (el.type === "range" || el.dataset.number) v = Number(v);
      F.setPath(S, el.dataset.path, v);
      render();
      save();
    });
    // colour pickers: live update while dragging
    if (el.type === "color") el.addEventListener("input", () => { F.setPath(S, el.dataset.path, el.value); save(); });
  }

  // ---------- presets ----------
  const presetsEl = $("#presets");
  for (const [name, p] of Object.entries(F.PRESETS)) {
    const b = document.createElement("button");
    b.className = "preset";
    const sw = document.createElement("span");
    sw.className = "sw";
    const bg = p.bg || {};
    sw.style.background = bg.type === "gradient"
      ? `linear-gradient(${bg.gradAngle || 135}deg, ${bg.gradFrom}, ${bg.gradTo})`
      : bg.type === "color" ? bg.color : "#e3e5ea";
    const dot = document.createElement("span");
    dot.className = "dot";
    dot.style.background = p.accent || "#00a2ff";
    sw.appendChild(dot);
    const nm = document.createElement("span");
    nm.className = "nm";
    nm.textContent = name;
    b.append(sw, nm);
    b.addEventListener("click", () => {
      remember();
      S = F.applyLook(S, F.presetLook(name));
      render();
      save(true);
      status(`Applied “${name}”`);
    });
    presetsEl.appendChild(b);
  }

  // ---------- sections ----------
  function sectionModel() {
    const keys = detected.slice();
    for (const k of [...(S.sections.order || []), ...S.sections.hidden]) if (!keys.includes(k)) keys.push(k);
    const ord = S.sections.order || [];
    return keys
      .map((k, i) => ({ key: k, o: ord.includes(k) ? ord.indexOf(k) : 1000 + i, missing: !detected.includes(k) }))
      .sort((a, b) => a.o - b.o);
  }

  const friendsRe = /^(friends|connections)\b/i;
  const hiddenKey = (k) => S.sections.hidden.includes(k) || (S.layout.hideFriends && friendsRe.test(k));

  function renderSections() {
    const list = $("#sectionList");
    const model = sectionModel();
    $("#sectionEmpty").hidden = model.length > 0;
    list.replaceChildren(...model.map((s, i) => {
      const li = document.createElement("li");
      li.classList.toggle("off", hiddenKey(s.key));
      li.classList.toggle("missing", s.missing);
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.checked = !hiddenKey(s.key);
      cb.title = "Show this row";
      cb.addEventListener("change", () => {
        if (cb.checked) {
          S.sections.hidden = S.sections.hidden.filter((k) => k !== s.key);
          if (friendsRe.test(s.key)) S.layout.hideFriends = false;
        } else if (!S.sections.hidden.includes(s.key)) {
          S.sections.hidden.push(s.key);
        }
        render(); save(true);
      });
      const nm = document.createElement("span");
      nm.className = "nm";
      nm.textContent = s.key;
      nm.title = s.key;
      const up = document.createElement("button");
      up.textContent = "▲"; up.title = "Move up"; up.disabled = i === 0;
      const down = document.createElement("button");
      down.textContent = "▼"; down.title = "Move down"; down.disabled = i === model.length - 1;
      const move = (d) => {
        const keys = model.map((m) => m.key);
        [keys[i], keys[i + d]] = [keys[i + d], keys[i]];
        S.sections.order = keys;
        render(); save(true);
      };
      up.addEventListener("click", () => move(-1));
      down.addEventListener("click", () => move(1));
      li.append(cb, nm, up, down);
      return li;
    }));
  }

  $("#resetLayout").addEventListener("click", () => {
    S.sections.order = [];
    S.sections.hidden = [];
    S.layout.hideFriends = false;
    render(); save(true);
  });

  // ---------- undo theme changes ----------
  // Presets, Surprise me, saved themes and share codes replace your whole look in one click,
  // so remember the look before each of them and let the user step back.
  const UNDO_KEY = "fontial_undo";
  const UNDO_MAX = 15;

  function renderUndo() {
    const b = $("#undoBtn");
    b.disabled = undoStack.length === 0;
    b.title = undoStack.length ? `Go back to your previous theme (Ctrl+Z) · ${undoStack.length} step${undoStack.length === 1 ? "" : "s"}` : "Nothing to undo yet";
  }

  // withImage: also keep the uploaded background, for changes that replace it (saved themes)
  async function remember(withImage) {
    const entry = { look: F.lookOf(S) };
    if (withImage) entry.image = (await F.storageGet([F.IMG_KEY]))[F.IMG_KEY] || "";
    undoStack = undoStack.concat(entry).slice(-UNDO_MAX);
    renderUndo();
    F.storageSet({ [UNDO_KEY]: undoStack });
  }

  async function undo() {
    const entry = undoStack[undoStack.length - 1];
    if (!entry) { status("Nothing to undo"); return; }
    undoStack = undoStack.slice(0, -1);
    S = F.applyLook(S, entry.look);
    if (typeof entry.image === "string") {
      await F.storageSet({ [F.IMG_KEY]: entry.image });
      showThumb(entry.image);
    }
    render(); save(true);
    renderUndo();
    F.storageSet({ [UNDO_KEY]: undoStack });
    status("↶ Back to your previous theme");
  }

  $("#undoBtn").addEventListener("click", undo);
  document.addEventListener("keydown", (e) => {
    if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey || e.key.toLowerCase() !== "z") return;
    const t = e.target;
    if (t && (t.tagName === "TEXTAREA" || (t.tagName === "INPUT" && /^(text|url|search|number)$/.test(t.type)))) return; // keep normal text undo
    e.preventDefault();
    undo();
  });

  // ---------- surprise me ----------
  $("#surpriseBtn").addEventListener("click", () => {
    remember();
    S = F.applyLook(S, F.surpriseLook());
    render(); save(true);
    status("🎲 New random theme. Click again for another!");
  });

  // ---------- playtime chart ----------
  let play = { game: {}, web: {} };
  const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const fmt = (sec) => { const m = Math.round(sec / 60); return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`; };
  function renderPlay() {
    const chart = $("#playChart");
    if (!chart) return;
    const days = [];
    for (let i = 6; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); days.push(d); }
    const vals = days.map((d) => play.game[dayKey(d)] || 0);
    const max = Math.max(1800, ...vals);
    chart.replaceChildren(...days.map((d, i) => {
      const bar = document.createElement("div");
      bar.className = "bar" + (i === 6 ? " today" : "");
      const val = document.createElement("span");
      val.className = "val";
      val.textContent = vals[i] ? fmt(vals[i]) : "";
      const fill = document.createElement("div");
      fill.className = "fill";
      fill.style.height = `${Math.round((vals[i] / max) * 60)}px`;
      const lbl = document.createElement("span");
      lbl.className = "lbl";
      lbl.textContent = i === 6 ? "Today" : d.toLocaleDateString(undefined, { weekday: "short" });
      bar.append(val, fill, lbl);
      return bar;
    }));
    const week = vals.reduce((a, b) => a + b, 0);
    const web = days.reduce((a, d) => a + (play.web[dayKey(d)] || 0), 0);
    $("#playSummary").textContent = `This week: ${fmt(week)} in games · ${fmt(web)} browsing roblox.com.`;
  }

  // ---------- Updates ----------
  const ver = (v) => "v" + (v || "?");
  function newerV(a, b) {
    const pa = String(a || "0").split(".").map(Number), pb = String(b || "0").split(".").map(Number);
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) { if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0); }
    return false;
  }
  function showUpdate(u) {
    u = u || {};
    const cur = chrome.runtime.getManifest().version;
    $("#updCurrent").textContent = ver(cur);
    $("#updLatest").textContent = u.latest ? ver(u.latest) : "couldn't check";
    const msg = $("#updMsg");
    const hasNew = u.latest && newerV(u.latest, cur);
    if (hasNew) msg.innerHTML = '<span class="new">A new version is ready.</span> Double-click <b>Update Fontial</b> in your Fontial folder.';
    else if (u.latest) msg.innerHTML = '<span class="good">You\'re up to date ✓</span>';
    else msg.textContent = "Couldn't reach GitHub. Are you online?";
    const tab = document.querySelector('.tab[data-tab="more"]');
    if (tab) tab.classList.toggle("has-update", !!hasNew);
    const a = u.auto;
    const autoEl = $("#updAuto");
    if (a && a.auto && a.lastRun) {
      const hrs = Math.round((Date.now() - Date.parse(a.lastRun)) / 3600000);
      autoEl.innerHTML = '<b>Auto-update:</b> on (last checked ' + (hrs < 1 ? "under an hour" : hrs + "h") + " ago)";
    } else if (a && a.lastRun) {
      autoEl.innerHTML = "<b>Auto-update:</b> off (last updated by hand)";
    } else {
      autoEl.innerHTML = "<b>Auto-update:</b> off. See below to turn it on.";
    }
  }
  chrome.storage.local.get("fontial_update", (d) => showUpdate(d.fontial_update));
  const runCheck = () => {
    $("#updMsg").textContent = "Checking…";
    chrome.runtime.sendMessage({ type: "fontial-check-update" }, (u) => { void chrome.runtime.lastError; showUpdate(u); });
  };
  $("#updCheck").addEventListener("click", runCheck);
  chrome.storage.local.get("fontial_update", (d) => {
    const u = d.fontial_update;
    if (!u || !u.checkedAt || Date.now() - u.checkedAt > 30 * 60 * 1000) runCheck();
  });

  $("#copyDebug").addEventListener("click", async () => {
    const d = await F.storageGet(["fontial_debug"]);
    const look = F.lookOf(S);
    const text = JSON.stringify({ page: d.fontial_debug || "Open roblox.com/home first", settings: { glass: look.glass, bg: { type: look.bg.type, animate: look.bg.animate }, effects: look.effects, layout: look.layout, scope: look.scope } }, null, 1);
    try { await navigator.clipboard.writeText(text); status("Debug info copied ✓"); }
    catch { status("Couldn't copy, sorry"); }
  });

  $("#openGuide").addEventListener("click", () => chrome.tabs.create({ url: chrome.runtime.getURL("welcome/welcome.html") }));

  // ---------- streamer chip ----------
  $("#streamerChip").addEventListener("click", () => {
    S.streamer.enabled = !S.streamer.enabled;
    render(); save(true);
    status(S.streamer.enabled ? "Streamer mode on" : "Streamer mode off");
  });

  // ---------- pinned games ----------
  function renderPins() {
    const list = S.pins.list || [];
    $("#pinEmpty").hidden = list.length > 0;
    $("#pinList").replaceChildren(...list.map((p, i) => {
      const li = document.createElement("li");
      const th = document.createElement("span");
      th.className = "pin-thumb";
      if (p.thumb && /^https:\/\//.test(p.thumb)) th.style.backgroundImage = `url("${p.thumb.replace(/["\\]/g, encodeURIComponent)}")`;
      else th.textContent = (p.name || "?").charAt(0).toUpperCase();
      const nm = document.createElement("span");
      nm.className = "nm";
      nm.textContent = p.name;
      nm.title = p.name;
      const mk = (txt, title, fn, disabled) => {
        const b = document.createElement("button");
        b.textContent = txt; b.title = title; b.disabled = !!disabled;
        b.addEventListener("click", fn);
        return b;
      };
      const move = (d) => () => {
        const l = list.slice();
        [l[i], l[i + d]] = [l[i + d], l[i]];
        S.pins.list = l; render(); save(true);
      };
      li.append(th, nm,
        mk("▲", "Move up", move(-1), i === 0),
        mk("▼", "Move down", move(1), i === list.length - 1),
        mk("✕", "Unpin", () => { S.pins.list = list.filter((_, j) => j !== i); render(); save(true); }));
      return li;
    }));
  }

  // ---------- wallpapers ----------
  const wallGrid = $("#wallGrid");
  for (const [id, label] of F.WALLPAPERS) {
    const b = document.createElement("button");
    b.className = "wall";
    b.dataset.wall = id;
    b.title = label;
    const img = document.createElement("img");
    img.src = `../wallpapers/${id}.svg`;
    img.alt = "";
    img.loading = "lazy";
    const nm = document.createElement("span");
    nm.textContent = label;
    b.append(img, nm);
    b.addEventListener("click", () => {
      remember();
      S.bg.type = "wallpaper";
      S.bg.wallpaper = id;
      render();
      save(true);
      status(`Wallpaper: ${label}`);
    });
    wallGrid.appendChild(b);
  }
  function renderWalls() {
    for (const b of wallGrid.children) b.classList.toggle("on", S.bg.type === "wallpaper" && S.bg.wallpaper === b.dataset.wall);
  }

  // ---------- recently played ----------
  const fmtTime = (sec) => { const m = Math.round((sec || 0) / 60); const h = Math.floor(m / 60); return h ? `${h}h ${m % 60}m` : `${m}m`; };
  function renderRecentList(list) {
    list = (Array.isArray(list) ? list : []).slice().sort((a, b) => (b.last || 0) - (a.last || 0));
    $("#recentEmpty").hidden = list.length > 0;
    $("#recentList").replaceChildren(...list.slice(0, 8).map((g) => {
      const li = document.createElement("li");
      const nm = document.createElement("span");
      nm.className = "nm";
      nm.textContent = g.name || `Game ${g.placeId}`;
      nm.title = nm.textContent;
      const t = document.createElement("span");
      t.className = "recent-time";
      t.textContent = fmtTime(g.seconds);
      li.append(nm, t);
      return li;
    }));
  }
  chrome.storage.local.get("fontial_recent", (d) => renderRecentList(d.fontial_recent));
  chrome.storage.onChanged.addListener((ch, area) => { if (area === "local" && ch.fontial_recent) renderRecentList(ch.fontial_recent.newValue); });
  $("#recentClear").addEventListener("click", () => {
    if (!confirm("Clear your recently played list?")) return;
    chrome.storage.local.set({ fontial_recent: [] });
    status("History cleared");
  });

  // ---------- friend alerts ----------
  const MAX_ALERTS = 30;
  let myFriends = null; // [{ id, name }]
  let friendsLoading = false;
  function renderAlerts() {
    const list = S.friendAlerts.list || [];
    $("#alertEmpty").hidden = list.length > 0;
    $("#alertList").replaceChildren(...list.map((f) => {
      const li = document.createElement("li");
      const nm = document.createElement("span");
      nm.className = "nm";
      nm.textContent = f.name || `User ${f.id}`;
      const rm = document.createElement("button");
      rm.textContent = "✕";
      rm.title = "Stop alerts for this friend";
      rm.addEventListener("click", () => {
        S.friendAlerts.list = list.filter((x) => String(x.id) !== String(f.id));
        render(); save(true);
      });
      li.append(nm, rm);
      return li;
    }));
    renderFriendPick();
  }
  async function rbx(url, body) {
    let token = "";
    for (let i = 0; i < 2; i++) {
      const r = await fetch(url, body ? {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json", ...(token ? { "X-CSRF-TOKEN": token } : {}) },
        body: JSON.stringify(body)
      } : { credentials: "include" });
      const t = r.headers.get("x-csrf-token");
      if (r.status === 403 && t && t !== token) { token = t; continue; }
      return r;
    }
    return null;
  }
  async function loadFriends() {
    if (myFriends || friendsLoading) return;
    friendsLoading = true;
    $("#friendPickMsg").textContent = "Loading your friends…";
    try {
      let id = ((await F.storageGet(["fontial_user"])).fontial_user || {}).id;
      if (!id) {
        const r = await rbx("https://users.roblox.com/v1/users/authenticated");
        id = r && r.ok ? (await r.json()).id : null;
      }
      if (!id) throw new Error("signed out");
      const r = await rbx(`https://friends.roblox.com/v1/users/${encodeURIComponent(id)}/friends`);
      if (!r || !r.ok) throw new Error("friends");
      const raw = (await r.json()).data || [];
      const names = new Map(raw.filter((f) => f.displayName || f.name).map((f) => [String(f.id), f.displayName || f.name]));
      const missing = raw.map((f) => f.id).filter((x) => !names.has(String(x)));
      for (let i = 0; i < missing.length; i += 100) {
        const u = await rbx("https://users.roblox.com/v1/users", { userIds: missing.slice(i, i + 100), excludeBannedUsers: true });
        if (u && u.ok) ((await u.json()).data || []).forEach((x) => names.set(String(x.id), x.displayName || x.name));
      }
      myFriends = raw.map((f) => ({ id: f.id, name: names.get(String(f.id)) || `User ${f.id}` }))
        .sort((a, b) => a.name.localeCompare(b.name));
      $("#friendPickMsg").textContent = myFriends.length ? "" : "You don't have any friends on Roblox yet.";
    } catch {
      $("#friendPickMsg").textContent = "Couldn't load your friends. Sign in on roblox.com, then reopen this.";
    } finally {
      friendsLoading = false;
      renderFriendPick();
    }
  }
  function renderFriendPick() {
    const box = $("#friendPick");
    if (!S.friendAlerts.enabled) { box.replaceChildren(); return; }
    if (!myFriends) { loadFriends(); return; }
    const chosen = new Set((S.friendAlerts.list || []).map((f) => String(f.id)));
    const q = $("#friendSearch").value.trim().toLowerCase();
    const shown = myFriends.filter((f) => !chosen.has(String(f.id)) && (!q || f.name.toLowerCase().includes(q))).slice(0, 40);
    box.replaceChildren(...shown.map((f) => {
      const li = document.createElement("li");
      const nm = document.createElement("span");
      nm.className = "nm";
      nm.textContent = f.name;
      const add = document.createElement("button");
      add.textContent = "+";
      add.title = "Alert me about this friend";
      add.addEventListener("click", () => {
        if ((S.friendAlerts.list || []).length >= MAX_ALERTS) { status(`Up to ${MAX_ALERTS} friends`); return; }
        S.friendAlerts.list = (S.friendAlerts.list || []).concat({ id: f.id, name: f.name.slice(0, 40) });
        render(); save(true);
        status(`You'll hear about ${f.name} ✓`);
      });
      li.append(nm, add);
      return li;
    }));
  }
  $("#friendSearch").addEventListener("input", renderFriendPick);

  $("#pinAdd").addEventListener("click", () => {
    const raw = $("#pinUrl").value.trim();
    const m = /roblox\.com\/(?:[a-z]{2}(?:-[a-z]{2,4})?\/)?games\/(\d+)(?:\/([^/?#]+))?/i.exec(raw) || /^(\d{3,})$/.exec(raw);
    if (!m) { status("Paste a roblox.com/games/… link"); return; }
    const id = m[1];
    if ((S.pins.list || []).some((p) => String(p.id) === id)) { status("Already pinned"); return; }
    let name = m[2] ? decodeURIComponent(m[2]).replace(/-/g, " ") : `Game ${id}`;
    S.pins.list = (S.pins.list || []).concat({ id, name: name.slice(0, 60), thumb: "" }).slice(0, 24);
    $("#pinUrl").value = "";
    render(); save(true);
    status(`Pinned “${name}” ✓`);
  });

  // ---------- saved themes (profiles) ----------
  function renderProfiles() {
    $("#profileEmpty").hidden = profiles.length > 0;
    $("#profileList").replaceChildren(...profiles.map((p, i) => {
      const wrap = document.createElement("span");
      wrap.className = "profile";
      const apply = document.createElement("button");
      apply.className = "apply";
      apply.textContent = p.name;
      apply.title = `Switch to “${p.name}”`;
      apply.addEventListener("click", async () => {
        await remember(!!p.image);
        S = F.applyLook(S, p.look);
        if (p.image) await F.storageSet({ [F.IMG_KEY]: p.image });
        showThumb(p.image || (await F.storageGet([F.IMG_KEY]))[F.IMG_KEY] || "");
        render(); save(true);
        status(`Switched to “${p.name}”`);
      });
      const del = document.createElement("button");
      del.className = "del";
      del.textContent = "✕";
      del.title = "Delete this saved theme";
      del.addEventListener("click", async () => {
        if (!confirm(`Delete “${p.name}”?`)) return;
        profiles = profiles.filter((_, j) => j !== i);
        await F.storageSet({ [F.PROFILES_KEY]: profiles });
        renderProfiles();
      });
      wrap.append(apply, del);
      return wrap;
    }));
  }

  $("#profileSave").addEventListener("click", async () => {
    const name = $("#profileName").value.trim() || `Theme ${profiles.length + 1}`;
    const entry = { name, look: F.lookOf(S) };
    if (S.bg.type === "upload") entry.image = (await F.storageGet([F.IMG_KEY]))[F.IMG_KEY] || "";
    const at = profiles.findIndex((p) => p.name.toLowerCase() === name.toLowerCase());
    if (at >= 0) profiles[at] = entry; else profiles.push(entry);
    await F.storageSet({ [F.PROFILES_KEY]: profiles });
    $("#profileName").value = "";
    renderProfiles();
    status(at >= 0 ? `Updated “${name}” ✓` : `Saved “${name}” ✓`);
  });

  // ---------- share codes ----------
  $("#shareCopy").addEventListener("click", async () => {
    try {
      const code = await F.encodeLook(S);
      try { await navigator.clipboard.writeText(code); status("Theme code copied ✓"); }
      catch { $("#shareInput").value = code; $("#shareInput").select(); status("Copy the code from the box"); }
      if (S.bg.type === "upload") status("Copied ✓ (your uploaded picture isn't included)");
    } catch (err) { status("Couldn't make a code: " + err.message); }
  });

  $("#shareApply").addEventListener("click", async () => {
    try {
      const look = await F.decodeLook($("#shareInput").value);
      remember();
      S = F.applyLook(S, look);
      $("#shareInput").value = "";
      render(); save(true);
      status("Theme applied ✓");
    } catch (err) { status(err.message); }
  });

  // ---------- live preview ----------
  let heroUpload = "";
  function renderHero() {
    const b = S.bg, hero = $("#hero"), bg = $("#heroBg"), card = $("#heroCard");
    const ok = (c, d) => (/^#[0-9a-f]{6}$/i.test(c || "") ? c : d);
    let image = "none", color = "#e9ecf2";
    if (b.type === "color") color = ok(b.color, "#101225");
    else if (b.type === "gradient") image = `linear-gradient(${Number(b.gradAngle) || 0}deg, ${ok(b.gradFrom, "#000")}, ${ok(b.gradTo, "#000")})`;
    else if (b.type === "wallpaper") image = `url("../wallpapers/${encodeURIComponent(b.wallpaper || "aurora")}.svg")`;
    else if (b.type === "image" && /^https:\/\//.test(b.imageUrl || "")) image = `url("${b.imageUrl.replace(/["\\]/g, encodeURIComponent)}")`;
    else if (b.type === "upload" && heroUpload) image = `url("${heroUpload}")`;
    const dim = b.type === "none" ? 0 : Math.min(95, Number(b.dim) || 0) / 100;
    bg.style.backgroundColor = color;
    bg.style.backgroundImage = `linear-gradient(rgba(0,0,0,${dim}),rgba(0,0,0,${dim}))${image === "none" ? "" : "," + image}`;
    bg.style.filter = Number(b.blur) ? `blur(${Math.min(6, Number(b.blur) / 4)}px)` : "";
    const glass = S.glass && S.glass.enabled;
    hero.classList.toggle("glass", !!glass);
    hero.classList.toggle("ios", !!glass && S.glass.style === "ios");
    hero.classList.toggle("light", b.type === "none");
    hero.classList.toggle("off", !S.enabled);
    const pc = ok(S.panels.color, "#11131f");
    const pr = parseInt(pc.slice(1), 16);
    card.style.background = glass ? "" : S.panels.enabled ? `rgba(${pr >> 16 & 255},${pr >> 8 & 255},${pr & 255},${(Number(S.panels.opacity) || 0) / 100})` : "transparent";
    card.style.borderRadius = `${Math.max(4, Math.min(16, Number(S.panels.radius) || 0))}px`;
    hero.style.setProperty("--h-accent", ok(S.accent, "#00a2ff"));
    hero.style.setProperty("--h-text", S.useTextColor ? ok(S.textColor, "#fff") : b.type === "none" ? "#1b1d29" : "#fff");
    const gf = String(S.googleFont || "").replace(/[^A-Za-z0-9 ]/g, "");
    $("#heroGreet").style.fontFamily = gf ? `'${gf}', ${S.font || "system-ui"}` : (S.font || "");
    const h = new Date().getHours();
    $("#heroGreet").textContent = (h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening") + "!";
  }

  // ---------- background upload ----------
  function showThumb(data) {
    const t = $("#uploadThumb");
    t.style.backgroundImage = data ? `url("${data}")` : "";
    t.classList.toggle("has", !!data);
    heroUpload = data || "";
    if (typeof renderHero === "function") renderHero();
  }

  function downscale(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const max = 2560;
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement("canvas");
        c.width = Math.round(img.width * scale);
        c.height = Math.round(img.height * scale);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        resolve(c.toDataURL("image/jpeg", 0.88));
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Could not read that image")); };
      img.src = url;
    });
  }

  $("#uploadInput").addEventListener("change", async (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    try {
      status("Processing image…");
      const data = await downscale(file);
      await F.storageSet({ [F.IMG_KEY]: data });
      S.bg.type = "upload";
      showThumb(data);
      render(); save(true);
      status("Background updated ✓");
    } catch (err) {
      status(err.message);
    }
  });

  $("#uploadClear").addEventListener("click", async () => {
    await F.storageSet({ [F.IMG_KEY]: "" });
    showThumb("");
    status("Image removed");
  });

  // ---------- backup ----------
  $("#exportBtn").addEventListener("click", async () => {
    const d = await F.storageGet([F.IMG_KEY]);
    const blob = new Blob([JSON.stringify({ fontial: 1, settings: S, bgImage: d[F.IMG_KEY] || "" }, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "fontial-settings.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });

  $("#importInput").addEventListener("change", async (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      const settings = data.settings || data;
      S = F.merge(F.clone(F.DEFAULTS), settings);
      if (typeof data.bgImage === "string" && /^data:image\//.test(data.bgImage)) {
        await F.storageSet({ [F.IMG_KEY]: data.bgImage });
        showThumb(data.bgImage);
      }
      render(); save(true);
      status("Settings imported ✓");
    } catch {
      status("That file isn't a Fontial backup");
    }
  });

  $("#resetAll").addEventListener("click", async () => {
    if (!confirm("Reset all Fontial settings to default?")) return;
    S = F.clone(F.DEFAULTS);
    await F.storageSet({ [F.IMG_KEY]: "" });
    showThumb("");
    render(); save(true);
    status("Reset ✓");
  });

  // ---------- sync ----------
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    if (changes[F.KEY] && !saveTimer) {
      S = F.merge(F.clone(F.DEFAULTS), changes[F.KEY].newValue || {});
      render();
    }
    if (changes.fontial_play_game || changes.fontial_play_web) {
      if (changes.fontial_play_game) play.game = changes.fontial_play_game.newValue || {};
      if (changes.fontial_play_web) play.web = changes.fontial_play_web.newValue || {};
      renderPlay();
    }
    if (changes[F.PROFILES_KEY]) {
      profiles = changes[F.PROFILES_KEY].newValue || [];
      renderProfiles();
    }
    if (changes[F.DETECTED_KEY]) {
      detected = (changes[F.DETECTED_KEY].newValue || {}).keys || [];
      renderSections();
    }
  });

  (async () => {
    S = await F.load();
    const d = await F.storageGet([F.DETECTED_KEY, F.IMG_KEY, F.PROFILES_KEY, UNDO_KEY, "fontial_play_game", "fontial_play_web"]);
    undoStack = Array.isArray(d[UNDO_KEY]) ? d[UNDO_KEY] : [];
    renderUndo();
    play = { game: d.fontial_play_game || {}, web: d.fontial_play_web || {} };
    profiles = Array.isArray(d[F.PROFILES_KEY]) ? d[F.PROFILES_KEY] : [];
    renderProfiles();
    detected = (d[F.DETECTED_KEY] || {}).keys || [];
    showThumb(d[F.IMG_KEY] || "");
    render();
  })();
})();
