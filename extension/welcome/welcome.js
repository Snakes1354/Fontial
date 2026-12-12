(() => {
  const F = globalThis.FONTIAL;
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  let S = F.clone(F.DEFAULTS);
  let step = 0;
  const LAST = 3;

  const save = () => F.save(S);

  // live preview of the chosen background behind this page
  function preview() {
    const b = S.bg;
    const bg = $("#bg");
    if (b.type === "gradient") bg.style.background = `linear-gradient(${b.gradAngle}deg, ${b.gradFrom}, ${b.gradTo})`;
    else if (b.type === "color") bg.style.background = b.color;
    else if (b.type === "upload") F.storageGet([F.IMG_KEY]).then((d) => { if (d[F.IMG_KEY]) bg.style.background = `center/cover url("${d[F.IMG_KEY]}")`; });
    else bg.style.background = "#e3e5ea";
    bg.style.backgroundSize = b.type === "upload" ? "cover" : b.animate ? "300% 300%" : "cover";
    bg.style.animation = b.type === "gradient" && b.animate ? "pan 18s ease infinite" : "none";
    bg.style.setProperty("--dim", String((Number(b.dim) || 0) / 100));
    fxPreview();
  }

  // ---------- step 1: presets ----------
  let chosenPreset = "";
  for (const [name, p] of Object.entries(F.PRESETS)) {
    const b = document.createElement("button");
    b.className = "preset";
    const sw = document.createElement("span");
    sw.className = "sw";
    const bg = p.bg || {};
    sw.style.background = bg.type === "gradient" ? `linear-gradient(${bg.gradAngle || 135}deg, ${bg.gradFrom}, ${bg.gradTo})` : bg.type === "color" ? bg.color : "#e3e5ea";
    const nm = document.createElement("span");
    nm.className = "nm";
    nm.textContent = name;
    b.append(sw, nm);
    b.addEventListener("click", () => {
      S = F.applyLook(S, F.presetLook(name));
      chosenPreset = name;
      $$(".preset").forEach((x) => x.classList.toggle("on", x === b));
      preview(); save();
    });
    $("#presets").appendChild(b);
  }
  $("#surprise").addEventListener("click", () => {
    S = F.applyLook(S, F.surpriseLook());
    $$(".preset").forEach((x) => x.classList.remove("on"));
    preview(); save();
  });

  // ---------- step 2: background ----------
  let lookBg = null;
  $$("#bgChoices .choice").forEach((c) => c.addEventListener("click", () => {
    const kind = c.dataset.bg;
    if (kind === "upload") { $("#upload").click(); return; }
    if (!lookBg) lookBg = F.clone(S.bg);
    S.bg = kind === "none" ? { ...S.bg, type: "none" } : F.clone(lookBg);
    $$("#bgChoices .choice").forEach((x) => x.classList.toggle("on", x === c));
    preview(); save();
  }));

  $("#upload").addEventListener("change", async (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = async () => {
      const scale = Math.min(1, 2560 / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      await F.storageSet({ [F.IMG_KEY]: c.toDataURL("image/jpeg", 0.88) });
      if (!lookBg) lookBg = F.clone(S.bg);
      S.bg = { ...S.bg, type: "upload", dim: Math.max(15, Number(S.bg.dim) || 0) };
      $$("#bgChoices .choice").forEach((x) => x.classList.toggle("on", x.dataset.bg === "upload"));
      preview(); save();
    };
    img.src = url;
  });

  $$("#fxChips .chip").forEach((c) => c.addEventListener("click", () => {
    S.effects = { ...S.effects, type: c.dataset.fx };
    $$("#fxChips .chip").forEach((x) => x.classList.toggle("on", x === c));
    preview(); save();
  }));

  // a tiny version of the on-page effects, just for the preview
  let raf = 0, parts = [];
  function fxPreview() {
    const cv = $("#fxPreview");
    const ctx = cv.getContext("2d");
    cancelAnimationFrame(raf);
    const type = S.effects.type;
    cv.width = innerWidth; cv.height = innerHeight;
    ctx.clearRect(0, 0, cv.width, cv.height);
    if (type === "none") return;
    const colors = ["#ff4f8b", "#ffd23f", "#3ee08f", "#3fa7ff", "#b06cff"];
    parts = Array.from({ length: type === "stars" ? 160 : 90 }, () => ({
      x: Math.random() * cv.width, y: Math.random() * cv.height, r: 1 + Math.random() * (type === "bubbles" ? 16 : 3),
      v: 0.4 + Math.random(), ph: Math.random() * 6.28, c: colors[(Math.random() * colors.length) | 0]
    }));
    const frame = () => {
      ctx.clearRect(0, 0, cv.width, cv.height);
      for (const p of parts) {
        p.ph += 0.03;
        if (type === "bubbles") { p.y -= p.v; if (p.y < -20) p.y = cv.height + 20; }
        else if (type === "stars") { /* twinkle in place */ }
        else if (type === "fireflies") { p.x += Math.cos(p.ph) * 0.6; p.y += Math.sin(p.ph * 0.7) * 0.6; }
        else { p.y += p.v; p.x += Math.sin(p.ph) * 0.5; if (p.y > cv.height + 10) p.y = -10; }
        ctx.globalAlpha = type === "stars" ? 0.3 + 0.7 * Math.abs(Math.sin(p.ph)) : 0.85;
        ctx.beginPath();
        if (type === "bubbles") { ctx.strokeStyle = "#fff"; ctx.arc(p.x, p.y, p.r, 0, 6.28); ctx.stroke(); }
        else {
          ctx.fillStyle = type === "confetti" ? p.c : type === "sakura" ? "#ffc0d9" : type === "fireflies" ? "#fff6a0" : "#fff";
          if (type === "confetti") ctx.fillRect(p.x, p.y, 7, 4);
          else { ctx.arc(p.x, p.y, type === "sakura" ? p.r + 3 : p.r, 0, 6.28); ctx.fill(); }
        }
      }
      raf = requestAnimationFrame(frame);
    };
    frame();
  }

  // ---------- step 3: widgets ----------
  function syncToggles() {
    $$(".toggles input[data-path]").forEach((el) => { el.checked = !!F.getPath(S, el.dataset.path); });
  }
  $$(".toggles input[data-path]").forEach((el) => el.addEventListener("change", () => {
    F.setPath(S, el.dataset.path, el.checked);
    if (el.dataset.path === "greeting.showClock") S.greeting.showDate = el.checked;
    save();
  }));

  // ---------- navigation ----------
  function go(n) {
    step = Math.max(0, Math.min(LAST, n));
    $$(".step").forEach((s) => s.classList.toggle("on", Number(s.dataset.step) === step));
    $$("#steps li").forEach((li, i) => { li.classList.toggle("on", i === step); li.classList.toggle("done", i < step); });
    $("#back").style.visibility = step === 0 || step === LAST ? "hidden" : "visible";
    $("#skip").hidden = step === LAST;
    $("#next").hidden = step === LAST;
    $("#next").textContent = step === LAST - 1 ? "Finish" : "Next";
    $("#steps").hidden = step === LAST;
    if (step === 1) lookBg = F.clone(S.bg);
    if (step === 2) syncToggles();
    if (step === LAST) save();
  }
  $("#next").addEventListener("click", () => go(step + 1));
  $("#back").addEventListener("click", () => go(step - 1));
  $("#skip").addEventListener("click", () => go(LAST));

  const style = document.createElement("style");
  style.textContent = "@keyframes pan{0%{background-position:0% 50%}50%{background-position:100% 50%}100%{background-position:0% 50%}}";
  document.head.appendChild(style);

  F.load().then((loaded) => { S = loaded; preview(); go(0); });
})();
