/* The painted design (painted/*.html). Settings (registration link, contact email) live in assets/js/settings.js. */
/* ===================================================================== */
(function () {
  const SITE = window.SITE || { registerUrl: "", contactEmail: "", showDesignSwitch: false };

  /* Main navigation — one place to edit for every painted page. */
  const NAV = [
    ["index.html", "Home"], ["sessions.html", "Sessions"], ["schedule.html", "Schedule"],
    ["team.html", "Team"], ["past.html", "Past years"], ["contact.html", "Contact"]
  ];

  const MARK =
    '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" aria-hidden="true">' +
    '<path d="M16 29.5V14.5"/><path d="M16 18.5c0-5.8-3.8-9-9.4-9 0 5.8 3.8 9 9.4 9z"/>' +
    '<path d="M16 15c0-5.2 3.4-8.2 8.6-8.2 0 5.2-3.4 8.2-8.6 8.2z"/><path d="M10.5 29.5h11"/></svg>';
  const ARROW = '<span class="arr" aria-hidden="true"></span>';

  const page = decodeURIComponent(location.pathname.split("/").pop()) || "index.html";
  const current = (href) => (href === page ? ' aria-current="page"' : "");

  /* ---- Header ---- */
  const header = document.getElementById("site-header");
  if (header) {
    const items = NAV.map(([href, label]) => `<li><a class="nav-link" href="${href}"${current(href)}>${label}</a></li>`).join("");
    header.innerHTML =
      `<div class="container header-inner">` +
      `<a class="brand" href="index.html">${MARK}<span class="brand-name">Companion Planting</span></a>` +
      `<button class="nav-toggle" type="button" aria-expanded="false" aria-controls="site-nav">` +
      `<span class="bars"></span><span class="sr-only">Menu</span></button>` +
      `<nav class="nav" id="site-nav" aria-label="Main"><ul>${items}` +
      `<li class="nav-cta"><a class="btn" data-register data-soon="Registration soon"><span class="btn-label">Register</span>${ARROW}</a></li></ul></nav></div>`;

    const toggle = header.querySelector(".nav-toggle");
    const nav = header.querySelector(".nav");
    const setOpen = (open) => {
      nav.classList.toggle("open", open);
      toggle.setAttribute("aria-expanded", String(open));
      document.body.classList.toggle("nav-open", open);
    };
    toggle.addEventListener("click", () => setOpen(!nav.classList.contains("open")));
    nav.addEventListener("click", (e) => { if (e.target.closest("a")) setOpen(false); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") setOpen(false); });
    window.addEventListener("resize", () => { if (window.innerWidth > 1000) setOpen(false); });
  }

  /* ---- Footer ---- */
  const footer = document.getElementById("site-footer");
  if (footer) {
    footer.innerHTML =
      `<canvas class="cloud cloud-footer" data-halftone="cloud" data-seed="31" aria-hidden="true"></canvas>` +
      `<div class="container">` +
      `<p class="footer-statement">Companion <em>Planting</em></p>` +
      `<div class="footer-row"><nav class="footer-links" aria-label="Footer">` +
      NAV.slice(1).map(([href, label]) => `<a href="${href}">${label}</a>`).join("") + `</nav></div>` +
      `<div class="footer-fine"><span>Yale Food Systems Symposium · New Haven, CT</span>` +
      `<a href="https://www.yale.edu/privacy-policy">Privacy Policy</a></div></div>`;
  }

  /* ---- Design switch: the same page in the other design ---- */
  if (SITE.showDesignSwitch) {
    const sw = document.createElement("nav");
    sw.className = "design-switch";
    sw.setAttribute("aria-label", "Design options");
    sw.innerHTML = `<span class="ds-label">Design</span><span class="ds-opt" aria-current="true">Painted</span>` +
      `<a class="ds-opt" href="../${page}">Sketch</a>`;
    // carry the current #section across, even after in-page jumps
    sw.querySelector("a").addEventListener("click", (e) => { e.currentTarget.href = `../${page}${location.hash}`; });
    document.body.appendChild(sw);
  }

  /* ---- Registration buttons ---- */
  document.querySelectorAll("[data-register]").forEach((el) => {
    const label = el.querySelector(".btn-label") || el;
    if (SITE.registerUrl) {
      el.href = SITE.registerUrl;
      label.textContent = "Register";
    } else {
      el.removeAttribute("href");
      el.setAttribute("aria-disabled", "true");
      el.classList.add("is-disabled");
      label.textContent = el.dataset.soon || "Registration opens soon";
    }
  });

  /* ---- Contact email links ---- */
  document.querySelectorAll("[data-contact]").forEach((el) => {
    const label = el.querySelector(".btn-label") || el;
    if (SITE.contactEmail) {
      const subject = el.dataset.subject ? "?subject=" + encodeURIComponent(el.dataset.subject) : "";
      el.href = "mailto:" + SITE.contactEmail + subject;
      if (!el.hasAttribute("data-keep-text")) label.textContent = SITE.contactEmail;
    } else {
      el.removeAttribute("href");
      el.className = "is-pending";
      el.textContent = "Email address coming soon";
    }
  });

  /* ---- The painted Three Sisters: play once, then glints; Replay restarts ---- */
  const fig = document.querySelector(".hero-art");
  const video = fig && fig.querySelector("video.sisters");
  const replay = fig && fig.querySelector(".replay");
  if (video) {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const FINAL = "../assets/img/three-sisters.jpg";
    const showGrown = () => {
      video.poster = FINAL;
      fig.classList.remove("is-playing");
      fig.classList.add("is-grown");
    };
    if (reduce) {
      showGrown();
      if (replay) replay.hidden = true;
    } else {
      const ready = () => { if (replay) replay.classList.add("is-ready"); };
      video.muted = true;
      video.addEventListener("timeupdate", () => { if (video.currentTime > 6.9) fig.classList.add("is-grown"); });
      video.addEventListener("ended", () => { fig.classList.add("is-grown"); ready(); });
      video.addEventListener("error", () => { showGrown(); ready(); }, true);
      const start = () => {
        fig.classList.remove("is-grown");
        fig.classList.add("is-playing");
        const p = video.play();
        if (p && p.catch) p.catch(() => { showGrown(); ready(); });
      };
      start();
      if (replay) replay.addEventListener("click", () => { video.currentTime = 0; start(); });
    }
  }
})();
