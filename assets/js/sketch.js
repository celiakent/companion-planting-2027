/* The sketch design: header, footer, registration and email links, and the design switch.
   Settings (registration link, contact email) live in assets/js/settings.js. */
(function () {
  const SITE = window.SITE || { registerUrl: "", contactEmail: "", showDesignSwitch: false };
  const SPRITE = "assets/img/sketch/icons.svg";
  const icon = (id) => `<svg class="ico" aria-hidden="true" focusable="false"><use href="${SPRITE}#${id}"/></svg>`;
  const rule = `<svg class="rule" aria-hidden="true" focusable="false"><use href="${SPRITE}#rule"/></svg>`;
  /* this page's file name; hosts that drop ".html" from addresses (Cloudflare Pages) give "schedule", so put it back */
  const page = (decodeURIComponent(location.pathname.split("/").pop()) || "index").replace(/^([^.]+)$/, "$1.html");
  const NAV = [
    ["index.html", "Home"], ["sessions.html", "Sessions"], ["schedule.html", "Schedule"],
    ["team.html", "Team"], ["past.html", "Past years"], ["contact.html", "Contact"]
  ];
  const here = (href) => (href === page ? ' aria-current="page"' : "");

  /* ---- Paper: cream paper cut out around words, with slightly torn edges ----
     SVG filters, used from sketch.css on the pieces of paper that sit on the field photo (the homepage title,
     its tag, the buttons and notes) and on the scene's paper. For each piece: grow the words' shape outwards
     and round it off (cut), wobble the edge (torn), let a paler frayed rim show along the tear, add a shadow,
     then put the words back on top. Sizes are in pixels (for the scene, in its drawing's units). */
  const CREAM = "#efe6d3", FRAY = "#faf6ec";
  const tear = (amount, grain) =>
    `<feTurbulence type="fractalNoise" baseFrequency="${grain}" numOctaves="3" seed="4" result="n1"/>` +
    `<feDisplacementMap in="cut" in2="n1" scale="${amount}" xChannelSelector="R" yChannelSelector="G" result="torn"/>` +
    `<feTurbulence type="fractalNoise" baseFrequency="${grain * 9}" numOctaves="1" seed="9" result="n2"/>` +
    `<feDisplacementMap in="torn" in2="n2" scale="${amount * 0.8}" xChannelSelector="G" yChannelSelector="R" result="frayed"/>` +
    `<feFlood flood-color="${FRAY}"/><feComposite in2="frayed" operator="in" result="rim"/>` +
    `<feFlood flood-color="${CREAM}"/><feComposite in2="torn" operator="in" result="sheet"/>`;
  const cutOut = (id, grow, amount, shadow) =>
    `<filter id="${id}" x="-30%" y="-70%" width="160%" height="240%" color-interpolation-filters="sRGB">` +
    `<feMorphology in="SourceAlpha" operator="dilate" radius="${grow}"/>` +
    `<feGaussianBlur stdDeviation="${grow * 0.55}"/>` +
    `<feComponentTransfer result="cut"><feFuncA type="linear" slope="14" intercept="-6"/></feComponentTransfer>` +
    tear(amount, 0.06) +
    `<feGaussianBlur in="torn" stdDeviation="${shadow * 0.8}"/><feOffset dy="${shadow}" result="drop"/>` +
    `<feFlood flood-color="#061a04" flood-opacity=".3"/><feComposite in2="drop" operator="in" result="shadow"/>` +
    `<feMerge><feMergeNode in="shadow"/><feMergeNode in="rim"/><feMergeNode in="sheet"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;
  document.body.insertAdjacentHTML("afterbegin",
    `<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>` +
    cutOut("paper-xl", 23, 6, 11) + cutOut("paper-l", 17, 5, 9) + cutOut("paper-m", 20, 5, 8) + cutOut("paper-s", 16, 4, 7) +
    `<filter id="paper-torn" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB">` +
    `<feComponentTransfer in="SourceAlpha" result="cut"><feFuncA type="identity"/></feComponentTransfer>` +
    tear(9, 0.045) + `<feMerge><feMergeNode in="rim"/><feMergeNode in="sheet"/></feMerge></filter>` +
    /* a round torn disc (the replay button): the button's faint round background is the shape, so it stays a circle */
    `<filter id="paper-disc" x="-30%" y="-30%" width="160%" height="160%" color-interpolation-filters="sRGB">` +
    `<feComponentTransfer in="SourceAlpha" result="cut"><feFuncA type="linear" slope="60"/></feComponentTransfer>` +
    tear(5, 0.06) +
    `<feGaussianBlur in="torn" stdDeviation="3.2"/><feOffset dy="2.5" result="drop"/>` +
    `<feFlood flood-color="#061a04" flood-opacity=".38"/><feComposite in2="drop" operator="in" result="shadow"/>` +
    `<feMerge><feMergeNode in="shadow"/><feMergeNode in="rim"/><feMergeNode in="sheet"/><feMergeNode in="SourceGraphic"/></feMerge></filter>` +
    `</defs></svg>`);
  document.documentElement.classList.add("paper");

  /* ---- Underlines: a hand-drawn, nearly straight line, in the ink colour (and cream for the footer) ---- */
  const LINE = "M2 6.2l15-1.2 17 .8 15-1.4 20 .6 18 1.6 16 .2 19-1.4 21-.8 16 1.2 19 .6 17-.6 5-.4";
  const drawn = (colour) => 'url("data:image/svg+xml,' + encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 10" preserveAspectRatio="none"><path d="${LINE}" fill="none" ` +
    `stroke="${colour}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>`) + '")';
  const root = getComputedStyle(document.documentElement);
  document.documentElement.style.setProperty("--line-ink", drawn(root.getPropertyValue("--ink").trim()));
  document.documentElement.style.setProperty("--line-cream", drawn(root.getPropertyValue("--cream").trim()));

  /* ---- Header ---- */
  const header = document.getElementById("site-header");
  if (header) {
    const items = NAV.map(([href, label]) => `<li><a href="${href}"${here(href)}>${label}</a></li>`).join("");
    header.innerHTML =
      `<div class="wrap"><a class="brand" href="index.html"><svg class="ico logo" viewBox="0 0 100 100" aria-hidden="true"><use href="assets/img/yfss-logo.svg#mark"/></svg><span>Yale Food Systems Symposium</span></a>` +
      `<button class="pill menu-btn" type="button" aria-expanded="false" aria-controls="sk-nav">Menu</button>` +
      `<nav class="sk-nav" id="sk-nav" aria-label="Main"><ul>${items}` +
      `<li><a class="pill" data-register data-soon="Registration soon">Register</a></li></ul></nav></div>${rule}`;
    const btn = header.querySelector(".menu-btn"), nav = header.querySelector(".sk-nav");
    const setOpen = (open) => {
      nav.classList.toggle("open", open);
      btn.setAttribute("aria-expanded", String(open));
      btn.textContent = open ? "Close" : "Menu";
      document.body.classList.toggle("nav-open", open);
    };
    btn.addEventListener("click", () => setOpen(!nav.classList.contains("open")));
    nav.addEventListener("click", (e) => { if (e.target.closest("a")) setOpen(false); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") setOpen(false); });
    window.addEventListener("resize", () => { if (window.innerWidth > 1120) setOpen(false); });
  }

  /* ---- Footer ---- */
  const footer = document.getElementById("site-footer");
  if (footer) {
    footer.innerHTML =
      `<div class="wrap"><div class="trio">${icon("corn")}${icon("bean")}${icon("squash")}</div>` +
      `<p class="big">Companion<br>Planting</p>` +
      `<div class="row"><nav aria-label="Footer">` +
      NAV.slice(1).map(([href, label]) => `<a href="${href}">${label}</a>`).join("") +
      `</nav></div>` +
      `<p class="fine"><span>Yale Food Systems Symposium · New Haven, CT</span>` +
      `<a href="https://www.yale.edu/privacy-policy">Privacy policy</a></p></div>`;
  }

  /* ---- Registration buttons ---- */
  document.querySelectorAll("[data-register]").forEach((el) => {
    if (SITE.registerUrl) {
      el.href = SITE.registerUrl;
      el.textContent = "Register";
    } else {
      el.removeAttribute("href");
      el.setAttribute("aria-disabled", "true");
      el.classList.add("is-disabled");
      el.textContent = el.dataset.soon || "Registration opens soon";
    }
  });

  /* ---- Contact email links ---- */
  document.querySelectorAll("[data-contact]").forEach((el) => {
    if (SITE.contactEmail) {
      const subject = el.dataset.subject ? "?subject=" + encodeURIComponent(el.dataset.subject) : "";
      el.href = "mailto:" + SITE.contactEmail + subject;
      if (!el.hasAttribute("data-keep-text")) el.textContent = SITE.contactEmail;
    } else {
      el.removeAttribute("href");
      el.className = "is-pending";
      el.textContent = "Email address coming soon";
    }
  });

  /* ---- Homepage scene: stop-motion frames from assets/js/sketch-hero-frames.js ----
     Plays once at 10 frames a second, then stays on the last frame. With reduced motion it shows the
     last frame without playing. Without the frames, the still picture (hero-scene.svg) stays instead. */
  const scene = document.querySelector("[data-scene]");
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  function startScene() {
    const H = window.SKETCH_HERO;
    if (!scene || !H) return;
    const poster = scene.querySelector("img"), replay = scene.querySelector(".replay");
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", H.viewBox);
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    const last = H.frames.length - 1, step = 1000 / H.fps;
    const draw = (i) => { svg.innerHTML = H.frames[i].map((k) => H.parts[k]).join(""); };
    let i = 0, prev = 0, acc = 0, raf = 0;
    const tick = (now) => {
      acc += prev ? Math.min(now - prev, 250) : 0;   // after a hidden tab, carry on instead of jumping ahead
      prev = now;
      let moved = false;
      while (acc >= step && i < last) { acc -= step; i++; moved = true; }
      if (moved) draw(i);
      if (i < last) raf = requestAnimationFrame(tick);
      else if (replay) replay.hidden = false;
    };
    const play = () => {
      cancelAnimationFrame(raf);
      i = 0; prev = 0; acc = 0; draw(0);
      if (replay) replay.hidden = true;
      raf = requestAnimationFrame(tick);
    };
    draw(calm.matches ? last : 0);
    scene.insertBefore(svg, poster);
    poster.hidden = true;
    if (calm.matches) return;
    if (replay) replay.addEventListener("click", play);
    setTimeout(play, 500);
  }
  document.addEventListener("DOMContentLoaded", startScene);

  /* ---- Design switch: the same page in the other design ---- */
  if (SITE.showDesignSwitch) {
    const sw = document.createElement("nav");
    sw.className = "design-switch";
    sw.setAttribute("aria-label", "Design options");
    sw.innerHTML = `<span class="ds-label">Design</span><a class="ds-opt" href="painted/${page}">Painted</a>` +
      `<span class="ds-opt" aria-current="true">Sketch</span>`;
    // carry the current #section across, even after in-page jumps
    sw.querySelector("a").addEventListener("click", (e) => { e.currentTarget.href = `painted/${page}${location.hash}`; });
    document.body.appendChild(sw);
  }
})();
