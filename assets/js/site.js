/* The painted design (painted/*.html). Settings (registration link, contact email) live in assets/js/settings.js. */
/* ===================================================================== */
(function () {
  const SITE = window.SITE || { registerUrl: "", contactEmail: "", showDesignSwitch: false };

  /* Main navigation — one place to edit for every painted page. */
  const NAV = [
    ["index.html", "Home"], ["sessions.html", "Sessions"], ["schedule.html", "Schedule"],
    ["team.html", "Team"], ["past.html", "Past years"], ["contact.html", "Contact"]
  ];

  /* the Yale Food Systems Symposium logo (assets/img/yfss-logo.svg), in the header's colour */
  const MARK = '<svg viewBox="0 0 100 100" aria-hidden="true"><use href="../assets/img/yfss-logo.svg#mark"/></svg>';
  const ARROW = '<span class="arr" aria-hidden="true"></span>';

  /* this page's file name; hosts that drop ".html" from addresses (Cloudflare Pages) give "schedule", so put it back */
  const page = (decodeURIComponent(location.pathname.split("/").pop()) || "index").replace(/^([^.]+)$/, "$1.html");
  const current = (href) => (href === page ? ' aria-current="page"' : "");

  /* ---- Header ---- */
  const header = document.getElementById("site-header");
  if (header) {
    const items = NAV.map(([href, label]) => `<li><a class="nav-link" href="${href}"${current(href)}>${label}</a></li>`).join("");
    header.innerHTML =
      `<div class="container header-inner">` +
      `<a class="brand" href="index.html">${MARK}<span class="brand-name">Yale Food Systems Symposium</span></a>` +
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
})();
