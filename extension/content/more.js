// Fontial: homepage search bar, "Recently played" row and the server finder on game pages.
// content.js calls FONTIAL.more.apply(settings, ctx) whenever it re-applies the page.
(() => {
  const F = globalThis.FONTIAL;
  if (!F) return;
  const html = document.documentElement;
  let S = null;
  let home = false;

  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };
  const bgUrl = (u) => (/^https:\/\//.test(u || "") ? `url("${u.replace(/["\\\n\r]/g, encodeURIComponent)}")` : "");
  const fmt = (sec) => {
    const m = Math.round((sec || 0) / 60);
    if (m < 1) return "under a minute";
    const h = Math.floor(m / 60);
    return h ? `${h}h ${m % 60}m` : `${m}m`;
  };
  function ago(t) {
    const d = Date.now() - (t || 0);
    if (d < 10 * 60 * 1000) return "just now";
    if (d < 60 * 60 * 1000) return `${Math.round(d / 60000)} min ago`;
    const today = new Date(); today.setHours(0, 0, 0, 0);
    if (t >= today.getTime()) return "today";
    if (t >= today.getTime() - 86400000) return "yesterday";
    const days = Math.floor((today.getTime() - t) / 86400000) + 1;
    return days < 7 ? `${days} days ago` : new Date(t).toLocaleDateString(undefined, { month: "short", day: "numeric" });
  }

  async function rbxPost(url, body) {
    let token = (document.querySelector('meta[name="csrf-token"]') || {}).dataset?.token || "";
    for (let i = 0; i < 2; i++) {
      const r = await fetch(url, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...(token ? { "X-CSRF-TOKEN": token } : {}) },
        body: JSON.stringify(body)
      });
      const t = r.headers.get("x-csrf-token");
      if (r.status === 403 && t && t !== token) { token = t; continue; }
      return r;
    }
    return null;
  }
  const myUserId = () => (document.querySelector('meta[name="user-data"]') || { getAttribute: () => "" }).getAttribute("data-userid") || "";

  // =====================================================================
  // Search bar (inside the homepage card)
  // =====================================================================
  const SEARCH = {
    games: ["Games", "Search games…", (q) => `https://www.roblox.com/discover/?Keyword=${q}`],
    people: ["People", "Search people…", (q) => `https://www.roblox.com/search/users?keyword=${q}`],
    items: ["Items", "Search avatar items…", (q) => `https://www.roblox.com/catalog?Keyword=${q}`],
    communities: ["Communities", "Search communities…", (q) => `https://www.roblox.com/search/communities?keyword=${q}`]
  };

  function applySearch() {
    const w = document.getElementById("fontial-widget");
    let form = w && w.querySelector(".fw-search");
    const want = w && S.enabled && home && S.search && S.search.enabled;
    if (!want) { form && form.remove(); return; }
    if (!form) {
      form = el("form", "fw-search fontial-ui");
      form.setAttribute("role", "search");
      const icon = el("span", "fw-search-icon", "🔍");
      const input = el("input", "fw-search-input");
      input.type = "search";
      input.autocomplete = "off";
      input.spellcheck = false;
      const sel = el("select", "fw-search-type");
      sel.title = "What to search for";
      for (const [k, [label]] of Object.entries(SEARCH)) {
        const o = el("option", "", label);
        o.value = k;
        sel.appendChild(o);
      }
      const go = el("button", "fw-search-go", "Search");
      go.type = "submit";
      form.append(icon, input, sel, go);
      sel.addEventListener("change", () => {
        S.search.type = sel.value;
        input.placeholder = (SEARCH[sel.value] || SEARCH.games)[1] + "   (press / to jump here)";
        F.save(S);
        input.focus();
      });
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const q = input.value.trim();
        if (!q) { input.focus(); return; }
        const kind = SEARCH[sel.value] || SEARCH.games;
        location.href = kind[2](encodeURIComponent(q));
      });
    }
    const main = w.querySelector(".fw-main");
    const links = main && main.querySelector(".fw-links");
    if (main && form.parentNode !== main) main.insertBefore(form, links || null);
    const sel = form.querySelector("select");
    const type = SEARCH[S.search.type] ? S.search.type : "games";
    if (sel.value !== type) sel.value = type;
    const input = form.querySelector("input");
    const ph = SEARCH[type][1] + "   (press / to jump here)";
    if (input.placeholder !== ph) input.placeholder = ph;
  }

  // Mouse wheel scrolls the sideways rows (friends, pins, recently played) instead of the page,
  // until the row reaches its end.
  document.addEventListener("wheel", (e) => {
    const t = e.target instanceof Element ? e.target.closest("#fontial-widget .fw-pins-track, #fontial-widget .fw-friends-track") : null;
    if (!t || e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    const max = t.scrollWidth - t.clientWidth;
    if (max <= 0) return;
    const dy = e.deltaMode === 1 ? e.deltaY * 40 : e.deltaY;
    if ((dy < 0 && t.scrollLeft <= 0) || (dy > 0 && t.scrollLeft >= max - 1)) return;
    e.preventDefault();
    t.scrollLeft += dy;
  }, { passive: false });

  // "/" jumps to the search box, like on many sites
  document.addEventListener("keydown", (e) => {
    if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    const input = document.querySelector("#fontial-widget .fw-search-input");
    if (!input) return;
    e.preventDefault();
    input.focus();
    input.select();
  }, true);

  // =====================================================================
  // Recently played (the background worker records games while it checks playtime)
  // =====================================================================
  const RECENT_KEY = "fontial_recent";
  let recent = null;
  const icons = new Map();
  const iconTried = new Set();

  F.storageGet([RECENT_KEY]).then((d) => { recent = Array.isArray(d[RECENT_KEY]) ? d[RECENT_KEY] : []; if (S) renderRecent(); });
  chrome.storage.onChanged.addListener((ch, area) => {
    if (area === "local" && ch[RECENT_KEY]) { recent = ch[RECENT_KEY].newValue || []; if (S) renderRecent(); }
  });

  async function fetchIcons(list) {
    const need = list.map((g) => String(g.universeId)).filter((id) => id && id !== "undefined" && !icons.has(id) && !iconTried.has(id));
    if (!need.length) return;
    need.forEach((id) => iconTried.add(id));
    try {
      const r = await fetch(`https://thumbnails.roblox.com/v1/games/icons?universeIds=${need.slice(0, 100).join(",")}&returnPolicy=PlaceHolder&size=150x150&format=Png&isCircular=false`, { credentials: "include" });
      if (!r.ok) return;
      ((await r.json()).data || []).forEach((d) => d.imageUrl && icons.set(String(d.targetId), d.imageUrl));
      renderRecent();
    } catch { /* offline */ }
  }

  function renderRecent() {
    const w = document.getElementById("fontial-widget");
    let row = w && w.querySelector(":scope > .fw-recent");
    const want = w && S.enabled && home && S.recent && S.recent.enabled && recent;
    if (!want) { row && row.remove(); return; }
    if (!row) {
      row = el("div", "fw-recent fontial-ui");
      w.appendChild(row);
    }
    const max = Math.max(1, Number(S.recent.max) || 12);
    const list = recent.slice().sort((a, b) => (b.last || 0) - (a.last || 0)).slice(0, max);
    const sig = JSON.stringify([list, [...icons.keys()].length, Math.floor(Date.now() / 600000)]);
    if (row.dataset.sig === sig) return;
    row.dataset.sig = sig;
    const title = el("div", "fw-pins-title", "🕹️ Recently played");
    const track = el("div", "fw-pins-track");
    if (!list.length) {
      track.appendChild(el("div", "fw-friends-empty",
        "Games you play will show up here, with how long you played. Fontial notices them while Chrome is open."));
    }
    for (const g of list) {
      const place = g.placeId;
      const card = el("div", "fw-pin fw-recent-card");
      const link = el("a", "fw-pin-link");
      link.href = `https://www.roblox.com/games/${encodeURIComponent(place)}`;
      const th = el("div", "fw-pin-thumb");
      const icon = icons.get(String(g.universeId));
      if (icon) th.style.backgroundImage = bgUrl(icon);
      else th.textContent = (g.name || "?").trim().charAt(0).toUpperCase();
      const nm = el("div", "fw-pin-name", g.name || "A Roblox game");
      const meta = el("div", "fw-recent-meta", `${fmt(g.seconds)} · ${ago(g.last)}`);
      meta.title = `You played ${fmt(g.seconds)} in total (counted by Fontial)`;
      link.append(th, nm, meta);
      const play = el("a", "fw-pin-play", "▶ Play");
      play.href = `roblox://experiences/start?placeId=${encodeURIComponent(place)}`;
      play.title = `Play ${g.name || "this game"}`;
      card.append(link, play);
      track.appendChild(card);
    }
    row.replaceChildren(title, track);
    fetchIcons(list);
  }

  // =====================================================================
  // Server finder (game pages)
  // =====================================================================
  const placeIdNow = () => (/^\/(?:[a-z]{2}(?:-[a-z]{2,4})?\/)?games\/(\d+)/i.exec(location.pathname) || [])[1] || null;
  const sv = { place: null, friends: null, friendsLoading: false, busy: false, msg: "", floatingSince: 0 };

  const joinUrl = (place, server) =>
    `roblox://experiences/start?placeId=${encodeURIComponent(place)}&gameInstanceId=${encodeURIComponent(server)}`;
  const joinUserUrl = (userId) => `roblox://experiences/start?userId=${encodeURIComponent(userId)}`;
  function launch(url) {
    const a = document.createElement("a");
    a.href = url;
    a.style.display = "none";
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  async function serverPage(place, order, cursor) {
    const q = new URLSearchParams({ sortOrder: order, excludeFullGames: "true", limit: "100" });
    if (cursor) q.set("cursor", cursor);
    const r = await fetch(`https://games.roblox.com/v1/games/${encodeURIComponent(place)}/servers/Public?${q}`, { credentials: "include" });
    if (r.status === 429) throw new Error("busy");
    if (!r.ok) throw new Error("servers " + r.status);
    return r.json();
  }

  async function findServer(kind) {
    const place = placeIdNow();
    if (!place || sv.busy) return;
    sv.busy = true;
    setMsg("Looking for servers…");
    try {
      let pick = null, total = 0;
      if (kind === "small") {
        const j = await serverPage(place, "Asc");
        const list = (j.data || []).filter((s) => s.playing < s.maxPlayers);
        total = list.length;
        pick = list.find((s) => s.playing > 0) || list[0];
      } else if (kind === "busy") {
        const j = await serverPage(place, "Desc");
        const list = (j.data || []).filter((s) => s.playing < s.maxPlayers);
        total = list.length;
        pick = list[0];
      } else if (kind === "ping" || kind === "random") {
        const [a, b] = await Promise.all([serverPage(place, "Desc"), serverPage(place, "Asc")]);
        const seen = new Set();
        const list = [...(a.data || []), ...(b.data || [])].filter((s) => s.playing < s.maxPlayers && !seen.has(s.id) && seen.add(s.id));
        total = list.length;
        if (kind === "ping") pick = list.filter((s) => typeof s.ping === "number" && s.ping > 0).sort((x, y) => x.ping - y.ping)[0] || list[0];
        else pick = list[Math.floor(Math.random() * list.length)];
      }
      if (!pick) { setMsg(total ? "No server with space right now. Try again in a moment." : "No public servers are running right now."); return; }
      const extra = kind === "ping" && pick.ping ? `, ${pick.ping} ms ping` : "";
      const url = joinUrl(place, pick.id);
      setMsg(`Found a server with ${pick.playing}/${pick.maxPlayers} players${extra}. Opening Roblox…`, url);
      launch(url);
    } catch (e) {
      setMsg(String(e.message) === "busy"
        ? "Roblox says too many requests. Wait a few seconds and try again."
        : "Couldn't load the server list. Are you signed in?");
    } finally {
      sv.busy = false;
    }
  }

  async function loadFriendsHere(place) {
    if (sv.friendsLoading) return;
    const uid = myUserId();
    if (!uid) { sv.friends = []; return; }
    sv.friendsLoading = true;
    try {
      const r = await fetch(`https://friends.roblox.com/v1/users/${encodeURIComponent(uid)}/friends`, { credentials: "include" });
      if (!r.ok) throw new Error();
      const ids = ((await r.json()).data || []).map((f) => f.id);
      const pres = [];
      for (let i = 0; i < ids.length; i += 50) {
        const p = await rbxPost("https://presence.roblox.com/v1/presence/users", { userIds: ids.slice(i, i + 50) });
        if (!p || !p.ok) break;
        pres.push(...((await p.json()).userPresences || []));
      }
      const here = pres.filter((p) => p.userPresenceType === 2 && (String(p.rootPlaceId) === String(place) || String(p.placeId) === String(place)));
      let names = new Map();
      if (here.length) {
        const u = await rbxPost("https://users.roblox.com/v1/users", { userIds: here.map((p) => p.userId), excludeBannedUsers: true });
        if (u && u.ok) ((await u.json()).data || []).forEach((x) => names.set(String(x.id), x.displayName || x.name));
      }
      sv.friends = here.map((p) => ({ id: p.userId, name: names.get(String(p.userId)) || "Friend", server: p.gameId || null }));
    } catch {
      sv.friends = [];
    } finally {
      sv.friendsLoading = false;
      renderServers();
    }
  }

  // Chrome only lets a page open the Roblox app shortly after a click, so if finding the server
  // took a while, the message also has a Join button to click.
  function setMsg(m, url) {
    sv.msg = m;
    sv.url = url || "";
    const box = document.querySelector(".fontial-servers .fs-msg");
    if (!box) return;
    box.textContent = m;
    if (url) {
      const a = el("a", "fs-join", "▶ Join");
      a.href = url;
      box.append(" ", a);
    }
    box.hidden = !m;
  }

  function renderServers() {
    const place = placeIdNow();
    let box = document.querySelector(".fontial-servers");
    const want = S && S.enabled && S.servers && S.servers.enabled && place;
    if (!want) { box && box.remove(); sv.place = null; return; }
    if (sv.place !== place) {
      sv.place = place; sv.friends = null; sv.msg = ""; sv.floatingSince = Date.now();
      box && box.remove(); box = null;
    }
    if (sv.friends === null && !sv.friendsLoading) loadFriendsHere(place);

    if (!box) {
      box = el("div", "fontial-servers fontial-ui");
      const head = el("div", "fs-head");
      head.append(el("b", "", "🔎 Server finder"), el("span", "fs-sub", "pick the kind of server you want"));
      const btns = el("div", "fs-btns");
      for (const [kind, label, tip] of [
        ["small", "🌱 Small server", "Fewest players: quiet, good for exploring or grinding"],
        ["busy", "🔥 Busy server", "The fullest server that still has space"],
        ["ping", "⚡ Best connection", "The server with the lowest ping"],
        ["random", "🎲 Random", "Any server with space"]
      ]) {
        const b = el("button", "fs-btn", label);
        b.type = "button";
        b.dataset.kind = kind;
        b.title = tip;
        btns.appendChild(b);
      }
      const friends = el("div", "fs-friends");
      const msg = el("div", "fs-msg");
      msg.hidden = true;
      box.append(head, btns, friends, msg);
      box.addEventListener("click", (e) => {
        const b = e.target instanceof Element ? e.target.closest("button") : null;
        if (!b) return;
        e.preventDefault();
        if (b.dataset.kind) findServer(b.dataset.kind);
        if (b.dataset.user) {
          const url = b.dataset.server ? joinUrl(place, b.dataset.server) : joinUserUrl(b.dataset.user);
          setMsg(`Joining ${b.dataset.name}… Opening Roblox…`, url);
          launch(url);
        }
      });
    }

    // under the Play button; if Roblox moved it, float in the corner instead
    const playBtn = document.querySelector("#game-details-play-button-container, [data-testid='play-button-container'], .game-details-play-button-container") ||
      (document.querySelector(".btn-common-play-game-lg, [data-testid='play-button']") || {}).parentElement;
    const after = document.querySelector(".fontial-gp-pin") || playBtn;
    if (after && after.parentElement) {
      box.classList.remove("floating");
      if (after.nextElementSibling !== box) after.after(box);
    } else if (Date.now() - sv.floatingSince > 2500) {
      box.classList.add("floating");
      if (box.parentNode !== document.body) document.body.appendChild(box);
    }

    const fbox = box.querySelector(".fs-friends");
    const list = sv.friends || [];
    const sig = JSON.stringify(list);
    if (fbox.dataset.sig !== sig) {
      fbox.dataset.sig = sig;
      fbox.replaceChildren(...list.slice(0, 8).map((f) => {
        const b = el("button", "fs-btn fs-friend", `👥 Join ${f.name}`);
        b.type = "button";
        b.dataset.user = f.id;
        b.dataset.name = f.name;
        if (f.server) b.dataset.server = f.server;
        b.title = "Join the server your friend is in";
        return b;
      }));
      fbox.hidden = !list.length;
    }
    const msg = box.querySelector(".fs-msg");
    if (!msg.textContent.startsWith(sv.msg) || (!sv.msg && msg.textContent)) setMsg(sv.msg, sv.url);
  }

  // =====================================================================
  F.more = {
    css() { return ""; },
    apply(settings, ctx) {
      S = settings;
      home = !!ctx.home;
      applySearch();
      renderRecent();
      renderServers();
    }
  };
})();
