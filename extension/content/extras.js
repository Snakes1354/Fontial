// Fontial extras: animated effects, pinned games and streamer mode.
// content.js calls FONTIAL.extras.apply(settings, ctx) whenever it re-applies the page.
(() => {
  const F = globalThis.FONTIAL;
  if (!F) return;
  const html = document.documentElement;
  let S = null;

  // =====================================================================
  // Animated effects (canvas)
  // =====================================================================
  const fx = { canvas: null, ctx: null, parts: [], raf: 0, type: "", w: 0, h: 0, dpr: 1, last: 0, key: "" };
  const rand = (a, b) => a + Math.random() * (b - a);
  const reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)");

  const CONFETTI = ["#ff4f8b", "#ffd23f", "#3ee08f", "#3fa7ff", "#b06cff", "#ff8a3d"];

  function spawn(type, initial) {
    const { w, h } = fx;
    const y = initial ? rand(0, h) : -20;
    switch (type) {
      case "snow": return { x: rand(0, w), y, r: rand(1.2, 3.8), vy: rand(0.4, 1.2), vx: rand(-0.3, 0.3), ph: rand(0, 6.28), a: rand(0.5, 0.95) };
      case "stars": return { x: rand(0, w), y: rand(0, h), r: rand(0.5, 1.8), ph: rand(0, 6.28), sp: rand(0.01, 0.04), shoot: 0 };
      case "bubbles": return { x: rand(0, w), y: initial ? rand(0, h) : h + 30, r: rand(6, 22), vy: -rand(0.3, 0.9), ph: rand(0, 6.28) };
      case "fireflies": return { x: rand(0, w), y: rand(0, h), r: rand(1.5, 3), vx: rand(-0.4, 0.4), vy: rand(-0.4, 0.4), ph: rand(0, 6.28) };
      case "confetti": return { x: rand(0, w), y, w: rand(5, 10), h: rand(3, 6), vy: rand(1, 2.4), vx: rand(-0.6, 0.6), rot: rand(0, 6.28), vr: rand(-0.08, 0.08), c: CONFETTI[(Math.random() * CONFETTI.length) | 0] };
      case "sakura": return { x: rand(0, w), y, r: rand(4, 8), vy: rand(0.5, 1.2), vx: rand(0.2, 0.9), rot: rand(0, 6.28), vr: rand(-0.03, 0.03), ph: rand(0, 6.28) };
    }
    return null;
  }

  function fxCount(type, density) {
    const area = (fx.w * fx.h) / (1280 * 800);
    const base = { snow: 160, stars: 220, bubbles: 40, fireflies: 60, confetti: 140, sakura: 60 }[type] || 80;
    return Math.max(5, Math.round(base * area * (density / 50)));
  }

  function fxResize() {
    if (!fx.canvas) return;
    fx.dpr = 1; // soft particles look the same at normal resolution and cost a quarter of the work on sharp screens
    fx.w = window.innerWidth;
    fx.h = window.innerHeight;
    fx.canvas.width = Math.round(fx.w * fx.dpr);
    fx.canvas.height = Math.round(fx.h * fx.dpr);
    fx.ctx.setTransform(fx.dpr, 0, 0, fx.dpr, 0, 0);
  }

  function fxFrame(t) {
    fx.raf = requestAnimationFrame(fxFrame);
    if (document.hidden) return;
    if (t - (fx.last || 0) < 31) return; // ~30 frames a second is plenty for falling snow
    const dt = Math.min(3, (t - (fx.last || t)) / 16.67);
    fx.last = t;
    const E = S.effects;
    const sp = (Number(E.speed) || 100) / 100 * dt;
    const { ctx, w, h } = fx;
    const accent = fx.accent;
    ctx.clearRect(0, 0, w, h);

    const want = fxCount(fx.type, Number(E.density) || 50);
    while (fx.parts.length < want) fx.parts.push(spawn(fx.type, true));
    if (fx.parts.length > want) fx.parts.length = want;

    for (let i = 0; i < fx.parts.length; i++) {
      const p = fx.parts[i];
      switch (fx.type) {
        case "snow":
          p.ph += 0.02 * sp; p.y += p.vy * sp; p.x += (p.vx + Math.sin(p.ph) * 0.4) * sp;
          ctx.globalAlpha = p.a; ctx.fillStyle = "#fff";
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill();
          if (p.y > h + 10) fx.parts[i] = spawn("snow", false);
          break;
        case "stars": {
          p.ph += p.sp * sp;
          ctx.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(p.ph)); ctx.fillStyle = "#fff";
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill();
          break;
        }
        case "bubbles":
          p.ph += 0.02 * sp; p.y += p.vy * sp; p.x += Math.sin(p.ph) * 0.3 * sp;
          ctx.globalAlpha = 0.5; ctx.strokeStyle = "rgba(255,255,255,.75)"; ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.stroke();
          ctx.globalAlpha = 0.6; ctx.fillStyle = "#fff";
          ctx.beginPath(); ctx.arc(p.x - p.r * 0.35, p.y - p.r * 0.35, p.r * 0.18, 0, 6.283); ctx.fill();
          if (p.y < -30) fx.parts[i] = spawn("bubbles", false);
          break;
        case "fireflies": {
          p.ph += 0.03 * sp; p.x += (p.vx + Math.cos(p.ph) * 0.2) * sp; p.y += (p.vy + Math.sin(p.ph * 0.7) * 0.2) * sp;
          if (p.x < -10) p.x = w + 10; if (p.x > w + 10) p.x = -10; if (p.y < -10) p.y = h + 10; if (p.y > h + 10) p.y = -10;
          const glow = 0.4 + 0.6 * Math.abs(Math.sin(p.ph));
          const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 5);
          g.addColorStop(0, `rgba(${accent},${glow})`); g.addColorStop(1, `rgba(${accent},0)`);
          ctx.globalAlpha = 1; ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 5, 0, 6.283); ctx.fill();
          break;
        }
        case "confetti":
          p.y += p.vy * sp; p.x += p.vx * sp; p.rot += p.vr * sp;
          ctx.globalAlpha = 0.9; ctx.fillStyle = p.c;
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(1, Math.cos(p.rot * 2));
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); ctx.restore();
          if (p.y > h + 20) fx.parts[i] = spawn("confetti", false);
          break;
        case "sakura":
          p.ph += 0.02 * sp; p.y += p.vy * sp; p.x += (p.vx + Math.sin(p.ph) * 0.5) * sp; p.rot += p.vr * sp;
          ctx.globalAlpha = 0.85; ctx.fillStyle = "#ffc0d9";
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
          ctx.beginPath(); ctx.ellipse(0, 0, p.r, p.r * 0.6, 0, 0, 6.283); ctx.fill(); ctx.restore();
          if (p.y > h + 20 || p.x > w + 20) { fx.parts[i] = spawn("sakura", false); fx.parts[i].x = rand(-w * 0.3, w); }
          break;
      }
    }
    ctx.globalAlpha = 1;
  }

  function fxStop() {
    cancelAnimationFrame(fx.raf);
    fx.raf = 0;
    fx.canvas && fx.canvas.remove();
    fx.canvas = null;
    fx.parts = [];
    fx.type = "";
  }

  function applyEffects(ctx) {
    const E = S.effects || {};
    const on = S.enabled && ctx.theme && E.type && E.type !== "none" && !(reduceMotion && reduceMotion.matches);
    if (!on || !document.body) { if (fx.canvas) fxStop(); return; }
    // behind the page needs our background layer; with Roblox's own background, draw in front
    // behind glass, every moving particle makes all the glass re-blur; in front it costs almost nothing
    const front = !!E.front || !ctx.bgEl || !!(S.glass && S.glass.enabled);
    fx.accent = getComputedStyle(html).getPropertyValue("--fontial-accent-rgb").trim() || "255,255,255";
    if (!fx.canvas) {
      fx.canvas = document.createElement("canvas");
      fx.canvas.id = "fontial-fx";
      fx.canvas.className = "fontial-ui";
      fx.ctx = fx.canvas.getContext("2d");
    }
    const host = front ? document.body : ctx.bgEl;
    if (fx.canvas.parentNode !== host) host.appendChild(fx.canvas);
    fx.canvas.classList.toggle("fx-front", front);
    if (fx.type !== E.type) { fx.type = E.type; fx.parts = []; }
    if (!fx.w) fxResize();
    if (!fx.raf) { fx.last = 0; fx.raf = requestAnimationFrame(fxFrame); }
  }
  window.addEventListener("resize", () => { fxResize(); fx.parts = []; });

  // =====================================================================
  // Pinned games
  // =====================================================================
  const gameIdOf = (href) => { const m = /\/games\/(\d+)/.exec(href || ""); return m ? m[1] : null; };
  const pins = () => (S.pins && Array.isArray(S.pins.list) ? S.pins.list : []);
  const isPinned = (id) => pins().some((p) => String(p.id) === String(id));

  function cardInfo(a) {
    const id = gameIdOf(a.getAttribute("href"));
    const card = a.closest(".game-card, .game-card-container, li, [class*='game-tile']") || a;
    const nameEl = card.querySelector(".game-card-name, [class*='game-name'], [class*='title']");
    const img = card.querySelector("img");
    let name = (nameEl && nameEl.textContent.trim()) || a.getAttribute("title") || (img && img.alt) || "";
    if (!name) {
      const slug = /\/games\/\d+\/([^/?#]+)/.exec(a.getAttribute("href") || "");
      name = slug ? decodeURIComponent(slug[1]).replace(/-/g, " ") : `Game ${id}`;
    }
    const thumb = img && /^https:\/\//.test(img.currentSrc || img.src) ? img.currentSrc || img.src : "";
    return { id, name: name.slice(0, 60), thumb };
  }

  function savePins(list) {
    S.pins.list = list.slice(0, 24);
    F.save(S);
  }

  function togglePin(info) {
    if (!info.id) return;
    if (isPinned(info.id)) savePins(pins().filter((p) => String(p.id) !== String(info.id)));
    else savePins(pins().concat(info));
  }

  // star buttons on game cards
  let lastPinSig = null;
  function applyPinButtons(ctx) {
    const want = S.enabled && ctx.home && S.pins.enabled && S.pins.showPinButtons;
    if (!want) {
      document.querySelectorAll(".fontial-pin").forEach((b) => b.remove());
      document.querySelectorAll(".fontial-pin-host").forEach((h) => h.classList.remove("fontial-pin-host"));
      lastPinSig = null;
      return;
    }
    // only touch new cards, unless the pinned list changed and every star needs updating
    const pinned = new Set(pins().map((p) => String(p.id)));
    const sig = [...pinned].join(",");
    const all = sig !== lastPinSig;
    lastPinSig = sig;
    const scope = document.querySelectorAll(all ? ".fontial-section a[href*='/games/']" : ".fontial-section a[href*='/games/']:not(.fontial-pin-host)");
    for (const a of scope) {
      if (!a.querySelector("img")) continue;
      const id = gameIdOf(a.getAttribute("href"));
      if (!id) continue;
      let btn = a.querySelector(":scope > .fontial-pin");
      if (!btn) {
        btn = document.createElement("button");
        btn.type = "button";
        btn.className = "fontial-pin fontial-ui";
        a.classList.add("fontial-pin-host");
        a.appendChild(btn);
      }
      const on = pinned.has(String(id));
      const label = on ? "★" : "☆";
      if (btn.textContent !== label) btn.textContent = label;
      btn.title = on ? "Unpin from your homepage" : "Pin to your homepage";
      btn.classList.toggle("on", on);
    }
  }

  // the pinned row lives inside the greeting widget so it moves with it
  function applyPinRow(ctx) {
    const w = document.getElementById("fontial-widget");
    let row = w && w.querySelector(":scope > .fw-pins");
    const list = pins();
    const want = w && S.enabled && ctx.home && S.pins.enabled && list.length > 0;
    if (!want) { row && row.remove(); return; }
    if (!row) {
      row = document.createElement("div");
      row.className = "fw-pins fontial-ui";
      w.appendChild(row);
    }
    const sig = JSON.stringify(list);
    if (row.dataset.sig === sig) return;
    row.dataset.sig = sig;
    const title = document.createElement("div");
    title.className = "fw-pins-title";
    title.textContent = "📌 Pinned games";
    const track = document.createElement("div");
    track.className = "fw-pins-track";
    for (const p of list) {
      const card = document.createElement("div");
      card.className = "fw-pin";
      const link = document.createElement("a");
      link.href = `https://www.roblox.com/games/${encodeURIComponent(p.id)}`;
      link.className = "fw-pin-link";
      const th = document.createElement("div");
      th.className = "fw-pin-thumb";
      if (p.thumb && /^https:\/\//.test(p.thumb)) th.style.backgroundImage = `url("${p.thumb.replace(/["\\\n\r]/g, encodeURIComponent)}")`;
      else th.textContent = (p.name || "?").trim().charAt(0).toUpperCase();
      const nm = document.createElement("div");
      nm.className = "fw-pin-name";
      nm.textContent = p.name;
      link.append(th, nm);
      const play = document.createElement("a");
      play.className = "fw-pin-play";
      play.href = `roblox://experiences/start?placeId=${encodeURIComponent(p.id)}`;
      play.title = `Play ${p.name}`;
      play.textContent = "▶ Play";
      const rm = document.createElement("button");
      rm.type = "button";
      rm.className = "fw-pin-remove";
      rm.dataset.unpin = p.id;
      rm.title = "Unpin";
      rm.textContent = "✕";
      card.append(link, play, rm);
      track.appendChild(card);
    }
    row.replaceChildren(title, track);
    fetchMissingThumbs();
  }

  // games pinned from the popup (by link) have no picture yet: ask Roblox's thumbnail API once
  const thumbTried = new Set();
  async function fetchMissingThumbs() {
    const missing = pins().filter((p) => !p.thumb && !thumbTried.has(String(p.id))).map((p) => p.id);
    if (!missing.length) return;
    missing.forEach((id) => thumbTried.add(String(id)));
    try {
      const r = await fetch(`https://thumbnails.roblox.com/v1/places/gameicons?placeIds=${missing.map(encodeURIComponent).join(",")}&size=150x150&format=Png&isCircular=false`, { credentials: "include" });
      const data = await r.json();
      const map = new Map((data.data || []).filter((d) => d.state === "Completed").map((d) => [String(d.targetId), d.imageUrl]));
      if (!map.size) return;
      savePins(pins().map((p) => (!p.thumb && map.has(String(p.id)) ? { ...p, thumb: map.get(String(p.id)) } : p)));
    } catch { /* no picture: the first letter is shown instead */ }
  }

  document.addEventListener("click", (e) => {
    const t = e.target instanceof Element ? e.target : null;
    if (!t || !S) return;
    const pinBtn = t.closest(".fontial-pin");
    if (pinBtn) {
      e.preventDefault();
      e.stopPropagation();
      togglePin(cardInfo(pinBtn.closest("a")));
      return;
    }
    const rm = t.closest(".fw-pin-remove");
    if (rm) {
      e.preventDefault();
      savePins(pins().filter((p) => String(p.id) !== String(rm.dataset.unpin)));
    }
  }, true);

  // =====================================================================
  // Streamer mode
  // =====================================================================
  function applyStreamer() {
    const st = S.streamer || {};
    const on = S.enabled && st.enabled;
    html.classList.toggle("fontial-streamer", !!on);
    html.classList.toggle("fs-robux", !!(on && st.robux));
    html.classList.toggle("fs-names", !!(on && st.names));
    html.classList.toggle("fs-friends", !!(on && st.friends));
    let badge = document.getElementById("fontial-streamer-badge");
    if (on && document.body) {
      if (!badge) {
        badge = document.createElement("div");
        badge.id = "fontial-streamer-badge";
        badge.className = "fontial-ui";
        badge.textContent = "● Streamer mode";
        badge.title = "Fontial streamer mode is on (Alt+Shift+S to toggle)";
        document.body.appendChild(badge);
      }
    } else if (badge) badge.remove();
  }

  document.addEventListener("keydown", (e) => {
    if (!S || !S.enabled || !S.streamer.hotkey) return;
    if (e.altKey && e.shiftKey && !e.ctrlKey && !e.metaKey && e.code === "KeyS") {
      e.preventDefault();
      S.streamer.enabled = !S.streamer.enabled;
      applyStreamer();
      F.save(S);
    }
  }, true);


  // =====================================================================
  // Signed-in user (shared with the background worker)
  // =====================================================================
  let knownUser = "";
  function myUserId() {
    const m = document.querySelector('meta[name="user-data"]');
    return (m && m.getAttribute("data-userid")) || "";
  }
  function rememberUser() {
    const id = myUserId();
    if (id && id !== knownUser) {
      knownUser = id;
      F.storageSet({ fontial_user: { id } });
    }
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

  // =====================================================================
  // Friends online
  // =====================================================================
  const fr = { list: null, listAt: 0, online: [], at: 0, loading: false, error: false, names: new Map(), heads: new Map() };

  async function refreshFriends() {
    if (fr.loading) return;
    const uid = myUserId();
    if (!uid) { fr.error = true; return; }
    fr.loading = true;
    try {
      if (!fr.list || Date.now() - fr.listAt > 10 * 60 * 1000) {
        const r = await fetch(`https://friends.roblox.com/v1/users/${encodeURIComponent(uid)}/friends`, { credentials: "include" });
        if (!r.ok) throw new Error("friends " + r.status);
        const j = await r.json();
        fr.list = (j.data || []).map((f) => ({ id: f.id, name: f.displayName || f.name || "" }));
        fr.list.forEach((f) => f.name && fr.names.set(String(f.id), f.name));
        fr.listAt = Date.now();
      }
      const ids = fr.list.map((f) => f.id);
      const pres = [];
      for (let i = 0; i < ids.length; i += 50) {
        const r = await rbxPost("https://presence.roblox.com/v1/presence/users", { userIds: ids.slice(i, i + 50) });
        if (!r || !r.ok) throw new Error("presence");
        pres.push(...((await r.json()).userPresences || []));
      }
      const allowed = S.friendsOnline.showStudio ? [1, 2, 3] : [1, 2];
      const online = pres.filter((p) => allowed.includes(p.userPresenceType))
        .sort((a, b) => (b.userPresenceType === 2) - (a.userPresenceType === 2));

      const needNames = online.map((p) => p.userId).filter((id) => !fr.names.has(String(id)));
      if (needNames.length) {
        const r = await rbxPost("https://users.roblox.com/v1/users", { userIds: needNames, excludeBannedUsers: false });
        if (r && r.ok) ((await r.json()).data || []).forEach((u) => fr.names.set(String(u.id), u.displayName || u.name));
      }
      const needHeads = online.map((p) => p.userId).filter((id) => !fr.heads.has(String(id)));
      for (let i = 0; i < needHeads.length; i += 50) {
        const r = await fetch(`https://thumbnails.roblox.com/v1/users/avatar-headshot?userIds=${needHeads.slice(i, i + 50).join(",")}&size=48x48&format=Png&isCircular=true`, { credentials: "include" });
        if (r.ok) ((await r.json()).data || []).forEach((d) => d.imageUrl && fr.heads.set(String(d.targetId), d.imageUrl));
      }
      fr.online = online;
      fr.error = false;
    } catch {
      fr.error = true;
    } finally {
      fr.loading = false;
      fr.at = Date.now();
      renderFriends();
    }
  }

  function renderFriends() {
    const w = document.getElementById("fontial-widget");
    let row = w && w.querySelector(":scope > .fw-friends");
    const want = w && S && S.enabled && isHomeNow() && S.friendsOnline.enabled && !fr.error && fr.list;
    if (!want) { row && row.remove(); return; }
    if (!row) {
      row = document.createElement("div");
      row.className = "fw-friends fontial-ui";
      w.appendChild(row);
    }
    const max = Math.max(1, Number(S.friendsOnline.max) || 12);
    const shown = fr.online.slice(0, max);
    const sig = JSON.stringify([shown, fr.online.length, [...fr.names].length, [...fr.heads].length]);
    if (row.dataset.sig === sig) return;
    row.dataset.sig = sig;

    const title = document.createElement("div");
    title.className = "fw-pins-title";
    const inGame = fr.online.filter((p) => p.userPresenceType === 2).length;
    title.textContent = fr.online.length
      ? `🟢 Friends online: ${fr.online.length}${inGame ? ` · ${inGame} in game` : ""}`
      : "🟢 Friends online";
    const track = document.createElement("div");
    track.className = "fw-friends-track";
    if (!fr.online.length) {
      const empty = document.createElement("div");
      empty.className = "fw-friends-empty";
      empty.textContent = "None of your friends are online right now.";
      track.appendChild(empty);
    }
    for (const p of shown) {
      const id = String(p.userId);
      const card = document.createElement("div");
      card.className = "fw-friend";
      const av = document.createElement("a");
      av.className = `fw-friend-av s${p.userPresenceType}`;
      av.href = `https://www.roblox.com/users/${encodeURIComponent(id)}/profile`;
      const head = fr.heads.get(id);
      if (head && /^https:\/\//.test(head)) av.style.backgroundImage = `url("${head.replace(/["\\\n\r]/g, encodeURIComponent)}")`;
      const info = document.createElement("div");
      info.className = "fw-friend-info";
      const nm = document.createElement("div");
      nm.className = "fw-friend-name";
      nm.textContent = fr.names.get(id) || "Friend";
      const where = document.createElement("div");
      where.className = "fw-friend-where";
      where.textContent = p.userPresenceType === 2 ? (p.lastLocation || "In a game") : p.userPresenceType === 3 ? "In Studio" : "Online";
      info.append(nm, where);
      card.append(av, info);
      const place = p.rootPlaceId || p.placeId;
      if (p.userPresenceType === 2 && place) {
        const join = document.createElement("a");
        join.className = "fw-friend-join";
        join.textContent = "Join";
        join.href = p.gameId
          ? `roblox://experiences/start?placeId=${encodeURIComponent(p.placeId || place)}&gameInstanceId=${encodeURIComponent(p.gameId)}`
          : `https://www.roblox.com/games/${encodeURIComponent(place)}`;
        join.title = p.gameId ? "Join their server" : "Open the game they're playing";
        card.appendChild(join);
      }
      track.appendChild(card);
    }
    if (fr.online.length > shown.length) {
      const more = document.createElement("a");
      more.className = "fw-friends-more";
      more.href = "https://www.roblox.com/users/friends";
      more.textContent = `+${fr.online.length - shown.length} more`;
      track.appendChild(more);
    }
    row.replaceChildren(title, track);
  }

  setInterval(() => {
    if (S && S.enabled && currentHome && S.friendsOnline.enabled && document.visibilityState === "visible") refreshFriends();
  }, 60000);

  function applyFriends(ctx) {
    if (!(S.enabled && ctx.home && S.friendsOnline.enabled)) { renderFriends(); return; }
    if (!fr.at || Date.now() - fr.at > 60 * 1000) refreshFriends();
    renderFriends();
  }

  // =====================================================================
  // Playtime
  // =====================================================================
  const WEB_KEY = "fontial_play_web";
  const GAME_KEY = "fontial_play_game";
  const play = { web: {}, game: {}, pending: 0, loaded: false };
  const dayKey = (d = new Date()) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const fmt = (sec) => {
    const m = Math.round(sec / 60);
    return m >= 60 ? `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m` : `${m}m`;
  };
  function weekTotal(map) {
    let t = 0;
    for (let i = 0; i < 7; i++) { const d = new Date(); d.setDate(d.getDate() - i); t += map[dayKey(d)] || 0; }
    return t;
  }

  F.storageGet([WEB_KEY, GAME_KEY]).then((d) => {
    play.web = d[WEB_KEY] || {};
    play.game = d[GAME_KEY] || {};
    play.loaded = true;
    renderPlaytime();
  });
  chrome.storage.onChanged.addListener((c, area) => {
    if (area !== "local") return;
    if (c[GAME_KEY]) { play.game = c[GAME_KEY].newValue || {}; renderPlaytime(); }
    if (c[WEB_KEY]) { play.web = c[WEB_KEY].newValue || {}; renderPlaytime(); }
  });

  // time on roblox.com: counted only while this tab is visible and focused
  setInterval(() => {
    if (!S || !S.enabled || !S.playtime.enabled) return;
    if (document.visibilityState === "visible" && document.hasFocus()) play.pending += 15;
  }, 15000);
  async function flushWeb() {
    if (!play.pending) return;
    const add = play.pending;
    play.pending = 0;
    const d = await F.storageGet([WEB_KEY]);
    const web = d[WEB_KEY] || {};
    const k = dayKey();
    web[k] = (web[k] || 0) + add;
    for (const old of Object.keys(web).sort().slice(0, -35)) delete web[old];
    await F.storageSet({ [WEB_KEY]: web });
  }
  setInterval(flushWeb, 60000);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flushWeb(); });
  window.addEventListener("pagehide", flushWeb);

  function renderPlaytime() {
    const w = document.getElementById("fontial-widget");
    const clock = w && w.querySelector(".fw-clock");
    let el = clock && clock.querySelector(".fw-playtime");
    const want = clock && S && S.enabled && isHomeNow() && S.playtime.enabled && S.playtime.show && play.loaded;
    if (!want) { el && el.remove(); return; }
    if (!el) {
      el = document.createElement("div");
      el.className = "fw-playtime fontial-ui";
      clock.appendChild(el);
    }
    clock.hidden = false;
    w.querySelector(".fw-side").hidden = false;
    const today = dayKey();
    const g = play.game[today] || 0;
    const web = (play.web[today] || 0) + play.pending;
    const text = `🎮 ${fmt(g)} played today · ${fmt(weekTotal(play.game))} this week` + (web >= 60 ? ` · 🌐 ${fmt(web)} on site` : "");
    if (el.textContent !== text) el.textContent = text;
  }

  // =====================================================================
  // Grid layout for game rows
  // =====================================================================
  const GRID_CLASSES = ["fontial-grid", "fontial-grid-item", "fontial-grid-wrap"];
  function applyGrid(ctx) {
    const on = S.enabled && ctx.home && S.layout.grid;
    html.classList.toggle("fontial-grid-on", !!on);
    if (!on) {
      for (const c of GRID_CLASSES) document.querySelectorAll("." + c).forEach((el) => el.classList.remove(c));
      return;
    }
    html.style.setProperty("--fontial-tile", `${Math.min(320, Math.max(90, Number(S.layout.tileSize) || 160))}px`);
    for (const sec of document.querySelectorAll(".fontial-section")) {
      const anchors = [...sec.querySelectorAll("a[href*='/games/']")].filter((a) => a.querySelector("img"));
      if (anchors.length < 2) continue;
      // already laid out and nothing new loaded: skip the expensive part
      if (sec.dataset.fontialGrid === String(anchors.length) && sec.querySelector(".fontial-grid")) continue;
      sec.dataset.fontialGrid = String(anchors.length);
      const items = anchors.map((a) => {
        let el = a;
        while (el.parentElement && el.parentElement !== sec && !anchors.some((o) => o !== a && el.parentElement.contains(o))) el = el.parentElement;
        return el;
      });
      const byParent = new Map();
      for (const it of items) if (it.parentElement) byParent.set(it.parentElement, (byParent.get(it.parentElement) || []).concat(it));
      let best = null;
      for (const [parent, kids] of byParent) if (!best || kids.length > best[1].length) best = [parent, kids];
      if (!best || best[1].length < 2) continue;
      const [list, kids] = best;
      list.classList.add("fontial-grid");
      kids.forEach((k) => k.classList.add("fontial-grid-item"));
      for (let el = list.parentElement; el && el !== sec; el = el.parentElement) el.classList.add("fontial-grid-wrap");
    }
  }


  // =====================================================================
  // Tidy game pages
  // =====================================================================
  const isGamePage = () => /^\/(?:[a-z]{2}(?:-[a-z]{2,4})?\/)?games\/\d+/i.test(location.pathname);
  const TIDY_RULES = [
    ["rec", "hideRecommended", /^(recommended|you might also like|similar experiences|people also join|more like this)/i],
    ["badges", "hideBadges", /^badges\b/i],
    ["social", "hideSocial", /^(social links|join the community|connect with)/i]
  ];

  function applyGamePage(ctx) {
    const G = S.gamePage || {};
    const on = S.enabled && G.tidy && isGamePage();
    html.classList.toggle("fontial-gamepage", !!on);
    html.classList.toggle("fg-ads", !!(on && G.hideAds));
    html.classList.toggle("fg-play", !!(on && G.bigPlay));
    if (!on) {
      document.querySelectorAll("[data-fontial-tidy]").forEach((el) => el.removeAttribute("data-fontial-tidy"));
      document.querySelectorAll(".fontial-gp-pin").forEach((el) => el.remove());
      return;
    }

    // find sections by their heading, like on the homepage, so it survives Roblox redesigns
    const root = document.querySelector("#game-detail-page, #container-main, main") || document.body;
    const heads = [...root.querySelectorAll("h2, h3")].filter((h) => !isOursEl(h));
    for (const h of heads) {
      const text = (h.textContent || "").replace(/\s+/g, " ").trim();
      const rule = TIDY_RULES.find(([, , re]) => re.test(text));
      let el = h;
      while (el.parentElement && el.parentElement !== root && el.parentElement !== document.body) {
        const parent = el.parentElement;
        if (heads.some((o) => o !== h && parent.contains(o))) break;
        el = parent;
      }
      // never hide anything that holds the Play button or the game title
      const safe = !el.querySelector("#game-details-play-button-container, [data-testid='play-button-container'], h1, .game-name");
      const want = rule && G[rule[1]] && safe ? rule[0] : null;
      if (want) { if (el.getAttribute("data-fontial-tidy") !== want) el.setAttribute("data-fontial-tidy", want); }
      else if (el.hasAttribute("data-fontial-tidy")) el.removeAttribute("data-fontial-tidy");
    }
    // well-known containers, in case a section has no heading
    const known = { rec: "#recommended-games-container, .game-recommendations, [data-testid*='recommend']", badges: "#game-badges-container", social: "#game-social-links, .game-social-links" };
    for (const [key, sel] of Object.entries(known)) {
      const prop = TIDY_RULES.find(([k]) => k === key)[1];
      document.querySelectorAll(sel).forEach((el) => {
        if (G[prop]) el.setAttribute("data-fontial-tidy", key);
        else if (el.getAttribute("data-fontial-tidy") === key) el.removeAttribute("data-fontial-tidy");
      });
    }

    // ☆ Pin to homepage, next to the Play button
    const id = (/\/games\/(\d+)/.exec(location.pathname) || [])[1];
    const playWrap = document.querySelector("#game-details-play-button-container, [data-testid='play-button-container'], .game-details-play-button-container");
    let pin = document.querySelector(".fontial-gp-pin");
    if (!G.pinButton || !id || !playWrap || !S.pins.enabled) { pin && pin.remove(); return; }
    if (!pin) {
      pin = document.createElement("button");
      pin.type = "button";
      pin.className = "fontial-gp-pin fontial-ui";
    }
    if (pin.previousElementSibling !== playWrap) playWrap.after(pin);
    const pinned = isPinned(id);
    const label = pinned ? "★ Pinned to your homepage" : "☆ Pin to homepage";
    if (pin.textContent !== label) pin.textContent = label;
    pin.classList.toggle("on", pinned);
  }

  function gameName() {
    const h = document.querySelector(".game-name, #game-detail-page h1, h1");
    return ((h && h.textContent) || document.title.split(" - ")[0] || "").replace(/\s+/g, " ").trim();
  }

  document.addEventListener("click", (e) => {
    const t = e.target instanceof Element ? e.target.closest(".fontial-gp-pin") : null;
    if (!t || !S) return;
    e.preventDefault();
    const id = (/\/games\/(\d+)/.exec(location.pathname) || [])[1];
    if (!id) return;
    // the picture is filled in from Roblox's game icon the next time the homepage loads
    togglePin({ id, name: gameName().slice(0, 60) || `Game ${id}`, thumb: "" });
  }, true);

  const isOursEl = (el) => !!el.closest(".fontial-ui, #fontial-widget");

  let currentHome = false;
  const isHomeNow = () => currentHome;

  // =====================================================================
  F.extras = {
    css(settings) {
      const n = Number(settings.layout && settings.layout.gridLimit) || 0;
      return n > 0 ? `html.fontial-grid-on .fontial-grid > .fontial-grid-item:nth-child(n+${n + 1}){display:none!important;}` : "";
    },
    apply(settings, ctx) {
      S = settings;
      applyStreamer();
      applyEffects(ctx);
      applyPinButtons(ctx);
      applyPinRow(ctx);
      currentHome = !!ctx.home;
      rememberUser();
      applyGrid(ctx);
      applyFriends(ctx);
      renderPlaytime();
      applyGamePage(ctx);
    }
  };
})();
