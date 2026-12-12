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
    fx.dpr = Math.min(2, window.devicePixelRatio || 1);
    fx.w = window.innerWidth;
    fx.h = window.innerHeight;
    fx.canvas.width = Math.round(fx.w * fx.dpr);
    fx.canvas.height = Math.round(fx.h * fx.dpr);
    fx.ctx.setTransform(fx.dpr, 0, 0, fx.dpr, 0, 0);
  }

  function fxFrame(t) {
    fx.raf = requestAnimationFrame(fxFrame);
    if (document.hidden) return;
    const dt = Math.min(3, (t - (fx.last || t)) / 16.67);
    fx.last = t;
    const E = S.effects;
    const sp = (Number(E.speed) || 100) / 100 * dt;
    const { ctx, w, h } = fx;
    const accent = getComputedStyle(html).getPropertyValue("--fontial-accent-rgb").trim() || "255,255,255";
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
    const front = !!E.front || !ctx.bgEl;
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
  function applyPinButtons(ctx) {
    const want = S.enabled && ctx.home && S.pins.enabled && S.pins.showPinButtons;
    if (!want) {
      document.querySelectorAll(".fontial-pin").forEach((b) => b.remove());
      document.querySelectorAll(".fontial-pin-host").forEach((h) => h.classList.remove("fontial-pin-host"));
      return;
    }
    const scope = document.querySelectorAll(".fontial-section a[href*='/games/']");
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
      const on = isPinned(id);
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
  F.extras = {
    apply(settings, ctx) {
      S = settings;
      applyStreamer();
      applyEffects(ctx);
      applyPinButtons(ctx);
      applyPinRow(ctx);
    }
  };
})();
