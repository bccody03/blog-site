/* ============================================================
   CONFIG: where the forms send their messages. (The essays feed is in feed.js.)
   ============================================================ */
const CONFIG = {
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
  substackLinks: [
    ...document.querySelectorAll(".js-substack"),
    document.getElementById("substack-link-footer"),
  ],
};

els.year.textContent = new Date().getFullYear();
const lessMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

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

// Point the Substack links (nav + book CTA) at the configured URL.
if (SUBSTACK_URL) {
  els.substackLinks.forEach((a) => {
    if (!a) return;
    a.href = withUtm(SUBSTACK_URL, "site", a.id || "link");
  });
}

/* Newsletter signup: our own form hands the email to Substack's subscribe
   page (they confirm there). Counting the submit here is the one thing the
   old embed iframe could never tell us, which page earns subscribers. */
document.querySelectorAll(".news-form").forEach((form) => {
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
      if (sub) sub.href = withUtm(SUBSTACK_URL + "/subscribe?email=" + encodeURIComponent(email), "subscribe", "book-chapter-done");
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

// One choice from a row of chips, kept in a hidden field. Tap again to undo.
function chipRow(box, input, onPick) {
  if (!box || !input) return null;
  const pick = (value) => {
    input.value = value;
    box.querySelectorAll(".cat").forEach((c) => {
      const on = !!value && c.dataset.cat === value;
      c.classList.toggle("active", on);
      c.setAttribute("aria-pressed", String(on));
    });
    if (onPick) onPick(value);
  };
  box.addEventListener("click", (e) => {
    const chip = e.target.closest(".cat");
    if (chip) pick(chip.classList.contains("active") ? "" : chip.dataset.cat);
  });
  return pick;
}
chipRow(reflectCats, reflectCatInput, (v) => { if (v) track("reflect-topic-" + v, "Topic chosen"); });

// Speaking: "Ask for this talk" on a card picks that talk in the form it jumps to.
const talkCards = [...document.querySelectorAll(".talk[data-talk]")];
const pickTalk = chipRow(document.getElementById("invite-talks"), document.getElementById("invite-talk"), (v) => {
  talkCards.forEach((c) => c.classList.toggle("picked", c.dataset.talk === v));
  if (v) track("speaking-talk-" + v.toLowerCase().replace(/[^a-z0-9]+/g, "-"), "Talk chosen");
});
if (pickTalk) talkCards.forEach((c) => c.querySelector(".talk-ask").addEventListener("click", () => pickTalk(c.dataset.talk)));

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
      _subject: "Speaking invitation from blakecody.com" + (val("invite-talk") ? ": " + val("invite-talk") : ""),
      category: "Speaking invitation",
      talk: val("invite-talk") || "Not picked",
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

// How many posts to show, from the list's data-limit ("0" or missing = all).
// Lets one app.js serve home (latest 3) + the full archive.
function postLimit() {
  const n = parseInt((els.list && els.list.getAttribute("data-limit")) || "0", 10);
  return n > 0 ? n : Infinity;
}

// Default cover for posts with no image (or whose image fails to load): dark,
// a heartbeat line and the title. Decorative, the title
// is repeated as text under it, so it's hidden from screen readers.
const HEARTBEAT_SVG = '<svg viewBox="0 0 600 120" preserveAspectRatio="none" aria-hidden="true"><path d="M0 60 L70 60 L90 20 L110 100 L130 8 L150 112 L170 40 L190 78 L215 60 L300 60 C330 60 340 40 370 40 C400 40 410 80 440 80 C470 80 480 45 510 45 C540 45 555 70 600 60" fill="none" stroke="#8fa1ff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
function defaultCover(escapedTitle) {
  return `<div class="post-thumb post-thumb-default" aria-hidden="true">${HEARTBEAT_SVG}<span class="post-cover-title">${escapedTitle}</span></div>`;
}

// Build the HTML for a single post card. "lead" is the large one at the top of Essays.
function postCard(p, lead) {
  const img = escapeHtml(p.image || "");
  const title = escapeHtml(p.title);
  const thumb = img
    ? `<div class="post-thumb"><img src="${img}" alt="" ${lead ? 'fetchpriority="high"' : 'loading="lazy"'} width="480" height="270" /></div>`
    : defaultCover(title);
  const campaign = (els.list && els.list.getAttribute("data-campaign")) || "home-latest";
  const href = p.link ? escapeHtml(withUtm(p.link, campaign, "card")) : escapeHtml(SUBSTACK_URL);
  return `
      <a class="post${lead ? " lead" : ""}" data-topic="${escapeHtml(p.topic || "")}" href="${href}" target="_blank" rel="noopener">
        ${thumb}
        <div class="post-body">
          <div class="post-meta">${fmtDate(p.pubDate)}</div>
          <h3 class="post-title">${title}</h3>
          <p class="post-excerpt">${escapeHtml(p.subtitle || excerpt(p.description))}</p>
          ${lead ? '<span class="post-more">Read the essay</span>' : ""}
        </div>
      </a>`;
}

// If a cover image can't be fetched, swap in the default cover instead of
// leaving an empty grey box. (Error events don't bubble, so listen in capture.)
function swapBrokenCovers() {
  if (!els.list || els.list.dataset.coverGuard) return;
  els.list.dataset.coverGuard = "1";
  const swap = (img) => {
    if (!img || img.tagName !== "IMG" || !img.closest(".post-thumb")) return;
    img.closest(".post-thumb").outerHTML = defaultCover(escapeHtml(img.closest(".post").querySelector(".post-title").textContent));
  };
  els.list.addEventListener("error", (e) => swap(e.target), true);
  // The first picture can fail before this script runs.
  els.list.querySelectorAll("img").forEach((img) => { if (img.complete && !img.naturalWidth && img.loading !== "lazy") swap(img); });
}

swapBrokenCovers();

function renderList(posts) {
  const full = postLimit() === Infinity;
  els.list.innerHTML = posts.slice(0, postLimit()).map((p, i) => postCard(p, full && i === 0)).join("");
}

/* Essays page: topic buttons, the newest essay large, and a first helping of the rest
   with a button for all of them. It only shows and hides what is already on the page,
   so without this script every essay is simply there. */
const TOPICS = ["Overthinking", "Discipline", "Hard seasons", "Letting go", "Life"];
const FIRST_LOOK = 13; // the large one, then four rows of three
const shelf = { box: document.getElementById("post-filters"), all: document.getElementById("post-all"), count: document.getElementById("post-count"), topic: "", open: false };
function arrange() {
  if (!shelf.box || !els.list) return;
  const cards = [...els.list.querySelectorAll(".post")];
  const match = (c) => !shelf.topic || c.dataset.topic === shelf.topic;
  cards.forEach((c, i) => {
    c.classList.toggle("lead", !shelf.topic && i === 0);
    c.hidden = !match(c) || (!shelf.topic && !shelf.open && i >= FIRST_LOOK);
  });
  shelf.all.hidden = !!shelf.topic || shelf.open || cards.length <= FIRST_LOOK;
  shelf.all.textContent = "Show all " + cards.length + " essays";
  return cards.filter(match).length;
}
if (shelf.box && els.list) {
  const used = new Set([...els.list.querySelectorAll(".post")].map((c) => c.dataset.topic));
  shelf.box.innerHTML = ["", ...TOPICS.filter((t) => used.has(t))]
    .map((t) => `<button type="button" class="cat" data-cat="${t}" aria-pressed="${!t}">${t || "All"}</button>`).join("");
  arrange();
  let timer = 0;
  shelf.box.addEventListener("click", (e) => {
    const chip = e.target.closest(".cat");
    if (!chip || chip.dataset.cat === shelf.topic) return;
    shelf.topic = chip.dataset.cat;
    shelf.box.querySelectorAll(".cat").forEach((c) => c.setAttribute("aria-pressed", String(c === chip)));
    track("archive-filter-" + (shelf.topic || "all"), "Archive filter: " + (shelf.topic || "all"));
    const show = () => {
      const n = arrange();
      els.list.classList.remove("swap");
      shelf.count.textContent = n + (n === 1 ? " essay" : " essays");
    };
    clearTimeout(timer);
    if (lessMotion) return show();
    els.list.classList.add("swap");
    timer = setTimeout(show, 180);
  });
  shelf.all.addEventListener("click", () => {
    const next = els.list.querySelectorAll(".post")[FIRST_LOOK];
    shelf.open = true;
    arrange();
    if (next) next.focus({ preventScroll: true }); // keyboards carry on where the list grew
    track("archive-show-all", "Archive: show all");
  });
}

/* The essays written into the page: they carry Blake's own subtitles, and the feed
   only reaches back 20 posts, so these are kept and the feed is added on top. */
function readStaticPosts() {
  if (!els.list) return [];
  return [...els.list.querySelectorAll(".post")].map((a) => {
    const text = (sel) => ((a.querySelector(sel) || {}).textContent || "").trim();
    const img = a.querySelector(".post-thumb img");
    return {
      title: text(".post-title"),
      link: a.href.split("?")[0],
      pubDate: text(".post-meta"),
      subtitle: text(".post-excerpt"),
      image: img ? img.getAttribute("src") : "",
      topic: a.dataset.topic || "",
    };
  });
}
function mergePosts(fixed, live) {
  const byKey = new Map(fixed.map((p) => [essayKey(p.link), p]));
  live.forEach((p) => {
    const have = byKey.get(essayKey(p.link));
    byKey.set(essayKey(p.link), have
      ? { ...p, ...have, image: have.image || p.image }
      : { ...p, topic: (p.categories || []).find((c) => TOPICS.includes(c)) || "" });
  });
  return [...byKey.values()].sort((a, b) => toDate(b.pubDate) - toDate(a.pubDate));
}

let allPosts = [];
function render(live) {
  const fixed = readStaticPosts();
  const known = new Set(fixed.map((p) => essayKey(p.link)));
  allPosts = mergePosts(fixed, live);
  if (!allPosts.length) {
    setState("Nothing here yet. New essays will show up here automatically.");
    return;
  }
  els.state.classList.add("hidden");
  // Nothing new since the page was built: leave the list alone, so nothing flickers.
  if (!fixed.length || live.some((p) => !known.has(essayKey(p.link)))) {
    renderList(allPosts);
    arrange();
  }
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

async function init() {
  if (!els.list) return; // only Essays and 404 list essays here (Home does its own, in site.js)
  const hasEssays = !!els.list.querySelector(".post");
  try {
    if (!hasEssays) setState("Loading the latest\u2026");
    render(await loadEssays());
  } catch (err) {
    console.error(err);
    track("feed-error", "Substack feed failed");
    if (els.state && !hasEssays) {
      els.state.innerHTML = `Latest posts are on <a href="${withUtm(SUBSTACK_URL, "site", "feed-error")}" target="_blank" rel="noopener">Substack \u2192</a>`;
      els.state.classList.remove("hidden", "error");
    }
  }
}
init();

/* Book page: the book turns toward the mouse; on a phone it turns a little as you scroll. */
(function () {
  const book = document.querySelector(".b3");
  if (!book || lessMotion) return;
  const stage = document.querySelector(".phead-book");
  const rest = { x: 4, y: -28 };
  const at = { ...rest };
  let to = { ...rest }, raf = 0;
  const step = () => {
    at.x += (to.x - at.x) * 0.1;
    at.y += (to.y - at.y) * 0.1;
    book.style.setProperty("--rx", at.x.toFixed(2) + "deg");
    book.style.setProperty("--ry", at.y.toFixed(2) + "deg");
    raf = Math.abs(to.x - at.x) + Math.abs(to.y - at.y) > 0.05 ? requestAnimationFrame(step) : 0;
  };
  const turn = (x, y) => { to = { x, y }; if (!raf) raf = requestAnimationFrame(step); };
  stage.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    const r = book.parentElement.getBoundingClientRect();
    const near = (v) => Math.max(-1, Math.min(1, v));
    turn(rest.x - 9 * near((e.clientY - r.top - r.height / 2) / 320), rest.y + 20 * near((e.clientX - r.left - r.width / 2) / 560));
  });
  stage.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") turn(rest.x, rest.y); });
  if (window.matchMedia("(hover: none)").matches) {
    window.addEventListener("scroll", () => turn(rest.x, Math.min(-8, rest.y + window.scrollY / 14)), { passive: true });
  }
})();

/* Book page: a line along the header that fills as you read the chapter. */
(function () {
  const text = document.querySelector(".excerpt-free");
  const top = document.querySelector(".top");
  if (!text || !top) return;
  const line = document.createElement("div");
  line.className = "readline";
  line.setAttribute("aria-hidden", "true");
  top.appendChild(line);
  let waiting = false;
  const draw = () => {
    waiting = false;
    const r = text.getBoundingClientRect();
    const eye = window.innerHeight * 0.6; // roughly the line being read
    const done = Math.max(0, Math.min(1, (eye - r.top) / r.height));
    line.style.transform = "scaleX(" + done.toFixed(4) + ")";
    line.classList.toggle("on", done > 0 && r.bottom > 0);
  };
  const ask = () => { if (!waiting) { waiting = true; requestAnimationFrame(draw); } };
  window.addEventListener("scroll", ask, { passive: true });
  window.addEventListener("resize", ask);
  draw();
})();
