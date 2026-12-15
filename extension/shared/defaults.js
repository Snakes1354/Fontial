// Shared settings model for Fontial. Loaded by both the content script and the popup.
(() => {
  const DEFAULTS = {
    enabled: true,
    scope: "home", // "home" = only the homepage, "site" = theme every roblox.com page

    // Colours & type
    accent: "#00a2ff",
    useAccent: true,
    textColor: "#ffffff",
    useTextColor: true,
    font: "",          // CSS font stack, "" = Roblox default
    googleFont: "",    // e.g. "Poppins" – loaded from Google Fonts
    contentScale: 100, // %

    // Background
    bg: {
      type: "gradient", // none | color | gradient | wallpaper | image | upload
      wallpaper: "aurora", // one of WALLPAPERS, built into the extension
      color: "#101225",
      gradFrom: "#1d2671",
      gradTo: "#c33764",
      gradAngle: 135,
      imageUrl: "",
      dim: 25,   // % darkness overlay
      blur: 0,   // px
      animate: false
    },

    // Section "cards"
    panels: {
      enabled: true,
      color: "#11131f",
      opacity: 70,
      radius: 14,
      glass: true,
      roundThumbs: true
    },

    // Layout
    layout: {
      width: "default", // default | wide | full
      compact: false,
      hideSidebar: false,
      hideChat: false,
      hideNativeHeader: false,
      hideAds: true,
      hideFriends: false,
      grid: false,       // show rows as a wrapping grid instead of carousels
      tileSize: 160,     // px, grid tile width
      gridLimit: 0       // max games per row in grid mode (0 = all)
    },

    // Friends online widget
    friendsOnline: {
      enabled: true,
      max: 12,
      showStudio: false
    },

    // Search box on the homepage card
    search: {
      enabled: true,
      type: "games"     // games | people | items | communities
    },

    // Recently played games (recorded while Fontial checks your playtime)
    recent: {
      enabled: true,
      max: 12
    },

    // Server finder on game pages
    servers: {
      enabled: true
    },

    // Notifications when chosen friends come online or join a game
    friendAlerts: {
      enabled: false,
      online: true,
      game: true,
      list: []          // [{ id, name }]
    },

    // Roblox's left sidebar
    sidebar: {
      theme: true       // colour it to match your theme (and glass)
    },

    // Playtime tracker
    playtime: {
      enabled: true,
      show: true,
      remind: false,
      remindAfter: 60  // minutes
    },

    // Sections detected on the homepage (keyed by their heading text)
    sections: {
      hidden: [],
      order: []
    },

    // Greeting widget
    greeting: {
      enabled: true,
      text: "{greeting}, {name}!",
      subtitle: "What are we playing today?",
      showClock: true,
      showDate: true,
      seconds: false,
      hour12: true
    },

    // Quick links ("Label | URL" per line)
    links: {
      enabled: true,
      list: "Avatar | https://www.roblox.com/my/avatar\nFriends | https://www.roblox.com/users/friends\nCharts | https://www.roblox.com/charts\nCatalog | https://www.roblox.com/catalog"
    },

    // Notes / to-do widget
    notes: {
      enabled: false,
      text: ""
    },

    // iOS-style "Liquid Glass" look
    glass: {
      enabled: false,
      style: "ios",      // ios | clear | light | dark
      blur: 22,          // px
      refraction: false, // liquid lens distortion: very heavy on the processor, off by default
      bars: true,        // also glass the top bar, sidebar & buttons
      shine: true        // specular edge highlight
    },

    // Animated background effects
    effects: {
      type: "none",   // none | snow | stars | bubbles | fireflies | confetti | sakura
      density: 50,    // 10–100
      speed: 100,     // % of normal
      front: false    // draw over the page instead of behind it
    },

    // Pinned favourite games (shown under the greeting)
    // Tidy game pages (roblox.com/games/...)
    gamePage: {
      tidy: true,
      hideAds: true,
      hideRecommended: true,
      hideSocial: false,
      hideBadges: false,
      bigPlay: true,
      pinButton: true
    },

    pins: {
      enabled: true,
      showPinButtons: true,
      list: []        // [{ id, name, thumb }]
    },

    // Streamer mode: blur personal info
    streamer: {
      enabled: false,
      robux: true,
      names: true,
      friends: true,
      hotkey: true    // Alt+Shift+S toggles it on roblox.com
    },

    showEditButton: true,
    customCss: ""
  };

  const PRESETS = {
    "Liquid Glass": {
      accent: "#ffffff",
      useTextColor: true,
      textColor: "#ffffff",
      glass: { enabled: true, style: "ios", blur: 20, refraction: false, bars: true, shine: true },
      panels: { radius: 28 },
      bg: { type: "gradient", gradFrom: "#4f7cff", gradTo: "#ff6fb5", gradAngle: 135, animate: false, dim: 0, blur: 0 }
    },
    "Midnight": {
      glass: { enabled: false },
      accent: "#7c5cff",
      bg: { type: "gradient", gradFrom: "#0f0c29", gradTo: "#302b63", gradAngle: 160, dim: 10 },
      panels: { color: "#0d0b1f", opacity: 70 }
    },
    "Sunset": {
      glass: { enabled: false },
      accent: "#ff7a59",
      bg: { type: "gradient", gradFrom: "#ee0979", gradTo: "#ff6a00", gradAngle: 135, dim: 30 },
      panels: { color: "#1c0d14", opacity: 72 }
    },
    "Ocean": {
      glass: { enabled: false },
      accent: "#00d4ff",
      bg: { type: "gradient", gradFrom: "#000428", gradTo: "#004e92", gradAngle: 180, dim: 5 },
      panels: { color: "#04142b", opacity: 70 }
    },
    "Forest": {
      glass: { enabled: false },
      accent: "#4ade80",
      bg: { type: "gradient", gradFrom: "#0b1f14", gradTo: "#2f5d3a", gradAngle: 150, dim: 10 },
      panels: { color: "#0a1a10", opacity: 72 }
    },
    "Candy": {
      glass: { enabled: false },
      accent: "#ff4fa3",
      bg: { type: "gradient", gradFrom: "#ff9a9e", gradTo: "#a18cd1", gradAngle: 135, dim: 35 },
      panels: { color: "#2a1230", opacity: 70 }
    },
    "Mono": {
      glass: { enabled: false },
      accent: "#e5e5e5",
      bg: { type: "color", color: "#0b0b0b", dim: 0 },
      panels: { color: "#181818", opacity: 100 }
    },
    "Roblox Default": {
      useAccent: false,
      useTextColor: false,
      font: "",
      googleFont: "",
      bg: { type: "none", dim: 0, blur: 0 },
      panels: { enabled: false },
      glass: { enabled: false }
    }
  };

  const FONTS = [
    ["", "Roblox default"],
    ["'Segoe UI', system-ui, sans-serif", "System UI"],
    ["Arial, Helvetica, sans-serif", "Arial"],
    ["Verdana, Geneva, sans-serif", "Verdana"],
    ["'Trebuchet MS', sans-serif", "Trebuchet MS"],
    ["Georgia, 'Times New Roman', serif", "Georgia (serif)"],
    ["'Courier New', monospace", "Courier (mono)"],
    ["'Comic Sans MS', 'Comic Sans', cursive", "Comic Sans"],
    ["Impact, 'Arial Black', sans-serif", "Impact"]
  ];

  const isObj = (v) => v && typeof v === "object" && !Array.isArray(v);

  function merge(base, over) {
    const out = Array.isArray(base) ? base.slice() : { ...base };
    if (!isObj(over)) return out;
    for (const k of Object.keys(over)) {
      if (isObj(base[k]) && isObj(over[k])) out[k] = merge(base[k], over[k]);
      else if (over[k] !== undefined) out[k] = over[k];
    }
    return out;
  }

  const clone = (o) => JSON.parse(JSON.stringify(o));

  const getPath = (obj, path) => path.split(".").reduce((o, k) => (o == null ? o : o[k]), obj);
  function setPath(obj, path, value) {
    const keys = path.split(".");
    let o = obj;
    for (let i = 0; i < keys.length - 1; i++) {
      if (!isObj(o[keys[i]])) o[keys[i]] = {};
      o = o[keys[i]];
    }
    o[keys[keys.length - 1]] = value;
  }

  // A "look" is everything visual: it leaves out your layout, pins, notes and privacy settings.
  const NOT_LOOK = ["enabled", "sections", "notes", "pins", "streamer", "friendAlerts"];
  function lookOf(settings) {
    const look = clone(settings);
    for (const k of NOT_LOOK) delete look[k];
    return look;
  }
  function applyLook(settings, look) {
    const clean = clone(look || {});
    for (const k of NOT_LOOK) delete clean[k];
    return merge(settings, clean);
  }

  // Share codes: compressed, URL-safe text such as "FONTIAL-..."
  const b64u = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const unb64u = (str) => Uint8Array.from(atob(str.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
  async function pipe(bytes, stream) {
    const out = new Response(new Blob([bytes]).stream().pipeThrough(stream));
    return new Uint8Array(await out.arrayBuffer());
  }
  async function encodeLook(settings) {
    const look = lookOf(settings);
    if (look.bg && look.bg.type === "upload") look.bg.type = "gradient"; // uploaded pictures are too big to share
    const bytes = new TextEncoder().encode(JSON.stringify({ v: 1, look: diff(look, lookOf(DEFAULTS)) || {} }));
    return "FONTIAL-" + b64u(await pipe(bytes, new CompressionStream("deflate-raw")));
  }
  // only keep values that differ from the defaults, so codes stay short
  function diff(obj, base) {
    if (isObj(obj) && isObj(base)) {
      const out = {};
      for (const k of Object.keys(obj)) {
        const d = diff(obj[k], base[k]);
        if (d !== undefined) out[k] = d;
      }
      return Object.keys(out).length ? out : undefined;
    }
    return JSON.stringify(obj) === JSON.stringify(base) ? undefined : obj;
  }

  async function decodeLook(code) {
    const m = /FONTIAL-([A-Za-z0-9_-]+)/.exec(String(code || "").replace(/\s+/g, ""));
    if (!m) throw new Error("That isn't a Fontial theme code");
    const json = new TextDecoder().decode(await pipe(unb64u(m[1]), new DecompressionStream("deflate-raw")));
    const data = JSON.parse(json);
    if (!data || typeof data.look !== "object") throw new Error("That theme code is damaged");
    // a code describes a whole look, so anything it leaves out goes back to the default
    return merge(lookOf(DEFAULTS), data.look);
  }

  // Random but good-looking theme for the "Surprise me" button
  const SURPRISE_FONTS = ["", "", "Poppins", "Nunito", "Fredoka", "Quicksand", "Baloo 2", "Rubik", "Outfit", "Lexend"];
  function surpriseLook() {
    const r = (a, b) => a + Math.random() * (b - a);
    const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
    const hsl = (h, s, l) => {
      s /= 100; l /= 100;
      const k = (n) => (n + h / 30) % 12;
      const a = s * Math.min(l, 1 - l);
      const f = (n) => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))));
      return "#" + [f(0), f(8), f(4)].map((x) => x.toString(16).padStart(2, "0")).join("");
    };
    const h = Math.round(r(0, 360));
    const h2 = (h + pick([30, 45, 60, 150, 180, 210])) % 360;
    const glass = Math.random() < 0.45;
    const dark = Math.random() < 0.75;
    return {
      useAccent: true,
      accent: glass && Math.random() < 0.4 ? "#ffffff" : hsl((h + 180) % 360, r(75, 95), r(55, 65)),
      useTextColor: true,
      textColor: "#ffffff",
      font: "",
      googleFont: pick(SURPRISE_FONTS),
      bg: {
        type: "gradient",
        gradFrom: hsl(h, r(60, 90), dark ? r(12, 30) : r(45, 60)),
        gradTo: hsl(h2, r(60, 90), dark ? r(30, 50) : r(55, 70)),
        gradAngle: pick([90, 120, 135, 160, 180, 210]),
        animate: !glass && Math.random() < 0.3,
        dim: dark ? Math.round(r(0, 20)) : Math.round(r(15, 35)),
        blur: 0
      },
      ...(Math.random() < 0.35 ? { bg: { type: "wallpaper", wallpaper: pick(WALLPAPERS)[0], dim: Math.round(r(10, 30)), blur: 0, animate: false } } : {}),
      panels: { enabled: true, color: hsl(h, r(20, 40), r(6, 12)), opacity: Math.round(r(60, 85)), radius: pick([10, 14, 18, 22, 26]), glass: true },
      glass: { enabled: glass, style: pick(["ios", "ios", "clear", "light", "dark"]), blur: Math.round(r(16, 30)), refraction: false, shine: true, bars: true },
      effects: { type: Math.random() < 0.35 ? pick(["snow", "stars", "bubbles", "fireflies", "sakura"]) : "none", density: 40, speed: 100, front: false }
    };
  }

  // A preset as a complete look: resets the things a preset doesn't mention (animation, glass, fonts)
  function presetLook(name) {
    const p = PRESETS[name] || {};
    return merge({
      useAccent: true, useTextColor: true, textColor: "#ffffff", font: "", googleFont: "",
      bg: { animate: false, blur: 0 },
      panels: { enabled: true, glass: true, radius: 14 },
      glass: { enabled: false }
    }, clone(p));
  }

  // Built-in wallpapers (extension/wallpapers/<id>.svg)
  const WALLPAPERS = [
    ["aurora", "Aurora"], ["sunset", "Sunset hills"], ["ocean", "Ocean"], ["starry", "Starry night"],
    ["neon", "Neon grid"], ["mountains", "Mountains"], ["candy", "Candy"], ["galaxy", "Galaxy"],
    ["forest", "Misty forest"], ["blocks", "Blocks"], ["dunes", "Desert"], ["clouds", "Clouds"]
  ];
  const wallpaperUrl = (id) => {
    const ok = WALLPAPERS.some(([w]) => w === id) ? id : WALLPAPERS[0][0];
    return chrome.runtime.getURL(`wallpapers/${ok}.svg`);
  };

  const KEY = "fontial_settings";
  const PROFILES_KEY = "fontial_profiles";
  const IMG_KEY = "fontial_bgImage";
  const DETECTED_KEY = "fontial_detected";

  const storageGet = (keys) => new Promise((r) => chrome.storage.local.get(keys, r));
  const storageSet = (obj) => new Promise((r) => chrome.storage.local.set(obj, r));

  // One-off fix for older versions: liquid refraction and an animated gradient under glass
  // made some computers lag badly, so they're switched off once.
  const PERF_VERSION = 1;
  async function load() {
    const data = await storageGet([KEY]);
    const saved = data[KEY] || {};
    const s = merge(clone(DEFAULTS), saved);
    if ((saved._perf || 0) < PERF_VERSION) {
      s._perf = PERF_VERSION;
      s.glass.refraction = false;
      if (s.glass.enabled) s.bg.animate = false;
      if (data[KEY]) await storageSet({ [KEY]: s });
    }
    // 1.8.0: the new iPhone glass replaces the old "Clear" tint once (it can be picked again)
    if (!saved._ios && data[KEY]) {
      s._ios = 1;
      if (s.glass.style === "clear") s.glass.style = "ios";
      await storageSet({ [KEY]: s });
    }
    return s;
  }
  const save = (settings) => storageSet({ [KEY]: settings });

  globalThis.FONTIAL = {
    DEFAULTS, PRESETS, FONTS, WALLPAPERS, wallpaperUrl, KEY, IMG_KEY, DETECTED_KEY, PROFILES_KEY,
    lookOf, applyLook, encodeLook, decodeLook, surpriseLook, presetLook,
    merge, clone, getPath, setPath, load, save, storageGet, storageSet
  };
})();
