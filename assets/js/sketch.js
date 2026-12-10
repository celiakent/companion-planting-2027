/* The sketch design: header, footer, registration and email links, and the design switch.
   Settings (registration link, contact email) live in assets/js/settings.js. */
(function () {
  const SITE = window.SITE || { registerUrl: "", contactEmail: "", showDesignSwitch: false };
  const SPRITE = "assets/img/sketch/icons.svg";
  const icon = (id) => `<svg class="ico" aria-hidden="true" focusable="false"><use href="${SPRITE}#${id}"/></svg>`;
  const rule = `<svg class="rule" aria-hidden="true" focusable="false"><use href="${SPRITE}#rule"/></svg>`;
  const page = decodeURIComponent(location.pathname.split("/").pop()) || "index.html";
  const NAV = [
    ["index.html", "Home"], ["sessions.html", "Sessions"], ["schedule.html", "Schedule"],
    ["team.html", "Team"], ["past.html", "Past years"], ["contact.html", "Contact"]
  ];
  const here = (href) => (href === page ? ' aria-current="page"' : "");

  /* ---- Header ---- */
  const header = document.getElementById("site-header");
  if (header) {
    const items = NAV.map(([href, label]) => `<li><a href="${href}"${here(href)}>${label}</a></li>`).join("");
    header.innerHTML =
      `<div class="wrap"><a class="brand" href="index.html">${icon("seedling")}<span>Companion Planting</span></a>` +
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
