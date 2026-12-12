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
      type: "gradient", // none | color | gradient | image | upload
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
      hideFriends: false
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
      style: "clear",    // clear | light | dark
      blur: 22,          // px
      refraction: true,  // liquid lens distortion (Chromium browsers)
      bars: true,        // also glass the top bar, sidebar & buttons
      shine: true        // specular edge highlight
    },

    showEditButton: true,
    customCss: ""
  };

  const PRESETS = {
    "Liquid Glass": {
      accent: "#ffffff",
      useTextColor: true,
      textColor: "#ffffff",
      glass: { enabled: true, style: "clear", blur: 22, refraction: true, bars: true, shine: true },
      panels: { radius: 26 },
      bg: { type: "gradient", gradFrom: "#4f7cff", gradTo: "#ff6fb5", gradAngle: 135, animate: true, dim: 0, blur: 0 }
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

  const KEY = "fontial_settings";
  const IMG_KEY = "fontial_bgImage";
  const DETECTED_KEY = "fontial_detected";

  const storageGet = (keys) => new Promise((r) => chrome.storage.local.get(keys, r));
  const storageSet = (obj) => new Promise((r) => chrome.storage.local.set(obj, r));

  async function load() {
    const data = await storageGet([KEY]);
    return merge(clone(DEFAULTS), data[KEY] || {});
  }
  const save = (settings) => storageSet({ [KEY]: settings });

  globalThis.FONTIAL = {
    DEFAULTS, PRESETS, FONTS, KEY, IMG_KEY, DETECTED_KEY,
    merge, clone, getPath, setPath, load, save, storageGet, storageSet
  };
})();
