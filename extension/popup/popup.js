(() => {
  const F = globalThis.FONTIAL;
  let S = F.clone(F.DEFAULTS);
  let detected = [];
  let saveTimer = null;

  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];

  function status(msg) {
    const el = $("#status");
    el.textContent = msg;
    clearTimeout(status.t);
    status.t = setTimeout(() => (el.textContent = "Changes apply instantly"), 1800);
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
  }

  for (const el of inputs) {
    const ev = el.type === "checkbox" || el.tagName === "SELECT" || el.type === "color" ? "change" : "input";
    el.addEventListener(ev, () => {
      let v = el.type === "checkbox" ? el.checked : el.value;
      if (el.type === "range") v = Number(v);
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
      S = F.merge(S, { useAccent: true, panels: { enabled: true }, ...F.clone(p) });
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

  // ---------- background upload ----------
  function showThumb(data) {
    const t = $("#uploadThumb");
    t.style.backgroundImage = data ? `url("${data}")` : "";
    t.classList.toggle("has", !!data);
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
    if (changes[F.DETECTED_KEY]) {
      detected = (changes[F.DETECTED_KEY].newValue || {}).keys || [];
      renderSections();
    }
  });

  (async () => {
    S = await F.load();
    const d = await F.storageGet([F.DETECTED_KEY, F.IMG_KEY]);
    detected = (d[F.DETECTED_KEY] || {}).keys || [];
    showThumb(d[F.IMG_KEY] || "");
    render();
  })();
})();
