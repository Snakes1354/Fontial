// Fontial content script: applies the user's homepage customisation to roblox.com.
(() => {
  const F = globalThis.FONTIAL;
  if (!F || window.__fontialLoaded) return;
  window.__fontialLoaded = true;

  const html = document.documentElement;
  let S = F.clone(F.DEFAULTS);
  let bgImage = "";
  let editing = false;
  let lastPath = location.pathname;
  let lastDetected = "";
  let sections = []; // [{ key, el }]
  let notesTimer = null;

  // ---------- helpers ----------
  const $ = (sel, root = document) => root.querySelector(sel);
  const clamp = (n, a, b) => Math.min(b, Math.max(a, Number(n) || 0));

  function hexToRgb(hex) {
    const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(hex || "").trim());
    if (!m) return "0,0,0";
    let h = m[1];
    if (h.length === 3) h = h.split("").map((c) => c + c).join("");
    const n = parseInt(h, 16);
    return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
  }
  const safeColor = (c, fallback) => (/^#[0-9a-f]{3,8}$/i.test(String(c || "")) ? c : fallback);

  function cssUrl(u) {
    u = String(u || "").trim();
    if (!/^(https?:|data:image\/)/i.test(u)) return "";
    return `url("${u.replace(/["\\\n\r]/g, (c) => encodeURIComponent(c))}")`;
  }

  function isHome() {
    const p = location.pathname.toLowerCase().replace(/\/+$/, "");
    return p === "" || p === "/home" || /^\/[a-z]{2}(-[a-z]{2,4})?\/home$/.test(p);
  }

  const isOurs = (node) =>
    node && node.nodeType === 1
      ? !!node.closest("#fontial-widget, #fontial-bg, .fontial-servers, #fontial-fab, #fontial-editbar, #fontial-style, #fontial-gfont, #fontial-glass-svg, .fontial-toolbar, .fontial-ui")
      : !!(node && node.parentElement && isOurs(node.parentElement));

  // ---------- CSS ----------
  function buildCss() {
    const T = "html.fontial-theme";
    const H = "html.fontial-on.fontial-home";
    const out = [];
    const accent = safeColor(S.accent, "#00a2ff");
    const text = safeColor(S.textColor, "#ffffff");
    const p = S.panels;
    const radius = clamp(p.radius, 0, 40);

    const on = parseInt(accent.slice(1), 16);
    const lum = /^#[0-9a-f]{6}$/i.test(accent) ? (0.2126 * (on >> 16 & 255) + 0.7152 * (on >> 8 & 255) + 0.0722 * (on & 255)) / 255 : 0;
    out.push(`html.fontial-on{--fontial-on-accent:${lum > 0.6 ? "#14151f" : "#ffffff"};}`);
    out.push(`html.fontial-on{--fontial-accent:${accent};--fontial-accent-rgb:${hexToRgb(accent)};--fontial-text:${text};--fontial-radius:${radius}px;--fontial-panel:rgba(${hexToRgb(p.color)},${clamp(p.opacity, 0, 100) / 100});}`);

    // Background
    if (S.bg.type !== "none") {
      out.push(`${T}, ${T} body, ${T} #rbx-body, ${T} #wrap, ${T} #container-main, ${T} .container-main, ${T} #container-main > .content, ${T} #content, ${T} #HomeContainer, ${T} .home-container{background-color:transparent!important;background-image:none!important;}`);
      out.push(backgroundCss(T));
    }

    // Font
    let font = S.font;
    const gf = String(S.googleFont || "").replace(/[^A-Za-z0-9 ]/g, "").trim();
    if (gf) font = `'${gf}', sans-serif`;
    if (font) {
      out.push(`${T} body, ${T} body :is(h1,h2,h3,h4,h5,h6,p,span,a,div,button,input,textarea,select,li,label,td,th):not([class*="icon"]){font-family:${font.replace(/[;{}<>]/g, "")}!important;}`);
    }

    // Accent
    if (S.useAccent) {
      out.push(`${T} :is(.btn-primary-xs,.btn-primary-sm,.btn-primary-md,.btn-primary-lg,.btn-growth-xs,.btn-growth-sm,.btn-growth-md,.btn-growth-lg,.btn-cta-md,.btn-cta-lg){background-color:var(--fontial-accent)!important;border-color:var(--fontial-accent)!important;}`);
      out.push(`${T} :is(a.text-link,.text-link,.see-all-link,.btn-more,.container-header a.btn-secondary-xs){color:var(--fontial-accent)!important;}`);
      out.push(`${T} ::selection{background:rgba(var(--fontial-accent-rgb),.45);}`);
      out.push(`${T} .rbx-header{box-shadow:0 2px 0 rgba(var(--fontial-accent-rgb),.65);}`);
    }

    // Text colour
    if (S.useTextColor) {
      out.push(`${T} :is(.fontial-section, .container-header, .home-header-container, #HomeContainer > h1, .home-header) :is(h1,h2,h3,h4,p,span,a,div,.game-card-name,.text-label,.info-label,.text-overflow):not(.icon):not([class*="btn-"]){color:var(--fontial-text)!important;}`);
    }

    // Content scale
    if (Number(S.contentScale) && Number(S.contentScale) !== 100) {
      out.push(`${T} #container-main{zoom:${clamp(S.contentScale, 50, 200) / 100};}`);
    }

    // Panels (homepage sections)
    if (p.enabled) {
      out.push(`${H} .fontial-section{background:var(--fontial-panel)!important;border-radius:var(--fontial-radius)!important;padding:14px 18px!important;margin-bottom:18px!important;border:1px solid rgba(255,255,255,.07);box-shadow:0 8px 28px rgba(0,0,0,.25);${p.glass ? "backdrop-filter:blur(14px) saturate(1.2);-webkit-backdrop-filter:blur(14px) saturate(1.2);" : ""}box-sizing:border-box;}`);
    }
    if (p.roundThumbs) {
      out.push(`${H} .fontial-section :is(.game-card-thumb-container,.game-card-thumb,.game-card-thumb-container img,.thumbnail-2d-container:not([class*="avatar"]),.game-tile img){border-radius:${Math.min(radius, 16)}px!important;}`);
    }

    if (S.glass && S.glass.enabled) out.push(buildGlassCss(radius));

    // Layout
    const L = S.layout;
    if (L.width === "wide") out.push(`${T} #container-main > .content, ${T} #container-main .content{max-width:1600px!important;width:auto!important;}`);
    if (L.width === "full") out.push(`${T} #container-main > .content, ${T} #container-main .content{max-width:none!important;width:auto!important;padding-left:24px!important;padding-right:24px!important;}`);
    if (L.compact) out.push(`${H} .fontial-section{padding:8px 12px!important;margin-bottom:8px!important;} ${H} #fontial-widget{padding:14px 18px!important;}`);
    if (L.hideSidebar) out.push(`${T} :is(#navigation,.rbx-left-col){display:none!important;} ${T} :is(#container-main,.container-main,#wrap){margin-left:0!important;padding-left:0!important;}`);
    if (L.hideChat) out.push(`${T} :is(#chat-container,.chat-container,[data-testid="chat-container"]){display:none!important;}`);
    if (L.hideAds) out.push(`${T} :is(.abp,.abp-container,[id*="Skyscraper-Abp"],[id*="Leaderboard-Abp"],.ad-container,.ads-container,iframe[data-js-adtype]){display:none!important;}`);
    if (L.hideNativeHeader) out.push(`${H} :is(.home-header-container,.home-header,[data-testid="home-header"],#HomeContainer > .section:first-child:not(.fontial-section)){display:none!important;}`);

    // Page scrollbars: slim and see-through, in your text colour. Chrome only uses the
    // ::-webkit-scrollbar styles when an element doesn't set scrollbar-color/width itself.
    if (S.sidebar && S.sidebar.theme) {
      const thumb = `rgba(${hexToRgb(text)},.28)`, hover = `rgba(${hexToRgb(text)},.5)`;
      out.push(`${T}, ${T} *{scrollbar-color:auto!important;scrollbar-width:auto!important;}`);
      out.push(`${T} ::-webkit-scrollbar{width:10px;height:10px;background:transparent;}`);
      out.push(`${T} ::-webkit-scrollbar-track,${T} ::-webkit-scrollbar-corner{background:transparent;}`);
      out.push(`${T} ::-webkit-scrollbar-thumb{background:${thumb};border-radius:999px;border:3px solid transparent;background-clip:padding-box;}`);
      out.push(`${T} ::-webkit-scrollbar-thumb:hover{background:${hover};background-clip:padding-box;}`);
      out.push(`${T} ::-webkit-scrollbar-button{display:none;width:0;height:0;}`);
      // the page's own scrollbar sits outside the page, so "see-through" would show black: match the background instead
      const B = S.bg, dimA = clamp(B.dim, 0, 95) / 100;
      const strip = B.type === "gradient" ? `linear-gradient(rgba(0,0,0,${dimA}),rgba(0,0,0,${dimA})),linear-gradient(180deg,${safeColor(B.gradFrom, "#000")},${safeColor(B.gradTo, "#000")})`
        : B.type === "color" ? `linear-gradient(rgba(0,0,0,${dimA}),rgba(0,0,0,${dimA})),${safeColor(B.color, "#000")}` : "#14151f";
      out.push(`${T}::-webkit-scrollbar,${T} > body::-webkit-scrollbar{background:${strip}!important;}`);
      out.push(`@supports not selector(::-webkit-scrollbar){${T}, ${T} *{scrollbar-width:thin!important;scrollbar-color:${thumb} transparent!important;}}`);
    }

    // Roblox's left sidebar (found by its links, see markSidebar)
    if (S.sidebar && S.sidebar.theme && !(S.glass && S.glass.enabled && S.glass.bars)) {
      out.push(`${T} :is([data-fontial-sidebar],.rbx-header){background:var(--fontial-panel)!important;${p.glass ? "backdrop-filter:blur(14px) saturate(1.2);-webkit-backdrop-filter:blur(14px) saturate(1.2);" : ""}border-right:1px solid rgba(255,255,255,.07)!important;}`);
    }
    if (S.sidebar && S.sidebar.theme) {
      out.push(`${T} [data-fontial-sidebar] :is(a,span,div,p,li,button):not([class*="icon"]):not([class*="badge"]),${T} .rbx-header :is(a,span):not([class*="icon"]):not([class*="badge"]){color:var(--fontial-text)!important;}`);
      out.push(`${T} [data-fontial-sidebar] a:hover{background:rgba(var(--fontial-accent-rgb),.16)!important;border-radius:10px;}`);
      out.push(`${T} [data-fontial-sidebar] a[data-fontial-active]{background:rgba(var(--fontial-accent-rgb),.28)!important;border-radius:10px;box-shadow:inset 3px 0 0 var(--fontial-accent);}`);
    }
    if (L.hideSidebar) out.push(`${T} [data-fontial-sidebar]{display:none!important;}`);

    // Whole-site theme: the main column of every other page becomes one card, so text stays readable
    const P = "html.fontial-theme.fontial-sitepage :is(#fontial-none,[data-fontial-page])";
    if (p.enabled) {
      const glassOn = S.glass && S.glass.enabled;
      out.push(`${P}{background:var(--fontial-panel)!important;border-radius:var(--fontial-radius)!important;padding:16px 20px!important;margin-top:14px!important;margin-bottom:24px!important;` +
        `border:1px solid rgba(255,255,255,.07);box-shadow:0 8px 28px rgba(0,0,0,.25);box-sizing:border-box;` +
        `${p.glass || glassOn ? "backdrop-filter:blur(14px) saturate(1.2);-webkit-backdrop-filter:blur(14px) saturate(1.2);" : ""}}`);
    }
    if (S.useTextColor) {
      out.push(`${P} :is(h1,h2,h3,h4,h5,p,span,label,li,td,th,.text-label,.text-secondary,.font-header-1,.font-header-2,.text-name,.text-overflow,a:not([class*="btn"])):not([class*="icon"]):not([class*="btn-"]):not(input):not(:is(.dropdown-menu,.popover,.modal,[role="menu"],[role="dialog"],[role="listbox"]) *){color:var(--fontial-text)!important;}`);
    }
    if (p.roundThumbs) out.push(`${P} :is(.thumbnail-2d-container,.game-card-thumb-container,.item-card-thumb-container){border-radius:${Math.min(radius, 16)}px!important;overflow:hidden;}`);

    // Hidden / ordered sections
    out.push(`html:not(.fontial-editing) [data-fontial-hidden="1"]{display:none!important;}`);
    out.push(`html.fontial-editing [data-fontial-hidden="1"]{opacity:.35;filter:grayscale(1);}`);
    out.push(`.fontial-flex-parent{display:flex!important;flex-direction:column!important;}`);

    if (F.extras && F.extras.css) out.push(F.extras.css(S));
    if (F.more && F.more.css) out.push(F.more.css(S));
    if (S.customCss) out.push(String(S.customCss).replace(/<\/?style[^>]*>/gi, ""));
    return out.join("\n");
  }

  // iOS-style Liquid Glass. Layers: tinted translucent fill, heavy backdrop blur + saturation,
  // optional SVG lens refraction (Chromium), inner highlights and a specular gradient rim.
  function buildGlassCss(radius) {
    const g = S.glass;
    const G = "html.fontial-on.fontial-glass";
    const blur = clamp(g.blur, 4, 60);
    const ios = g.style === "ios";
    const fill = {
      ios: "linear-gradient(180deg, rgba(255,255,255,.14), rgba(255,255,255,.05) 45%, rgba(255,255,255,.08))",
      clear: "linear-gradient(135deg, rgba(255,255,255,.16), rgba(255,255,255,.04) 55%, rgba(255,255,255,.10))",
      light: "linear-gradient(135deg, rgba(255,255,255,.42), rgba(255,255,255,.22))",
      dark: "linear-gradient(135deg, rgba(30,32,45,.55), rgba(12,13,20,.42))"
    }[g.style] || "";
    const backdrop = ios ? `blur(${blur}px) saturate(210%) brightness(1.06) contrast(1.04)`
      : `blur(${blur}px) saturate(185%) brightness(${g.style === "dark" ? 0.9 : 1.08})`;
    const refr = g.refraction ? `backdrop-filter:url(#fontial-glass-lens) ${backdrop}!important;` : "";
    // iPhone style: almost no tint; the edges do the work. A bright lit edge top-left, a softer
    // one bottom-right and a thin glow just inside the rim read as light bending through thick glass.
    const shadow = ios
      ? `inset 1.5px 1.5px 0 -.5px rgba(255,255,255,.85),inset -1px -1px 0 -.5px rgba(255,255,255,.45),` +
        `inset 0 0 8px 1px rgba(255,255,255,.16),inset 0 -14px 24px -18px rgba(255,255,255,.35),` +
        `0 10px 34px rgba(0,0,0,.20),0 1px 3px rgba(0,0,0,.12)`
      : `inset 0 1px 1px rgba(255,255,255,.65),inset 0 -1px 1px rgba(255,255,255,.18),` +
        `inset 0 0 24px rgba(255,255,255,${g.style === "dark" ? .04 : .10}),0 12px 40px rgba(0,0,0,.22),0 2px 6px rgba(0,0,0,.10)`;
    const surface = `background:${fill}!important;` +
      `-webkit-backdrop-filter:${backdrop}!important;backdrop-filter:${backdrop}!important;${refr}` +
      `border:1px solid rgba(255,255,255,${ios ? .18 : g.style === "dark" ? .14 : .30})!important;` +
      `box-shadow:${shadow}!important;`;
    const rim = g.shine && ios ? `content:"";position:absolute;inset:0;border-radius:inherit;padding:1px;pointer-events:none;z-index:1;` +
      `background:conic-gradient(from 210deg,rgba(255,255,255,.95),rgba(255,255,255,.15) 18%,rgba(255,255,255,0) 32%,rgba(255,255,255,.12) 48%,rgba(255,255,255,.7) 52%,rgba(255,255,255,.1) 66%,rgba(255,255,255,0) 82%,rgba(255,255,255,.95));` +
      `-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude;`
      : g.shine ? `content:"";position:absolute;inset:0;border-radius:inherit;padding:1.5px;pointer-events:none;z-index:1;` +
      `background:linear-gradient(135deg,rgba(255,255,255,.95),rgba(255,255,255,.12) 30%,rgba(255,255,255,0) 50%,rgba(255,255,255,.10) 70%,rgba(255,255,255,.75));` +
      `-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude;` : "";
    const panels = `${G}.fontial-home :is(.fontial-section,#fontial-widget)`;
    const out = [];
    out.push(`${panels}{${surface}border-radius:${Math.max(radius, ios ? 28 : 18)}px!important;overflow:visible;}`);
    out.push(`${G}.fontial-home .fontial-section{position:relative;}`);
    if (rim) out.push(`${panels}::before{${rim}display:block!important;}`);
    // a soft highlight that follows the mouse, like light catching the glass as an iPhone tilts
    if (ios && g.shine) out.push(`${panels}::after{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;z-index:1;` +
      `background:radial-gradient(420px circle at var(--fontial-lx,20%) var(--fontial-ly,-10%),rgba(255,255,255,.16),rgba(255,255,255,0) 60%);}`);
    out.push(`${G} :is(.fontial-section,#fontial-widget) :is(h1,h2,h3,.fw-greet,.fw-time){text-shadow:0 1px 3px rgba(0,0,0,.18);}`);
    out.push(`${G} #fontial-widget .fw-time{color:inherit;}`);
    out.push(`${G} #fontial-widget .fw-notes{background:rgba(255,255,255,.10);border-color:rgba(255,255,255,.25);}`);
    // pills, floating button, edit UI
    // small pills get no backdrop blur of their own: dozens of blurred layers is what makes glass slow
    const pill = `background:rgba(255,255,255,${g.style === "dark" ? .10 : .18})!important;border:1px solid rgba(255,255,255,.35)!important;` +
      `box-shadow:inset 0 1px 1px rgba(255,255,255,.6),0 4px 14px rgba(0,0,0,.18)!important;color:#fff!important;`;
    out.push(`${G} :is(#fontial-widget .fw-links a,#fontial-fab,#fontial-editbar,#fontial-editbar button:not(.fe-done),.fontial-toolbar,.fontial-toolbar button){${pill}}`);
    if (ios) {
      // buttons swell slightly when pressed and spring back, as iPhone glass buttons do
      const press = `:is(#fontial-widget .fw-links a,#fontial-fab,.fontial-toolbar button${g.bars ? ",.btn-primary-md,.btn-primary-lg,.btn-growth-md,.btn-growth-lg,.btn-secondary-md,.btn-control-md,.btn-control-sm" : ""})`;
      out.push(`${G} ${press}{transition:transform .45s cubic-bezier(.3,1.7,.45,1),background .2s!important;}`);
      out.push(`${G} ${press}:active{transform:scale(1.07)!important;transition-duration:.15s!important;}`);
      out.push(`${G} #fontial-widget .fw-links a{border-radius:999px!important;}`);
    }
    out.push(`${G} #fontial-editbar{border-radius:22px!important;} ${G} .fontial-toolbar{border-radius:14px!important;}`);
    out.push(`${G} #fontial-widget .fw-links a:hover,${G} .fontial-toolbar button:hover{background:rgba(255,255,255,.32)!important;}`);
    if (g.bars) {
      const T = "html.fontial-glass.fontial-theme";
      out.push(`${T} :is(.rbx-header,#header .rbx-header,#navigation.rbx-left-col,.rbx-left-col,[data-fontial-sidebar]){background:${fill || "rgba(255,255,255,.12)"}!important;` +
        `-webkit-backdrop-filter:${backdrop}!important;backdrop-filter:${backdrop}!important;border-color:rgba(255,255,255,.2)!important;}`);
      out.push(`${T} .rbx-header{box-shadow:inset 0 -1px 0 rgba(255,255,255,.35),0 6px 24px rgba(0,0,0,.18)!important;}`);
      out.push(`${T} [data-fontial-sidebar]{border-right:1px solid rgba(255,255,255,.22)!important;box-shadow:inset -1px 0 0 rgba(255,255,255,.18),6px 0 24px rgba(0,0,0,.12)!important;}`);
      out.push(`${T} :is(.btn-primary-md,.btn-primary-lg,.btn-growth-md,.btn-growth-lg,.btn-secondary-md,.btn-control-md,.btn-control-sm,.btn-secondary-xs){${pill}border-radius:999px!important;}`);
      out.push(`${T} :is(.input-field,.form-control,input.navbar-search-input,.navbar-search input){background:rgba(255,255,255,.14)!important;border:1px solid rgba(255,255,255,.3)!important;border-radius:999px!important;}`);
    }
    return out.join("\n");
  }

  // SVG lens used for refraction: low-frequency noise displaces the blurred backdrop.
  function ensureGlassFilter() {
    let svg = document.getElementById("fontial-glass-svg");
    const want = S.enabled && S.glass && S.glass.enabled && S.glass.refraction;
    if (!want) { svg && svg.remove(); return; }
    if (svg || !document.body) return;
    svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.id = "fontial-glass-svg";
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("style", "position:absolute;width:0;height:0;overflow:hidden");
    svg.innerHTML =
      '<filter id="fontial-glass-lens" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">' +
      '<feTurbulence type="fractalNoise" baseFrequency="0.008 0.012" numOctaves="2" seed="7" result="noise"/>' +
      '<feGaussianBlur in="noise" stdDeviation="2" result="soft"/>' +
      '<feDisplacementMap in="SourceGraphic" in2="soft" scale="38" xChannelSelector="R" yChannelSelector="G"/>' +
      "</filter>";
    document.body.appendChild(svg);
  }

  function ensureStyle() {
    let el = document.getElementById("fontial-style");
    if (!el) {
      el = document.createElement("style");
      el.id = "fontial-style";
      (document.head || html).appendChild(el);
    } else if (document.head && el.parentNode !== document.head) {
      document.head.appendChild(el);
    }
    return el;
  }

  function ensureGoogleFont() {
    const gf = String(S.googleFont || "").replace(/[^A-Za-z0-9 ]/g, "").trim();
    let link = document.getElementById("fontial-gfont");
    if (!S.enabled || !gf) { link && link.remove(); return; }
    const href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(gf).replace(/%20/g, "+")}:wght@400;500;600;700;800&display=swap`;
    if (!link) {
      link = document.createElement("link");
      link.id = "fontial-gfont";
      link.rel = "stylesheet";
      (document.head || html).appendChild(link);
    }
    if (link.href !== href) link.href = href;
  }

  // ---------- background ----------
  // The background is painted on the <html> element itself, which is always underneath
  // everything on the page, whatever layout Roblox uses. Only a blurred picture needs a layer.
  function bgImageAndSize() {
    const b = S.bg;
    let image = "none", color = "#000", size = "cover", anim = "none";
    if (b.type === "color") color = safeColor(b.color, "#000");
    if (b.type === "gradient") {
      image = `linear-gradient(${clamp(b.gradAngle, 0, 360)}deg, ${safeColor(b.gradFrom, "#000")}, ${safeColor(b.gradTo, "#000")})`;
      // a moving background under glass forces every glass panel to re-blur each frame, so it stays still
      if (b.animate && !(S.glass && S.glass.enabled)) { size = "300% 300%"; anim = "fontial-pan 18s ease infinite"; }
    }
    if (b.type === "image") image = cssUrl(b.imageUrl) || "none";
    if (b.type === "upload") image = cssUrl(bgImage) || "none";
    if (b.type === "wallpaper") { image = `url("${F.wallpaperUrl(b.wallpaper)}")`; color = "#0b0d18"; }
    return { image, color, size, anim };
  }
  const needsBgLayer = () => S.bg.type !== "none" && clamp(S.bg.blur, 0, 40) > 0;

  function backgroundCss(T) {
    if (needsBgLayer()) return `${T}{background:#000!important;}`;
    const { image, color, size, anim } = bgImageAndSize();
    const dim = clamp(S.bg.dim, 0, 95) / 100;
    const shade = `linear-gradient(rgba(0,0,0,${dim}),rgba(0,0,0,${dim}))`;
    const layers = image === "none" ? shade : `${shade},${image}`;
    const sizes = image === "none" ? "cover" : `cover,${size}`;
    return `${T}{background-color:${color}!important;background-image:${layers}!important;background-size:${sizes}!important;` +
      `background-position:center!important;background-repeat:no-repeat!important;background-attachment:fixed!important;min-height:100%;` +
      (anim !== "none" ? `animation:${anim};` : "") + `}`;
  }

  function ensureBackground() {
    let bg = document.getElementById("fontial-bg");
    const on = S.enabled && html.classList.contains("fontial-theme") && needsBgLayer();
    if (!on) { bg && bg.remove(); return; }
    if (!document.body) return;
    if (!bg) {
      bg = document.createElement("div");
      bg.id = "fontial-bg";
      bg.innerHTML = '<div class="fontial-bg-inner"></div>';
      document.body.prepend(bg);
    }
    const inner = bg.firstElementChild;
    const b = S.bg;
    const { image, color, size, anim } = bgImageAndSize();
    const blur = clamp(b.blur, 0, 40);
    Object.assign(inner.style, {
      backgroundColor: color,
      backgroundImage: image,
      backgroundSize: size,
      animation: anim,
      filter: blur ? `blur(${blur}px)` : "none",
      inset: blur ? `-${blur * 2}px` : "0"
    });
    bg.style.setProperty("--fontial-dim", String(clamp(b.dim, 0, 95) / 100));
  }

  // ---------- sidebar ----------
  // Roblox's newer layout has no stable class names on its left sidebar, so it's found by what it
  // holds: a narrow column on the left with links to Home, Avatar, Friends, Messages and so on.
  const NAV_RE = /^\/(home|my\/avatar|users\/friends|my\/messages|inventory|communities|groups|trades?|catalog|charts|discover|users\/\d+\/profile|users\/profile|transactions|robux|giftcards|sandbox|themes|newsroom)(\/|\?|$)/i;
  let sidebarEl = null;
  let sidebarTried = 0;
  let sidebarRetries = 0;
  function findSidebar() {
    const classic = $("#navigation.rbx-left-col") || $(".rbx-left-col");
    if (classic) return classic;
    const links = [...document.querySelectorAll("a[href]")].filter((a) => {
      if (isOurs(a) || a.closest(".rbx-header, #header, header")) return false;
      let path = "";
      try { const u = new URL(a.href, location.href); if (!/roblox\.com$/.test(u.hostname)) return false; path = u.pathname.replace(/^\/[a-z]{2}(-[a-z]{2,4})?(?=\/)/i, ""); } catch { return false; }
      if (!NAV_RE.test(path)) return false;
      const r = a.getBoundingClientRect();
      return r.width > 0 && r.left < 320 && r.right < 420;
    });
    if (links.length < 4) return null;
    // the smallest box that holds them all…
    let box = links[0].parentElement;
    while (box && !links.every((a) => box.contains(a))) box = box.parentElement;
    if (!box || box === document.body || box === html) return null;
    // …widened to the full column while it stays a narrow strip on the left
    for (let up = box.parentElement; up && up !== document.body && up !== html; up = up.parentElement) {
      const r = up.getBoundingClientRect();
      if (r.width > 380 || r.left > 40) break;
      box = up;
    }
    const r = box.getBoundingClientRect();
    return r.width >= 40 && r.width <= 380 && r.left < 60 ? box : null;
  }
  function markSidebar() {
    const want = S.enabled && html.classList.contains("fontial-theme") && ((S.sidebar && S.sidebar.theme) || S.layout.hideSidebar || (S.glass.enabled && S.glass.bars));
    if (!want) {
      if (sidebarEl) { sidebarEl.removeAttribute("data-fontial-sidebar"); sidebarEl = null; }
      document.querySelectorAll("[data-fontial-active]").forEach((a) => a.removeAttribute("data-fontial-active"));
      return;
    }
    if (!sidebarEl || !sidebarEl.isConnected || (!sidebarEl.offsetWidth && !S.layout.hideSidebar)) {
      if (sidebarEl) sidebarEl.removeAttribute("data-fontial-sidebar");
      sidebarEl = null;
      if (Date.now() - sidebarTried < 3000) return; // looking costs a little, so not on every change
      sidebarTried = Date.now();
      sidebarEl = S.layout.hideSidebar ? (document.querySelector("[data-fontial-sidebar]") || findSidebar()) : findSidebar();
      if (sidebarEl) sidebarEl.setAttribute("data-fontial-sidebar", "");
      else if (sidebarRetries++ < 10) setTimeout(scheduleScan, 3100); // the page may still be loading
    }
    if (!sidebarEl) return;
    const here = location.pathname.replace(/\/+$/, "").toLowerCase() || "/home";
    for (const a of sidebarEl.querySelectorAll("a[href]")) {
      let p = "";
      try { p = new URL(a.href, location.href).pathname.replace(/\/+$/, "").toLowerCase(); } catch {}
      const on = !!p && p !== "/" && (here === p || (p !== "/home" && here.startsWith(p + "/")));
      if (on !== a.hasAttribute("data-fontial-active")) a.toggleAttribute("data-fontial-active", on);
    }
  }

  // ---------- whole-site theme ----------
  let pageEl = null;
  function markSitePage(home) {
    const want = S.enabled && S.scope === "site" && !home;
    html.classList.toggle("fontial-sitepage", want);
    const el = want ? ($("#container-main > .content") || $("#container-main") || $("main")) : null;
    if (pageEl && pageEl !== el) pageEl.removeAttribute("data-fontial-page");
    pageEl = el;
    if (el && !el.hasAttribute("data-fontial-page")) el.setAttribute("data-fontial-page", "");
  }

  // ---------- section detection ----------
  function homeRoot() {
    return $("#HomeContainer") || $(".home-container") || $("#place-list") ||
      $('[data-testid="home-page"]') || $("#container-main > .content") || $("#container-main") || $("main");
  }

  function headingKey(h) {
    let t = (h.textContent || "").replace(/\s+/g, " ").trim();
    t = t.replace(/\bSee All\b.*$/i, "").replace(/\(\s*[\d,]+\s*\)\s*$/, "").replace(/[\s:›>→]+$/, "").trim();
    return t.slice(0, 60);
  }

  function detectSections() {
    const root = homeRoot();
    if (!root) return [];
    const bad = ".game-card, .game-card-container, .game-tile, li, [class*='card-name'], [class*='tile-name']";
    const pick = (sel) => [...root.querySelectorAll(sel)].filter((h) => !isOurs(h) && !h.closest(bad) && headingKey(h));
    let heads = pick("h2");
    if (!heads.length) heads = pick("h3");

    const found = [];
    const seen = new Map();
    for (const h of heads) {
      let el = h;
      while (el.parentElement && el.parentElement !== root && el.parentElement !== document.body) {
        const parent = el.parentElement;
        let count = 0;
        for (const o of heads) if (parent.contains(o) && ++count > 1) break;
        if (count > 1) break;
        el = parent;
      }
      if (found.some((f) => f.el === el)) continue;
      let key = headingKey(h);
      const n = (seen.get(key) || 0) + 1;
      seen.set(key, n);
      if (n > 1) key = `${key} #${n}`;
      found.push({ key, el });
    }
    // Safety: a "row" that holds most of the page's games, or our own widget, isn't a row:
    // it means the page layout wasn't understood, and hiding it would blank the homepage.
    const games = (el) => el.querySelectorAll("a[href*='/games/']").length;
    const total = games(root);
    const widget = document.getElementById("fontial-widget");
    const rootH = root.getBoundingClientRect().height || 1;
    return found.filter(({ el }) => {
      if (widget && el.contains(widget)) return false;
      if (el.contains(root) || el === root) return false;
      if (total >= 12 && games(el) > total * 0.6) return false;
      if (found.length > 1 && el.getBoundingClientRect().height > rootH * 0.8) return false;
      return true;
    });
  }

  const friendsRe = /^(friends|connections)\b/i;
  const isHidden = (key) => S.sections.hidden.includes(key) || (S.layout.hideFriends && friendsRe.test(key));

  function effectiveOrder(list) {
    const ord = S.sections.order || [];
    return list
      .map((s, i) => ({ ...s, o: ord.includes(s.key) ? ord.indexOf(s.key) : 1000 + i }))
      .sort((a, b) => a.o - b.o);
  }

  function setAttr(el, name, val) {
    if (val == null) { if (el.hasAttribute(name)) el.removeAttribute(name); }
    else if (el.getAttribute(name) !== val) el.setAttribute(name, val);
  }

  function applySections() {
    const home = S.enabled && isHome();
    // clear old marks
    document.querySelectorAll("[data-fontial-key]").forEach((el) => {
      if (!home || !sections.some((s) => s.el === el)) {
        el.classList.remove("fontial-section");
        setAttr(el, "data-fontial-key", null);
        setAttr(el, "data-fontial-hidden", null);
        el.style.order = "";
        el.querySelector(":scope > .fontial-toolbar")?.remove();
      }
    });
    document.querySelectorAll(".fontial-flex-parent").forEach((p) => {
      if (!home || !(S.sections.order || []).length) p.classList.remove("fontial-flex-parent");
    });
    if (!home) return;

    const ordered = effectiveOrder(sections);
    const useOrder = (S.sections.order || []).length > 0;
    ordered.forEach((s, i) => {
      const el = s.el;
      if (!el.classList.contains("fontial-section")) el.classList.add("fontial-section");
      setAttr(el, "data-fontial-key", s.key);
      setAttr(el, "data-fontial-hidden", isHidden(s.key) ? "1" : null);
      const o = useOrder ? String(i + 1) : "";
      if (el.style.order !== o) el.style.order = o;
      if (useOrder && el.parentElement && !el.parentElement.classList.contains("fontial-flex-parent")) {
        el.parentElement.classList.add("fontial-flex-parent");
      }
      // edit toolbar
      let bar = el.querySelector(":scope > .fontial-toolbar");
      if (editing) {
        if (!bar) {
          bar = document.createElement("div");
          bar.className = "fontial-toolbar";
          bar.innerHTML =
            '<span class="ft-name"></span>' +
            '<button data-act="up" title="Move up">▲</button>' +
            '<button data-act="down" title="Move down">▼</button>' +
            '<button data-act="toggle" class="ft-eye"></button>';
          el.appendChild(bar);
        }
        bar.dataset.key = s.key;
        const nm = bar.querySelector(".ft-name");
        if (nm.textContent !== s.key) nm.textContent = s.key;
        const eye = bar.querySelector(".ft-eye");
        const label = isHidden(s.key) ? "Show" : "Hide";
        if (eye.textContent !== label) eye.textContent = label;
      } else if (bar) {
        bar.remove();
      }
    });
  }

  function reportDetected() {
    if (!isHome()) return;
    const keys = sections.map((s) => s.key);
    const json = JSON.stringify(keys);
    if (json === lastDetected || !keys.length) return;
    lastDetected = json;
    F.storageSet({ [F.DETECTED_KEY]: { keys, at: Date.now() } });
  }

  // ---------- widget ----------
  function userName() {
    const m = $('meta[name="user-data"]');
    if (S.streamer && S.streamer.enabled && S.streamer.names) return "Player";
    return (m && (m.getAttribute("data-displayname") || m.getAttribute("data-name"))) || "friend";
  }
  function timeGreeting() {
    const h = new Date().getHours();
    if (h >= 5 && h < 12) return "Good morning";
    if (h >= 12 && h < 17) return "Good afternoon";
    if (h >= 17 && h < 22) return "Good evening";
    return "Good night";
  }
  const fill = (t) => String(t || "")
    .replace(/\{name\}/gi, userName())
    .replace(/\{greeting\}/gi, timeGreeting())
    .replace(/\{day\}/gi, new Date().toLocaleDateString(undefined, { weekday: "long" }));

  function parseLinks(text) {
    return String(text || "").split("\n").map((line) => {
      const i = line.indexOf("|");
      if (i < 0) return null;
      const label = line.slice(0, i).trim();
      const url = line.slice(i + 1).trim();
      if (!label || !/^https?:\/\//i.test(url)) return null;
      return { label, url };
    }).filter(Boolean).slice(0, 16);
  }

  let pushed = null;
  let widgetRO = null;
  function unpush() {
    if (pushed) pushed.classList.remove("fontial-pushed");
    pushed = null;
    html.style.removeProperty("--fontial-wh");
  }

  function placeWidget(root) {
    const w = document.getElementById("fontial-widget");
    if (!w || !root) return;
    if (pushed !== root) { unpush(); pushed = root; }
    if (!root.classList.contains("fontial-pushed")) root.classList.add("fontial-pushed");
    if (!widgetRO && window.ResizeObserver) {
      widgetRO = new ResizeObserver(() => { if (pushed) placeWidget(pushed); });
      widgetRO.observe(w);
    }
    // line the card up with the homepage rows if we found them, otherwise with the column
    const rr = root.getBoundingClientRect();
    let left = rr.left + 16, right = rr.right - 16;
    const rows = sections.filter((x) => x.el.isConnected && x.el.offsetParent).map((x) => x.el.getBoundingClientRect()).filter((r) => r.width > 200);
    if (rows.length) {
      left = Math.min(...rows.map((r) => r.left));
      right = Math.max(...rows.map((r) => r.right));
    }
    const width = Math.max(280, right - left);
    const top = rr.top + 12;
    const want = { left: left + window.scrollX, top: top + window.scrollY };
    if (w.style.width !== width + "px") w.style.width = width + "px";
    if (w.style.left !== want.left + "px") w.style.left = want.left + "px";
    if (w.style.top !== want.top + "px") w.style.top = want.top + "px";
    // if <body> is offset or positioned, nudge the card to where we meant it to be
    const got = w.getBoundingClientRect();
    const dx = Math.round(left - got.left), dy = Math.round(top - got.top);
    if (dx || dy) { w.style.left = want.left + dx + "px"; w.style.top = want.top + dy + "px"; }
    const h = Math.round(w.offsetHeight) + "px";
    if (html.style.getPropertyValue("--fontial-wh") !== h) html.style.setProperty("--fontial-wh", h);
  }
  window.addEventListener("resize", () => { if (pushed) placeWidget(pushed); });

  function setText(el, t) { if (el && el.textContent !== t) el.textContent = t; }
  function show(el, on) { if (el) el.hidden = !on; }

  function ensureWidget() {
    let w = document.getElementById("fontial-widget");
    const G = S.greeting, Lk = S.links, N = S.notes;
    const want = S.enabled && isHome() && (G.enabled || Lk.enabled || N.enabled || G.showClock ||
      (S.pins && S.pins.enabled && S.pins.list && S.pins.list.length > 0) ||
      (S.friendsOnline && S.friendsOnline.enabled) || (S.playtime && S.playtime.enabled && S.playtime.show) ||
      (S.search && S.search.enabled) || (S.recent && S.recent.enabled));
    if (!want) { w && w.remove(); unpush(); return; }
    const root = homeRoot();
    if (!root || root === document.body) return;
    if (!w) {
      w = document.createElement("div");
      w.id = "fontial-widget";
      w.innerHTML =
        '<div class="fw-main"><div class="fw-greet"></div><div class="fw-sub"></div><div class="fw-links"></div></div>' +
        '<div class="fw-side"><div class="fw-clock"><div class="fw-time"></div><div class="fw-date"></div></div>' +
        '<textarea class="fw-notes" placeholder="Notes, to-dos, game codes…" spellcheck="false"></textarea></div>';
      w.querySelector(".fw-notes").addEventListener("input", (e) => {
        S.notes.text = e.target.value;
        clearTimeout(notesTimer);
        notesTimer = setTimeout(() => F.save(S), 400);
      });
    }
    // The card lives in <body>, outside Roblox's own layout, and floats over the top of the
    // homepage column. The column gets extra top padding so its content starts below the card.
    if (w.parentNode !== document.body) document.body.appendChild(w);
    placeWidget(root);

    show(w.querySelector(".fw-greet"), G.enabled);
    show(w.querySelector(".fw-sub"), G.enabled && !!G.subtitle);
    setText(w.querySelector(".fw-greet"), fill(G.text));
    setText(w.querySelector(".fw-sub"), fill(G.subtitle));

    const linksEl = w.querySelector(".fw-links");
    const links = Lk.enabled ? parseLinks(Lk.list) : [];
    const sig = JSON.stringify(links);
    if (linksEl.dataset.sig !== sig) {
      linksEl.dataset.sig = sig;
      linksEl.replaceChildren(...links.map((l) => {
        const a = document.createElement("a");
        a.href = l.url;
        a.textContent = l.label;
        a.rel = "noopener";
        return a;
      }));
    }
    show(linksEl, links.length > 0);

    show(w.querySelector(".fw-clock"), G.showClock || G.showDate);
    show(w.querySelector(".fw-time"), G.showClock);
    show(w.querySelector(".fw-date"), G.showDate);
    const notes = w.querySelector(".fw-notes");
    show(notes, N.enabled);
    if (document.activeElement !== notes && notes.value !== (N.text || "")) notes.value = N.text || "";
    show(w.querySelector(".fw-side"), G.showClock || G.showDate || N.enabled);
    tick();
  }

  function tick() {
    const w = document.getElementById("fontial-widget");
    if (!w) return;
    const now = new Date();
    const G = S.greeting;
    setText(w.querySelector(".fw-time"), now.toLocaleTimeString(undefined, {
      hour: "numeric", minute: "2-digit", second: G.seconds ? "2-digit" : undefined, hour12: !!G.hour12
    }));
    setText(w.querySelector(".fw-date"), now.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" }));
  }

  // ---------- edit mode ----------
  function ensureEditUi() {
    const home = S.enabled && isHome();
    let fab = document.getElementById("fontial-fab");
    if (!home || !S.showEditButton || !document.body) { fab && fab.remove(); }
    else if (!fab) {
      fab = document.createElement("button");
      fab.id = "fontial-fab";
      fab.type = "button";
      fab.title = "Customize homepage layout (Fontial)";
      fab.innerHTML = '<span class="ff-icon">✎</span><span class="ff-label">Customize</span>';
      document.body.appendChild(fab);
    }
    let bar = document.getElementById("fontial-editbar");
    if (home && editing && document.body) {
      if (!bar) {
        bar = document.createElement("div");
        bar.id = "fontial-editbar";
        bar.innerHTML =
          '<span><b>Edit mode</b> — use ▲ ▼ to reorder sections and Hide / Show to toggle them.</span>' +
          '<button data-act="reset">Reset layout</button><button data-act="done" class="fe-done">Done</button>';
        document.body.appendChild(bar);
      }
    } else if (bar) bar.remove();
    html.classList.toggle("fontial-editing", home && editing);
  }

  function moveSection(key, dir) {
    const ordered = effectiveOrder(sections);
    const idx = ordered.findIndex((s) => s.key === key);
    if (idx < 0) return;
    const parent = ordered[idx].el.parentElement;
    let j = idx + dir;
    while (j >= 0 && j < ordered.length && ordered[j].el.parentElement !== parent) j += dir;
    if (j < 0 || j >= ordered.length) return;
    const keys = ordered.map((s) => s.key);
    [keys[idx], keys[j]] = [keys[j], keys[idx]];
    // keep any remembered keys for sections not currently on the page
    const extra = (S.sections.order || []).filter((k) => !keys.includes(k));
    S.sections.order = keys.concat(extra);
    commit();
  }

  function toggleSection(key) {
    if (S.layout.hideFriends && friendsRe.test(key)) {
      S.layout.hideFriends = false;
    } else if (S.sections.hidden.includes(key)) {
      S.sections.hidden = S.sections.hidden.filter((k) => k !== key);
    } else {
      S.sections.hidden = S.sections.hidden.concat(key);
    }
    commit();
  }

  function commit() {
    applyAll();
    F.save(S);
  }

  document.addEventListener("click", (e) => {
    const t = e.target instanceof Element ? e.target : null;
    if (!t) return;
    if (t.closest("#fontial-fab")) {
      e.preventDefault();
      editing = !editing;
      applyAll();
      return;
    }
    const btn = t.closest(".fontial-toolbar button, #fontial-editbar button");
    if (!btn) return;
    e.preventDefault();
    e.stopPropagation();
    const act = btn.dataset.act;
    const key = btn.closest(".fontial-toolbar")?.dataset.key;
    if (act === "up") moveSection(key, -1);
    else if (act === "down") moveSection(key, 1);
    else if (act === "toggle") toggleSection(key);
    else if (act === "reset") { S.sections.order = []; S.sections.hidden = []; S.layout.hideFriends = false; commit(); }
    else if (act === "done") { editing = false; applyAll(); }
  }, true);

  // ---------- iPhone glass: highlight follows the mouse ----------
  // Only the few glass panels get the two CSS variables, once per frame at most.
  let glassLightQueued = false, glassMouse = null;
  addEventListener("pointermove", (e) => {
    if (!S || !S.enabled || !S.glass || !S.glass.enabled || S.glass.style !== "ios" || !S.glass.shine) return;
    glassMouse = e;
    if (glassLightQueued) return;
    glassLightQueued = true;
    requestAnimationFrame(() => {
      glassLightQueued = false;
      if (!html.classList.contains("fontial-home")) return;
      for (const el of document.querySelectorAll(".fontial-section, #fontial-widget")) {
        const r = el.getBoundingClientRect();
        if (r.bottom < 0 || r.top > innerHeight || !r.width) continue;
        el.style.setProperty("--fontial-lx", Math.round(glassMouse.clientX - r.left) + "px");
        el.style.setProperty("--fontial-ly", Math.round(glassMouse.clientY - r.top) + "px");
      }
    });
  }, { passive: true });

  // ---------- main ----------
  function applyAll() {
    const home = isHome();
    html.classList.toggle("fontial-on", !!S.enabled);
    html.classList.toggle("fontial-home", home);
    html.classList.toggle("fontial-glass", !!S.enabled && !!(S.glass && S.glass.enabled));
    html.classList.toggle("fontial-theme", !!S.enabled && (S.scope === "site" || home));
    if (!home) editing = false;

    const css = S.enabled ? buildCss() : "";
    const styleEl = ensureStyle();
    if (styleEl.textContent !== css) styleEl.textContent = css;
    ensureGoogleFont();
    if (!document.body) return;
    ensureBackground();
    ensureGlassFilter();
    markSidebar();
    markSitePage(home);

    sections = S.enabled && home ? detectSections() : [];
    applySections();
    reportDetected();
    ensureWidget();
    ensureEditUi();
    if (home) writeDebug();
    if (F.more) F.more.apply(S, { home, theme: html.classList.contains("fontial-theme") });
    if (F.extras) {
      F.extras.apply(S, {
        home,
        theme: html.classList.contains("fontial-theme"),
        bgEl: document.getElementById("fontial-bg")
      });
    }
  }

  // ---------- debug info (for "Copy debug info" in the popup) ----------
  // Only page structure: tag names, ids and classes. No text, names or numbers from the page.
  let lastDebug = "";
  let debugAt = 0;
  function skeleton(el, depth) {
    if (!el || depth < 0) return null;
    const cls = typeof el.className === "string" ? el.className.trim().split(/\s+/).filter(Boolean).slice(0, 4).join(".") : "";
    const name = el.tagName.toLowerCase() + (el.id ? "#" + el.id : "") + (cls ? "." + cls : "");
    const kids = [...el.children].filter((c) => !/^(SCRIPT|STYLE|LINK|META|svg)$/i.test(c.tagName));
    if (!kids.length || depth === 0) return kids.length ? `${name} (+${kids.length})` : name;
    const shown = kids.slice(0, 12).map((c) => skeleton(c, depth - 1));
    if (kids.length > 12) shown.push(`… ${kids.length - 12} more`);
    return { [name]: shown };
  }
  const pageErrors = [];
  window.addEventListener("error", (e) => { if (pageErrors.length < 8) pageErrors.push(String(e.message || e.type).slice(0, 160)); }, true);
  window.addEventListener("unhandledrejection", (e) => { if (pageErrors.length < 8) pageErrors.push("promise: " + String(e.reason && e.reason.message || e.reason).slice(0, 160)); });

  const tagName = (el) => !el ? null : el.tagName.toLowerCase() + (el.id ? "#" + el.id : "") +
    (typeof el.className === "string" && el.className.trim() ? "." + el.className.trim().split(/\s+/).slice(0, 5).join(".") : "");
  function styleOf(el) {
    const c = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    return `${tagName(el)} [${c.display} pos:${c.position} z:${c.zIndex} op:${c.opacity} vis:${c.visibility} ${Math.round(r.width)}x${Math.round(r.height)}@${Math.round(r.left)},${Math.round(r.top)}]`;
  }
  // what is actually on top at a few points of the content area, and its ancestors
  function probe() {
    const out = [];
    const x = Math.round(window.innerWidth * 0.6);
    for (const y of [150, Math.round(window.innerHeight / 2)]) {
      const top = document.elementFromPoint(x, y);
      const chain = [];
      for (let el = top; el && chain.length < 8; el = el.parentElement) chain.push(styleOf(el));
      out.push({ at: [x, y], chain });
    }
    return out;
  }
  function writeDebug() {
    if (Date.now() - debugAt < 5000) return;
    debugAt = Date.now();
    const root = homeRoot();
    const hidden = (el) => !el || getComputedStyle(el).display === "none";
    const info = {
      version: chrome.runtime.getManifest().version,
      path: location.pathname,
      home: isHome(),
      root: root ? root.tagName.toLowerCase() + (root.id ? "#" + root.id : "") + (root.className && typeof root.className === "string" ? "." + root.className.trim().split(/\s+/).join(".") : "") : null,
      rootSize: root ? [Math.round(root.getBoundingClientRect().width), Math.round(root.getBoundingClientRect().height)] : null,
      rootHidden: root ? hidden(root) : null,
      h2: root ? root.querySelectorAll("h2").length : 0,
      sections: sections.map((s) => ({ key: s.key, tag: s.el.tagName.toLowerCase(), cls: String(s.el.className).slice(0, 80), h: Math.round(s.el.getBoundingClientRect().height), hidden: hidden(s.el) })),
      widget: !!document.getElementById("fontial-widget"),
      htmlClass: html.className,
      gameLinks: document.querySelectorAll("a[href*='/games/']").length,
      headings: [...document.querySelectorAll("h2, h3")].slice(0, 25).map((h) => h.tagName + ": " + (h.textContent || "").trim().slice(0, 40)),
      probe: probe(),
      bodyKids: document.body ? [...document.body.children].slice(0, 25).map(styleOf) : [],
      mainChain: (() => { const m = document.getElementById("container-main") || document.querySelector("main"); const c = []; for (let el = m; el && c.length < 8; el = el.parentElement) c.push(styleOf(el)); return c; })(),
      fontialHidden: document.querySelectorAll('[data-fontial-hidden="1"], [data-fontial-tidy]').length,
      pageErrors,
      skeleton: skeleton(document.getElementById("container-main") || document.body, 6)
    };
    const json = JSON.stringify(info);
    if (json !== lastDebug) { lastDebug = json; F.storageSet({ fontial_debug: info }); }
  }

  let scanTimer = null;
  // Roblox changes the page constantly while it loads, so re-scan at most about once a second,
  // and only when the browser is idle.
  let lastScan = 0;
  function scheduleScan() {
    if (scanTimer) return;
    const wait = Math.max(300, 1000 - (Date.now() - lastScan));
    scanTimer = setTimeout(() => {
      const run = () => { scanTimer = null; lastScan = Date.now(); applyAll(); };
      if (window.requestIdleCallback) requestIdleCallback(run, { timeout: 1000 }); else run();
    }, wait);
  }

  const observer = new MutationObserver((records) => {
    for (const r of records) {
      if (isOurs(r.target)) continue;
      const nodes = [...r.addedNodes, ...r.removedNodes];
      if (nodes.length && nodes.every((n) => isOurs(n) || (n.nodeType === 1 && /^fontial-/.test(n.id || "")))) continue;
      scheduleScan();
      return;
    }
  });

  async function init() {
    S = await F.load();
    const d = await F.storageGet([F.IMG_KEY]);
    bgImage = d[F.IMG_KEY] || "";
    applyAll();
    observer.observe(html, { childList: true, subtree: true });
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    let dirty = false;
    if (changes[F.KEY]) {
      S = F.merge(F.clone(F.DEFAULTS), changes[F.KEY].newValue || {});
      dirty = true;
    }
    if (changes[F.IMG_KEY]) {
      bgImage = changes[F.IMG_KEY].newValue || "";
      dirty = true;
    }
    if (dirty) applyAll();
  });

  document.addEventListener("DOMContentLoaded", applyAll);
  setInterval(() => {
    tick();
    if (location.pathname !== lastPath) { lastPath = location.pathname; applyAll(); }
  }, 1000);

  init();
})();
