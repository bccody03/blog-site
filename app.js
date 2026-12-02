/* ============================================================
   CONFIG, the only line you normally need to touch.
   Paste your Substack address between the quotes, e.g.
     "https://blakecody.substack.com"
   Leave it as-is to see the demo with sample posts.
   ============================================================ */
const CONFIG = {
  substackUrl: "https://bccody.substack.com", // <-- your Substack URL goes here
  // Free rss2json.com API key. Substack blocks bots/proxies, so rss2json is the
  // one relay that reliably reaches your feed. Without a key it's capped at ~10
  // posts; paste a free key here to load your whole feed.
  rssApiKey: "twjzn4hogufejzoxy2wgo6iajtvyqtycosvavtqv",
  // Where "Reflect with me" submissions go. Paste a form endpoint that
  // emails you the message, easiest is Formspree: create a free form at
  // formspree.io and paste its URL here, e.g.
  //   "https://formspree.io/f/abcdwxyz"
  // (A Make webhook works too.) Leave "" to test in demo mode.
  reflectWebhook: "https://formspree.io/f/xaqgwvwe",
  // Dedicated Formspree form for Book-page chapter requests, kept separate
  // from the Reflect inbox and from the Substack newsletter. Create a second
  // form at formspree.io and paste its URL here, e.g. "https://formspree.io/f/abcdwxyz".
  chapterWebhook: "https://formspree.io/f/mqevkrpa",
  // "Invite me to speak" on the Speaking page. For now it shares the Reflect
  // inbox (each message is tagged "Speaking invitation" so it's easy to spot).
  // To give it its own inbox, create a third Formspree form and paste its URL here.
  speakingWebhook: "https://formspree.io/f/xaqgwvwe",
  // The chapter PDF lives at an unguessable path that robots.txt disallows,
  // and nothing in the HTML links to it, the form hands it over on success.
  chapterPdf: "c/7d3f9a2e1b/aligned-chapter-1.pdf",
};

/* ------------------------------------------------------------
   Below here is the machinery. You shouldn't need to edit it.
   ------------------------------------------------------------ */

const els = {
  list: document.getElementById("post-list"),
  state: document.getElementById("state"),
  year: document.getElementById("year"),
  header: document.getElementById("site-header"),
  substackLinks: [
    ...document.querySelectorAll(".js-substack"),
    document.getElementById("substack-link"),
    document.getElementById("substack-link-footer"),
    document.getElementById("book-cta"),
  ],
};

els.year.textContent = new Date().getFullYear();

/* ------------------------------------------------------------
   Measurement. GoatCounter only counts pageviews out of the box; these
   helpers turn the things that actually matter (Substack clicks, App Store
   taps, chapter requests, reflections, feed failures) into named events.
   ------------------------------------------------------------ */
function track(name, title) {
  try {
    if (window.goatcounter && window.goatcounter.count) {
      window.goatcounter.count({ path: name, title: title || name, event: true });
    }
  } catch (e) {}
}

// Remember how this visit started (landing page, referrer, query) so form
// submissions can say where they came from.
try {
  if (!sessionStorage.getItem("entry")) {
    sessionStorage.setItem("entry", JSON.stringify({
      landing: location.pathname,
      referrer: document.referrer,
      query: location.search,
    }));
  }
} catch (e) {}
function entryContext() {
  let entry = null;
  try { entry = sessionStorage.getItem("entry"); } catch (e) {}
  return { entry, page: location.pathname };
}

// Every outbound Substack / App Store click, one delegated listener. Internal
// calls-to-action opt in with data-track="event-name".
document.addEventListener("click", (e) => {
  const a = e.target.closest("a");
  if (!a || !a.href) return;
  if (a.dataset.track) {
    track(a.dataset.track, a.textContent.trim());
  } else if (a.href.includes("substack.com")) {
    const card = a.closest(".post");
    if (card) {
      // Which card, by position, tells us whether readers grab the newest
      // post or actually browse down the list.
      const idx = [...card.parentElement.children].indexOf(card) + 1;
      track("click-substack-card-" + idx, "Substack click, card " + idx);
    } else {
      track("click-substack-" + (a.id || "other"), "Substack click");
    }
  } else if (a.href.includes("apps.apple.com")) {
    track("click-appstore", "App Store click");
  }
});

// Tag outbound Substack links so Substack's own stats credit this site, with
// a distinct utm_content per placement (nav, footer, book CTA, post card).
const UTM = "utm_source=blakecody.com&utm_medium=referral";
function withUtm(url, campaign, content) {
  const sep = url.includes("?") ? "&" : "?";
  return url + sep + UTM + "&utm_campaign=" + campaign + (content ? "&utm_content=" + content : "");
}

/* Feed data arrives through third-party relays, so links and images are checked
   before they reach the page: https only, and only from Substack's own hosts. */
const LINK_HOSTS = /(^|\.)substack\.com$/i;
const IMG_HOSTS = /(^|\.)(substackcdn\.com|substack\.com|substack-post-media\.s3\.amazonaws\.com)$/i;
function safeUrl(u, hosts) {
  try {
    const url = new URL(String(u || ""), location.href);
    return url.protocol === "https:" && hosts.test(url.hostname) ? url.href : "";
  } catch (e) { return ""; }
}
function cleanPost(p) {
  return Object.assign({}, p, {
    link: safeUrl(p.link, LINK_HOSTS),
    image: safeUrl(p.image, IMG_HOSTS),
    content: "", // never render feed HTML; the excerpt comes from description below
    description: p.description || p.content || "",
  });
}

function escapeHtml(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Inline form errors (in place of alert() popups). Pass "" to clear.
function honeypot(form) {
  const f = form && form.querySelector('input[name="_gotcha"]');
  return f ? f.value : "";
}

function showFormError(id, msg) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = msg || "";
  el.hidden = !msg;
}

/* Mobile menu: the header's button opens the nav as a panel on narrow
   screens (CSS hides the button above 700px, so this is inert on desktop).
   Closes on Escape, on a tap outside, or when a link is chosen. */
const navToggle = document.getElementById("nav-toggle");
const siteNav = document.getElementById("site-nav");
if (navToggle && siteNav && els.header) {
  const setMenu = (open) => {
    els.header.classList.toggle("menu-open", open);
    navToggle.setAttribute("aria-expanded", open ? "true" : "false");
    navToggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  };
  navToggle.addEventListener("click", () => {
    const open = !els.header.classList.contains("menu-open");
    setMenu(open);
    if (open) track("menu-open", "Mobile menu opened");
  });
  siteNav.addEventListener("click", (e) => { if (e.target.closest("a")) setMenu(false); });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && els.header.classList.contains("menu-open")) { setMenu(false); navToggle.focus(); }
  });
  document.addEventListener("click", (e) => {
    if (els.header.classList.contains("menu-open") && !e.target.closest("#site-header")) setMenu(false);
  });
  window.matchMedia("(min-width: 861px)").addEventListener("change", (e) => { if (e.matches) setMenu(false); });
}

/* Intro splash: name pops in, a cross + box draw around it, shine, then the
   pieces break away. Plays once per browsing session, refreshing or coming
   back to Home in the same visit skips it. (Also skipped for reduced motion.) */
const intro = document.getElementById("intro");
if (intro) {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let seen = false;
  try { seen = sessionStorage.getItem("intro-seen") === "1"; } catch (e) {}
  if (reduce || seen) {
    intro.remove();
  } else {
    try { sessionStorage.setItem("intro-seen", "1"); } catch (e) {}
    intro.classList.add("play");
    try {
      buildIntro(intro);
    } catch (e) {
      console.error("intro failed:", e);
      intro.remove(); // never let a hiccup leave the overlay stuck
    }
  }
}

function buildIntro(intro) {
  const NS = "http://www.w3.org/2000/svg";
  const W = window.innerWidth || 1000;
  const H = window.innerHeight || 700;

  const t0 = Date.now();

  // 1) Four backdrop quadrants. At the end each peels off into its OWN corner
  //    (top-left piece to the top-left of the screen, and so on). Once the name
  //    box is measured they get re-cut so the middle box is its own piece.
  // All pieces share the identical full-screen gradient, so they OVERLAP by a
  // little (eps), otherwise anti-aliasing at the clip edges lets a hairline of
  // the page behind peek through as a faint seam line.
  const eps = 0.6;
  const corners = [
    { clip: `polygon(0 0, ${50 + eps}% 0, ${50 + eps}% ${50 + eps}%, 0 ${50 + eps}%)`, dx: -45, dy: -45 }, // top-left
    { clip: `polygon(${50 - eps}% 0, 100% 0, 100% ${50 + eps}%, ${50 - eps}% ${50 + eps}%)`, dx: 45, dy: -45 }, // top-right
    { clip: `polygon(0 ${50 - eps}%, ${50 + eps}% ${50 - eps}%, ${50 + eps}% 100%, 0 100%)`, dx: -45, dy: 45 }, // bottom-left
    { clip: `polygon(${50 - eps}% ${50 - eps}%, 100% ${50 - eps}%, 100% 100%, ${50 - eps}% 100%)`, dx: 45, dy: 45 }, // bottom-right
  ];
  const cornerEls = [];
  for (const cfg of corners) {
    const el = document.createElement("div");
    el.className = "corner";
    el.style.clipPath = cfg.clip;
    el.style.setProperty("--dx", cfg.dx + "vw");
    el.style.setProperty("--dy", cfg.dy + "vh");
    intro.appendChild(el);
    cornerEls.push(el);
  }

  // 2) The name, centered on top. Pops in, then jumps out at the viewer.
  const center = document.createElement("div");
  center.className = "intro-center";
  const name = document.createElement("span");
  name.className = "intro-name";
  name.textContent = "Blake Cody";
  center.appendChild(name);
  intro.appendChild(center);

  // 3) A perfect cross that splits the page into four boxes, except its four
  //    arms stop at a box traced around the name. The box is measured from the
  //    name's real on-screen size so it always hugs it. Timeline (seconds),
  //    compressed to ~2s total so it never competes with LCP:
  //    0–0.2 name pops · 0.2–0.9 lines draw (arms, then the box) ·
  //    0.9–1.6 everything shines · 1.6 corners peel + name jumps out.
  const start = () => {
    const rect = name.getBoundingClientRect();
    const padX = 32;
    const padY = 24;
    const l = Math.max(5, ((rect.left - padX) / W) * 100);
    const r = Math.min(95, ((rect.right + padX) / W) * 100);
    const t = Math.max(8, ((rect.top - padY) / H) * 100);
    const b = Math.min(92, ((rect.bottom + padY) / H) * 100);

    // Re-cut the backdrop so the pieces match the drawing: each corner piece is
    // its quadrant MINUS the name box, and the box becomes its own piece that
    // flies straight at the viewer. (Same gradient everywhere, so the re-cut is
    // invisible until the break.)
    const poly = (pts) => "polygon(" + pts.map((p) => p[0].toFixed(2) + "% " + p[1].toFixed(2) + "%").join(", ") + ")";
    // Same eps overlap as at creation, so no hairline seams show between pieces.
    const e = eps;
    const notched = [
      [[0, 0], [50 + e, 0], [50 + e, t + e], [l + e, t + e], [l + e, 50 + e], [0, 50 + e]], // top-left
      [[50 - e, 0], [100, 0], [100, 50 + e], [r - e, 50 + e], [r - e, t + e], [50 - e, t + e]], // top-right
      [[0, 50 - e], [l + e, 50 - e], [l + e, b - e], [50 + e, b - e], [50 + e, 100], [0, 100]], // bottom-left
      [[100, 50 - e], [100, 100], [50 - e, 100], [50 - e, b - e], [r - e, b - e], [r - e, 50 - e]], // bottom-right
    ];
    notched.forEach((pts, i) => { cornerEls[i].style.clipPath = poly(pts); });
    const boxEl = document.createElement("div");
    boxEl.className = "boxpiece";
    boxEl.style.clipPath = poly([[l - e, t - e], [r + e, t - e], [r + e, b + e], [l - e, b + e]]);
    // Its exit is timed in CSS from element creation, so compensate for the
    // measuring delay to fire at the same absolute moment as the corners (1.6s).
    const elapsed = (Date.now() - t0) / 1000;
    boxEl.style.animationDelay = Math.max(0, 1.6 - elapsed).toFixed(2) + "s";
    intro.appendChild(boxEl);

    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("class", "cracks");
    svg.setAttribute("viewBox", "0 0 100 100");
    svg.setAttribute("preserveAspectRatio", "none");

    const pxLen = (pts) => {
      let sl = 0;
      for (let i = 1; i < pts.length; i++) {
        sl += Math.hypot((pts[i][0] - pts[i - 1][0]) * (W / 100), (pts[i][1] - pts[i - 1][1]) * (H / 100));
      }
      return sl;
    };
    const addLine = (pts, drawDur, drawDelay) => {
      const pl = document.createElementNS(NS, "polyline");
      pl.setAttribute("points", pts.map((p) => p[0].toFixed(2) + "," + p[1].toFixed(2)).join(" "));
      const sl = pxLen(pts);
      pl.style.strokeDasharray = sl.toFixed(1);
      pl.style.strokeDashoffset = sl.toFixed(1);
      // The three values map to: draw / shine / fade.
      pl.style.animationDuration = drawDur + "s, 0.7s, 0.2s";
      pl.style.animationDelay = drawDelay + "s, 0.7s, 1.4s";
      svg.appendChild(pl);
    };
    // Cross arms, drawing in from the edges to the box (0.4s)...
    addLine([[50, 0], [50, t]], 0.4, 0);
    addLine([[50, 100], [50, b]], 0.4, 0);
    addLine([[0, 50], [l, 50]], 0.4, 0);
    addLine([[100, 50], [r, 50]], 0.4, 0);
    // ...then the box traces around the name (0.3s), starting where the left
    // arm lands and looping the whole way round.
    addLine([[l, 50], [l, t], [r, t], [r, b], [l, b], [l, 50]], 0.3, 0.4);
    intro.appendChild(svg);
  };
  // Wait for the name to pop in (and the webfont to settle) before measuring.
  const fontsReady = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
  const minDelay = new Promise((res) => setTimeout(res, 200));
  const fontCap = new Promise((res) => setTimeout(res, 400)); // don't stall if fonts hang
  Promise.all([minDelay, Promise.race([fontsReady, fontCap])]).then(start);

  setTimeout(() => intro.remove(), 2100);
}

// Tag the start-here cards' links (each points at its post) for Substack's own stats.
document.querySelectorAll(".start-card").forEach((card, i) => {
  card.href = withUtm(card.getAttribute("href"), "home-start", "card-" + (i + 1));
});

// Point the Substack links (nav + book CTA) at the configured URL.
if (CONFIG.substackUrl) {
  els.substackLinks.forEach((a) => {
    if (!a) return;
    a.href = withUtm(CONFIG.substackUrl, "site", a.id || "link");
  });
}

/* Newsletter signup: our own form hands the email to Substack's subscribe
   page (they confirm there). Counting the submit here is the one thing the
   old embed iframe could never tell us, which page earns subscribers. */
document.querySelectorAll(".sub-form").forEach((form) => {
  form.addEventListener("submit", () => {
    const where = (form.querySelector('[name="utm_content"]') || {}).value || location.pathname;
    track("subscribe-submit-" + where, "Newsletter signup");
  });
});
/* Book page lead magnet: capture the reader's email to a dedicated Formspree
   (separate from Reflect + the newsletter), then deliver the chapter PDF. */
const chapterForm = document.getElementById("chapter-form");
if (chapterForm) {
  chapterForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = chapterForm.querySelector(".chapter-submit");
    const email = document.getElementById("chapter-email").value.trim();
    showFormError("chapter-error", "");
    btn.disabled = true;
    btn.textContent = "Sending…";
    try {
      if (CONFIG.chapterWebhook) {
        const res = await fetch(CONFIG.chapterWebhook, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({ _gotcha: honeypot(chapterForm), email, request: "Chapter 1 PDF", submittedAt: new Date().toISOString(), ...entryContext() }),
        });
        if (!res.ok) throw new Error("submit failed");
      } else {
        console.info("[demo mode] chapter request:", email);
      }
      track("chapter-request", "Chapter 1 requested");
      const gate = document.getElementById("excerpt-gate");
      const done = document.getElementById("chapter-done");
      const dl = document.getElementById("chapter-dl");
      if (gate) gate.hidden = true;
      if (dl) dl.href = CONFIG.chapterPdf;
      const sub = document.getElementById("chapter-sub");
      if (sub) sub.href = withUtm(CONFIG.substackUrl + "/subscribe?email=" + encodeURIComponent(email), "subscribe", "book-chapter-done");
      if (done) {
        done.hidden = false;
        done.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      // Hand them the PDF straight away
      const a = document.createElement("a");
      a.href = CONFIG.chapterPdf;
      a.download = "Aligned-Chapter-1.pdf";
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (err) {
      console.error(err);
      btn.disabled = false;
      btn.textContent = "Send me the chapter →";
      showFormError("chapter-error", "Something went wrong sending that. Mind trying again in a moment?");
    }
  });

  // The manual fallback link counts too, otherwise chapter-request is a
  // floor, not a total.
  const chapterDl = document.getElementById("chapter-dl");
  if (chapterDl) {
    chapterDl.addEventListener("click", () => track("chapter-download-manual", "Chapter PDF, manual link"));
  }

  // Count readers who actually reach the gate, so chapter-request has a
  // denominator: requests / gate-viewed is the number that means something.
  const gateEl = document.getElementById("excerpt-gate");
  if (gateEl && "IntersectionObserver" in window) {
    const io = new IntersectionObserver((entries) => {
      if (entries.some((en) => en.isIntersecting)) {
        track("gate-viewed", "Chapter gate seen");
        io.disconnect();
      }
    }, { threshold: 0.5 });
    io.observe(gateEl);
  }
}

/* "Reflect with me", send the reader's answer to Blake. In production
   this POSTs to a Make webhook (which can drop it in Notion + email you).
   With no webhook set it runs in demo mode so the flow is still testable. */
const reflectForm = document.getElementById("reflect-form");
const reflectThanks = document.getElementById("reflect-thanks");
const reflectCats = document.getElementById("reflect-cats");
const reflectCatInput = document.getElementById("reflect-cat");

// Topic chips, click to pick (or unpick) a category.
if (reflectCats) {
  reflectCats.addEventListener("click", (e) => {
    const chip = e.target.closest(".cat");
    if (!chip) return;
    const isActive = chip.classList.contains("active");
    reflectCats.querySelectorAll(".cat").forEach((c) => {
      c.classList.remove("active");
      c.setAttribute("aria-pressed", "false");
    });
    if (!isActive) {
      chip.classList.add("active");
      chip.setAttribute("aria-pressed", "true");
      reflectCatInput.value = chip.dataset.cat;
      track("reflect-topic-" + chip.dataset.cat, "Topic chosen");
    } else {
      reflectCatInput.value = "";
    }
  });
}

// Attempts, not just completions: fires once on the first keystroke, so
// reflect-start vs reflect-submit-* shows how many people abandon the form.
const reflectAnswer = document.getElementById("reflect-answer");
if (reflectAnswer) {
  reflectAnswer.addEventListener("input", () => track("reflect-start", "Started writing"), { once: true });
  // Grow with the writing instead of turning into a scrollbox.
  const grow = () => {
    reflectAnswer.style.height = "auto";
    reflectAnswer.style.height = Math.max(reflectAnswer.scrollHeight + 2, 160) + "px";
  };
  reflectAnswer.addEventListener("input", grow);
}

// A miss becomes one grouped event per requested path, so broken inbound
// links stand out instead of hiding among real pageviews.
if (document.querySelector(".notfound")) {
  track("404" + location.pathname, "404: " + location.pathname);
}

if (reflectForm) {
  reflectForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = reflectForm.querySelector(".reflect-submit");
    showFormError("reflect-error", "");
    btn.disabled = true;
    btn.textContent = "Sending…";

    const payload = {
      _gotcha: honeypot(reflectForm),
      category: (reflectCatInput && reflectCatInput.value) || "Unspecified",
      message: document.getElementById("reflect-answer").value.trim(),
      name: document.getElementById("reflect-name").value.trim(),
      email: document.getElementById("reflect-email").value.trim(),
      submittedAt: new Date().toISOString(),
      ...entryContext(),
    };

    try {
      if (CONFIG.reflectWebhook) {
        const res = await fetch(CONFIG.reflectWebhook, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify(payload),
        });
        if (!res.ok) throw new Error("submit failed");
      } else {
        console.info("[demo mode] Reflection captured (no webhook set):", payload);
      }
      track("reflect-submit-" + (reflectCatInput && reflectCatInput.value || "none"), "Reflection sent");
      reflectForm.hidden = true;
      reflectThanks.hidden = false;
      reflectThanks.scrollIntoView({ behavior: "smooth", block: "center" });
    } catch (err) {
      console.error(err);
      btn.disabled = false;
      btn.textContent = "Send it to Blake →";
      showFormError("reflect-error", "Something went wrong sending that. Mind trying again in a moment?");
    }
  });
}

/* "Invite me to speak", same pattern as Reflect: POST to the form endpoint,
   show an inline error on failure, swap in a thank-you on success. */
const inviteForm = document.getElementById("invite-form");
if (inviteForm) {
  const inviteThanks = document.getElementById("invite-thanks");
  const val = (id) => (document.getElementById(id) || {}).value || "";
  const firstField = document.getElementById("invite-name");
  if (firstField) firstField.addEventListener("input", () => track("speaking-start", "Started invitation"), { once: true });
  inviteForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = inviteForm.querySelector(".reflect-submit");
    showFormError("invite-error", "");
    btn.disabled = true;
    btn.textContent = "Sending…";
    const payload = {
      _gotcha: honeypot(inviteForm),
      _subject: "Speaking invitation from blakecody.com",
      category: "Speaking invitation",
      name: val("invite-name").trim(),
      email: val("invite-email").trim(),
      organization: val("invite-org").trim(),
      eventDate: val("invite-date").trim(),
      message: val("invite-message").trim(),
      submittedAt: new Date().toISOString(),
      ...entryContext(),
    };
    try {
      if (CONFIG.speakingWebhook) {
        const res = await fetch(CONFIG.speakingWebhook, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify(payload),
        });
        if (!res.ok) throw new Error("submit failed");
      } else {
        console.info("[demo mode] Speaking invitation captured (no webhook set):", payload);
      }
      track("speaking-submit", "Speaking invitation sent");
      inviteForm.hidden = true;
      inviteThanks.hidden = false;
      inviteThanks.scrollIntoView({ behavior: "smooth", block: "center" });
    } catch (err) {
      console.error(err);
      btn.disabled = false;
      btn.textContent = "Send invitation →";
      showFormError("invite-error", "Something went wrong sending that. Mind trying again in a moment?");
    }
  });
}

function fmtDate(dateStr) {
  const d = new Date(dateStr);
  if (isNaN(d)) return "";
  return d.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
}

function excerpt(html, max = 180) {
  // DOMParser builds an inert document: nothing in it loads or runs.
  // Tags are dropped first, so only plain text (and entities like &amp;) is parsed.
  const doc = new DOMParser().parseFromString(String(html || "").replace(/<[^>]*>?/g, " "), "text/html");
  const text = (doc.body.textContent || "").replace(/\s+/g, " ").trim();
  return text.length > max ? text.slice(0, max).trimEnd() + "…" : text;
}

// Pull the first image out of a post's HTML to use as its preview.
function firstImage(html) {
  const m = (html || "").match(/<img[^>]+src="([^"]+)"/i);
  return m ? sizeImage(m[1]) : "";
}

// Substack serves resizable image URLs (…,w_1456,…). Ask for a smaller
// version so thumbnails load fast instead of pulling the full-size cover.
function sizeImage(url, width = 480) {
  return url.replace(/,w_\d+,/, `,w_${width},`);
}

// A stable key for a Substack image (its underlying S3 filename). Lets us tell
// when a post's "cover" is really just the publication's profile picture, which
// Substack uses as a filler enclosure for posts that have no image of their own.
function imgKey(u) {
  if (!u) return "";
  let s = u;
  try { s = decodeURIComponent(u); } catch (e) {}
  const m = s.match(/images\/([^/?#]+)$/);
  return m ? m[1] : s;
}

// How many posts to show, from the list's data-limit ("0" or missing = all).
// Lets one app.js serve home (latest 3) + the full archive.
function postLimit() {
  const n = parseInt((els.list && els.list.getAttribute("data-limit")) || "0", 10);
  return n > 0 ? n : Infinity;
}

// Default cover for posts with no image (or whose image fails to load): navy,
// the red heartbeat line, and the title in Fraunces. Decorative, the title
// is repeated as text under it, so it's hidden from screen readers.
const HEARTBEAT_SVG = '<svg viewBox="0 0 600 120" preserveAspectRatio="none" aria-hidden="true"><path d="M0 60 L70 60 L90 20 L110 100 L130 8 L150 112 L170 40 L190 78 L215 60 L300 60 C330 60 340 40 370 40 C400 40 410 80 440 80 C470 80 480 45 510 45 C540 45 555 70 600 60" fill="none" stroke="#8fa1ff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
function defaultCover(escapedTitle) {
  return `<div class="post-thumb post-thumb-default" aria-hidden="true">${HEARTBEAT_SVG}<span class="post-cover-title">${escapedTitle}</span></div>`;
}

// Build the HTML for a single post card.
function postCard(p) {
  const img = escapeHtml(p.image || "");
  const title = escapeHtml(p.title);
  const thumb = img
    ? `<div class="post-thumb"><img src="${img}" alt="${title}" loading="lazy" width="480" height="320" /></div>`
    : defaultCover(title);
  const campaign = (els.list && els.list.getAttribute("data-campaign")) || "home-latest";
  const href = p.link ? escapeHtml(withUtm(p.link, campaign, "card")) : escapeHtml(CONFIG.substackUrl);
  return `
      <a class="post${img ? " has-thumb" : ""}" href="${href}" target="_blank" rel="noopener">
        ${thumb}
        <div class="post-body">
          <div class="post-meta">${fmtDate(p.pubDate)}</div>
          <h3 class="post-title">${title}</h3>
          <p class="post-excerpt">${excerpt(p.content || p.description, 110)}</p>
          <span class="post-more">Read on Substack ↗</span>
        </div>
      </a>`;
}

let allPosts = [];

/* Home: "Start here" essay cards. They ship pointing at the Substack archive
   (so they work with no feed). When the feed loads, each card is matched to its
   post by title and linked straight to it. A card marked data-optional whose
   essay isn't in the feed is swapped for the newest essay not already shown. */
const startCards = document.getElementById("start-cards");
function normTitle(t) { return String(t || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(); }
function linkStartCards(posts) {
  if (!startCards) return;
  const cards = [...startCards.querySelectorAll(".start-card")];
  const used = new Set();
  const matches = cards.map((card) => {
    const want = normTitle(card.dataset.title);
    const post = posts.find((p) => { const have = normTitle(p.title); return have === want || have.includes(want) || want.includes(have); });
    if (post) used.add(post);
    return post;
  });
  cards.forEach((card, i) => {
    let post = matches[i];
    if (!post && card.hasAttribute("data-optional")) {
      post = posts.find((p) => !used.has(p));
      if (post) {
        used.add(post);
        card.querySelector(".start-tag").textContent = "Essay";
        card.querySelector("h3").textContent = post.title;
        card.querySelector("p").textContent = excerpt(post.content || post.description, 90);
      }
    }
    if (post && post.link && post.link !== "#") card.href = withUtm(post.link, "home-start", "card-" + (i + 1));
  });
}

// If a cover image can't be fetched, swap in the default cover instead of
// leaving an empty grey box. (Error events don't bubble, so listen in capture.)
function swapBrokenCovers() {
  if (!els.list || els.list.dataset.coverGuard) return;
  els.list.dataset.coverGuard = "1";
  els.list.addEventListener("error", (e) => {
    const img = e.target;
    if (!img || img.tagName !== "IMG" || !img.closest(".post-thumb")) return;
    img.closest(".post-thumb").outerHTML = defaultCover(escapeHtml(img.alt));
  }, true);
}

swapBrokenCovers(); // also guards essays that ship in the HTML

function renderList(posts) {
  swapBrokenCovers();
  const shown = posts.slice(0, postLimit());
  // On the full archive, mark where the list crosses into an older year so a
  // long grid has some landmarks. The home page (limit 3) never needs them.
  const years = new Set(shown.map((p) => new Date(p.pubDate).getFullYear()).filter((y) => !isNaN(y)));
  const label = postLimit() === Infinity && years.size > 1;
  let lastYear = null;
  els.list.innerHTML = shown.map((p) => {
    let out = "";
    const y = new Date(p.pubDate).getFullYear();
    if (label && !isNaN(y) && y !== lastYear) {
      out += `<div class="post-year" aria-hidden="true">${y}</div>`;
      lastYear = y;
    }
    return out + postCard(p);
  }).join("");
}

/* Topic chips on the archive. Built from whatever categories the posts carry
   in the feed; if they carry none, the row stays empty and hidden. Filtering
   is client-side only, it changes what's shown, not the URL. */
function renderFilters(posts) {
  const box = document.getElementById("post-filters");
  if (!box) return;
  const counts = new Map();
  posts.forEach((p) => (p.categories || []).forEach((c) => counts.set(c, (counts.get(c) || 0) + 1)));
  const cats = [...counts.keys()].sort((a, b) => counts.get(b) - counts.get(a));
  if (cats.length < 2) { box.innerHTML = ""; return; }
  box.innerHTML =
    `<button type="button" class="cat active" data-cat="">All</button>` +
    cats.map((c) => `<button type="button" class="cat" data-cat="${escapeHtml(c)}">${escapeHtml(c)}</button>`).join("");
  box.addEventListener("click", (e) => {
    const chip = e.target.closest(".cat");
    if (!chip) return;
    box.querySelectorAll(".cat").forEach((c) => c.classList.toggle("active", c === chip));
    const cat = chip.dataset.cat;
    renderList(cat ? allPosts.filter((p) => (p.categories || []).includes(cat)) : allPosts);
    track("archive-filter-" + (cat || "all"), "Archive filter: " + (cat || "all"));
  });
}

function hasStaticPosts() { return !!(els.list && els.list.querySelector(".post")); }

function render(posts) {
  if (!els.list) return; // pages without a post list (Book, Reflect, About)
  if (!posts.length) {
    setState("Nothing here yet. New essays will show up here automatically.");
    return;
  }
  els.state.classList.add("hidden");
  allPosts = posts;
  renderFilters(posts);
  renderList(posts);
  // Lists that opt in stay hidden until there is something to show.
  const reveal = els.list.closest("[data-reveal]");
  if (reveal) reveal.hidden = false;
}

function setState(msg, isError = false) {
  if (!els.state) return; // no status element on pages without a post list
  els.state.textContent = msg;
  els.state.classList.remove("hidden");
  els.state.classList.toggle("error", isError);
}

async function fetchText(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error("http " + res.status);
  return res.text();
}

// Parse a Substack RSS XML string into our post shape.
function parseFeedXml(xmlText) {
  const doc = new DOMParser().parseFromString(xmlText, "text/xml");
  if (doc.querySelector("parsererror")) throw new Error("xml parse error");
  const chImg = doc.querySelector("channel > image > url");
  const profileKey = imgKey(chImg ? chImg.textContent.trim() : "");
  const items = Array.from(doc.querySelectorAll("item")).map((item) => {
    const text = (sel) => {
      const el = item.querySelector(sel);
      return el ? el.textContent.trim() : "";
    };
    const encEl = item.getElementsByTagName("content:encoded")[0];
    const content = encEl ? encEl.textContent : "";
    let image = firstImage(content);
    const encl = item.querySelector("enclosure");
    const enclUrl = encl && encl.getAttribute("url");
    // Use the enclosure only if it isn't just the publication's profile picture.
    if (!image && enclUrl && imgKey(enclUrl) !== profileKey) image = sizeImage(enclUrl);
    return {
      title: text("title"),
      link: text("link"),
      pubDate: text("pubDate"),
      description: text("description"),
      content,
      image,
      categories: Array.from(item.querySelectorAll("category")).map((c) => c.textContent.trim()).filter(Boolean),
    };
  });
  return { image: chImg ? chImg.textContent.trim() : "", posts: items };
}

// Substack endpoints have no CORS headers, so we route requests through a
// public CORS proxy. Try a couple of live proxies (fresh, no heavy caching).
async function fetchViaProxy(targetUrl) {
  const enc = encodeURIComponent(targetUrl);
  const bust = "&_=" + Date.now();
  const proxies = [
    "https://corsproxy.io/?url=" + enc + bust,
    "https://api.allorigins.win/raw?url=" + enc + bust,
  ];
  let lastErr;
  for (const proxy of proxies) {
    try {
      return await fetchText(proxy);
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr || new Error("all proxies failed");
}

function mapRss2json(data) {
  const profileKey = imgKey((data.feed && data.feed.image) || "");
  return {
    image: (data.feed && data.feed.image) || "",
    posts: data.items.map((it) => {
      let image = (it.enclosure && it.enclosure.link) || "";
      // Skip the filler profile picture; leave real covers.
      image = image && imgKey(image) !== profileKey ? sizeImage(image) : "";
      return {
        title: it.title,
        link: it.link,
        pubDate: it.pubDate,
        content: it.content,
        description: it.description,
        image,
        categories: Array.isArray(it.categories) ? it.categories.filter(Boolean) : [],
      };
    }),
  };
}

// Substack blocks datacenter IPs (Cloudflare), so the archive API and even the
// raw feed return HTTP 403 to servers and most proxies. rss2json is the one
// relay that reliably reaches Substack: with a (free) API key it returns the
// whole feed; without one it's capped at ~10, so we also try live CORS proxies.
async function loadFromSubstack(url) {
  const feed = url.replace(/\/$/, "") + "/feed";
  const enc = encodeURIComponent(feed);

  // 1) rss2json WITH an API key, reliable, returns the full feed.
  if (CONFIG.rssApiKey) {
    try {
      const api =
        "https://api.rss2json.com/v1/api.json?rss_url=" + enc +
        "&api_key=" + encodeURIComponent(CONFIG.rssApiKey) + "&count=50";
      const data = await (await fetch(api)).json();
      if (data.status === "ok" && data.items && data.items.length) return mapRss2json(data);
    } catch (e) {
      /* fall through */
    }
  }

  // 2) Live CORS proxies + XML parse (full feed when they're reachable).
  try {
    const xml = await fetchViaProxy(feed);
    const parsed = parseFeedXml(xml);
    if (parsed.posts.length) return parsed;
  } catch (e) {
    /* fall through */
  }

  // 3) Last resort: rss2json without a key (capped at ~10 items).
  const res = await fetch("https://api.rss2json.com/v1/api.json?rss_url=" + enc);
  if (!res.ok) throw new Error("feed request failed");
  const data = await res.json();
  if (data.status !== "ok") throw new Error(data.message || "feed error");
  return mapRss2json(data);
}

// Sample posts for local development only. They are never shown to real
// visitors: add ?demo to the URL to see them.
const SAMPLE_POSTS = [
  {
    title: "Why I Started Writing in Public",
    link: "#",
    pubDate: "2026-06-10",
    categories: ["Intention"],
    description:
      "I kept a private notebook for years. Here's what changed when I started putting the messy drafts out where people could actually read them, and why it made the thinking sharper.",
  },
  {
    title: "The Case for Doing Less, Better",
    link: "#",
    pubDate: "2026-05-22",
    categories: ["Life", "Intention"],
    description:
      "Most of my best work came from the weeks I said no to almost everything. A short argument for narrowing your focus until it almost feels uncomfortable.",
  },
  {
    title: "Notes on Building Small Things",
    link: "#",
    pubDate: "2026-05-01",
    categories: ["Life"],
    description:
      "A scaffold you can actually look at beats a perfect plan you never ship. Some scattered thoughts on starting tiny and letting the shape reveal itself.",
  },
];

/* Home signup: "Latest: <newest essay> · <date>", so the block shows the
   newsletter is alive. Stays hidden if the feed fails. */
function showLatest(post) {
  const el = document.getElementById("sub-latest");
  if (!el || !post || !post.link || post.link === "#") return;
  el.innerHTML = `Latest: <a id="sub-latest-link" href="${escapeHtml(withUtm(post.link, "home-latest", "signup"))}" target="_blank" rel="noopener">${escapeHtml(post.title)}</a> · <span>${fmtDate(post.pubDate)}</span>`;
  el.hidden = false;
}

async function init() {
  // Only the Home and Writing pages list posts, plus the
  // home start cards. Other pages need no feed at all.
  if (!els.list && !startCards) return;
  const demo = new URLSearchParams(location.search).has("demo");
  if (!CONFIG.substackUrl || demo) {
    setState("Demo mode, showing sample posts.");
    render(SAMPLE_POSTS);
    linkStartCards(SAMPLE_POSTS);
    if (els.state) els.state.classList.remove("hidden"); // keep the demo note visible
    return;
  }
  try {
    // Pages that ship with essays already in the HTML keep showing them while
    // (and if) the live feed loads, so there is no "Loading" flash and no empty page.
    if (!hasStaticPosts()) setState("Loading the latest…");
    const { posts: rawPosts } = await loadFromSubstack(CONFIG.substackUrl);
    const posts = rawPosts.map(cleanPost).filter((p) => p.link);
    render(posts);
    linkStartCards(posts);
    showLatest(posts[0]);
  } catch (err) {
    console.error(err);
    track("feed-error", "Substack feed failed");
    // Never render placeholder articles to real visitors, point them at
    // Substack instead, and the feed-error event above says it happened.
    if (els.state && !hasStaticPosts()) {
      els.state.innerHTML = `Latest posts are on <a href="${withUtm(CONFIG.substackUrl, "site", "feed-error")}" target="_blank" rel="noopener">Substack →</a>`;
      els.state.classList.remove("hidden");
      els.state.classList.remove("error");
    }
  }
}


/* ------------------------------------------------------------
   Home page motion. Everything here is decoration on top of a normal page:
   with reduced motion, no IntersectionObserver or no script, the hero is a still
   picture, the sheet and every section are simply visible.
   - The figure scrolls up with the page, a little slower, so the white sheet climbs over him.
   - He leans in slightly (never a full enlarge), the blue deepens, the heartbeat stretches.
   - The headline pops in word by word when the sheet arrives; sections below rise into place.
   - Tapping his face pulses the heartbeat. On desktop the figure follows the mouse a touch.
   ------------------------------------------------------------ */
function initHomeMotion() {
  const hero = document.getElementById("hero");
  const sheet = document.getElementById("sheet");
  if (!hero || !sheet) return;

  const prog = document.getElementById("prog");
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const canObserve = "IntersectionObserver" in window;
  const $ = (id) => document.getElementById(id);
  const face = $("face"), tilt = $("tilt"), pulser = $("pulser"), ring = $("ring"), beat = $("beat"),
        wordmark = $("wordmark"), shade = $("shade"), badge = $("badge"), cue = $("cue"), avatar = $("home-avatar");
  const clamp = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

  // Tap the face: pulse, ring, heartbeat burst (a small reward, not required for anything).
  const faceImg = $("faceImg");
  if (faceImg && !reduce) {
    faceImg.addEventListener("click", () => {
      pulser.classList.remove("pulse"); ring.classList.remove("go"); beat.classList.remove("fast");
      void pulser.offsetWidth;
      pulser.classList.add("pulse"); ring.classList.add("go"); beat.classList.add("fast");
      track("home-face-tap", "Tapped the face");
    });
  }

  if (reduce) return; // still hero, nothing hidden, nothing moving

  // Split the headline into words so they can pop in one by one.
  const title = $("home-title");
  const words = [];
  if (title) {
    const split = (node) => {
      [...node.childNodes].forEach((n) => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(" ")); return; }
            const w = document.createElement("span");
            w.className = "w pp"; w.textContent = part; words.push(w); frag.appendChild(w);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1) split(n);
      });
    };
    split(title);
  }
  let pendingRev = [], revealIfPast = () => {};
  const pops = [...words, ...sheet.querySelectorAll("[data-pop]")];
  pops.forEach((el, i) => { el.classList.add("pp"); el.style.setProperty("--i", i); });

  if (canObserve) {
    document.documentElement.classList.add("js");
    // Pop: when the sheet has risen about a quarter of the way up the screen.
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) { sheet.classList.remove("pre"); io.disconnect(); }
    }, { rootMargin: "0px 0px -24% 0px" });
    io.observe(sheet);

    // Rise: cards, panels and headings below the sheet ease up as they arrive.
    const targets = [".start-card", ".talk", ".panel", ".speak-cta", ".signup", ".sec-head", ".home-quote", ".home-bio"];
    targets.forEach((sel) => document.querySelectorAll(sel).forEach((el, i) => {
      el.classList.add("rev"); el.style.setProperty("--i", i % 3);
    }));
    const rio = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        const el = e.target;
        el.classList.add("in"); rio.unobserve(el);
        // Hand the element back to its normal styles (hover lift etc.) once it has landed.
        setTimeout(() => el.classList.remove("rev", "in"), 1500);
      });
    }, { rootMargin: "0px 0px -12% 0px" });
    document.querySelectorAll(".rev").forEach((el) => rio.observe(el));
    // Anything already scrolled past (a deep link, a fast flick) must not stay hidden.
    pendingRev = [...document.querySelectorAll(".rev")];
    revealIfPast = () => {
      if (!pendingRev.length) return;
      pendingRev = pendingRev.filter((el) => {
        if (!el.classList.contains("rev")) return false;
        if (el.getBoundingClientRect().bottom < 0) { el.classList.add("in"); rio.unobserve(el); setTimeout(() => el.classList.remove("rev", "in"), 1500); return false; }
        return !el.classList.contains("in");
      });
    };
  }

  // Scroll-linked motion.
  let px = 0, py = 0, queued = false;
  const render = () => {
    queued = false;
    const y = window.pageYOffset;
    const hh = hero.offsetHeight || window.innerHeight;
    const t = Math.min(y, hh), u = t / hh;
    if (y < hh * 1.3) {
      face.style.setProperty("--fy", t * 0.22 + "px");
      face.style.setProperty("--fs", 1 + 0.06 * u);
      wordmark.style.setProperty("--wy", t * 0.42 + "px");
      wordmark.style.setProperty("--wx", -u * 5 + "vw");
      wordmark.style.letterSpacing = -0.04 + 0.06 * u + "em";
      wordmark.style.opacity = 1 - 0.55 * u;
      beat.style.setProperty("--by", t * 0.32 + "px");
      beat.style.setProperty("--bx", -u * 5 + "vw");
      beat.style.setProperty("--bs", 1 + 0.55 * u);
      shade.style.setProperty("--shade", 0.62 * u);
      badge.style.transform = "translateX(" + -u * 60 + "px)";
      badge.style.opacity = 1 - 1.5 * u;
      cue.style.opacity = 1 - 3 * u;
      const par = 1 - clamp(y / (hh * 0.4));
      tilt.style.transform = "translate(" + px * 12 * par + "px," + py * 8 * par + "px) rotate(" + px * 0.6 * par + "deg)";
    }
    revealIfPast();
    if (avatar) {
      const a = clamp((y - hh * 0.72) / (hh * 0.2));
      avatar.style.opacity = a; avatar.style.width = 40 * a + "px"; avatar.style.marginRight = -12 * (1 - a) + "px";
    }
    if (prog) {
      const doc = document.documentElement.scrollHeight - window.innerHeight;
      prog.style.setProperty("--p", doc > 0 ? clamp(y / doc) : 0);
    }
  };
  const schedule = () => { if (!queued) { queued = true; requestAnimationFrame(render); } };
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule);
  window.addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch") return;
    const nx = (e.clientX / window.innerWidth - 0.5) * 2, ny = (e.clientY / window.innerHeight - 0.5) * 2;
    px += (nx - px) * 0.5; py += (ny - py) * 0.5; schedule();
  }, { passive: true });
  render();
}
initHomeMotion();

init();
