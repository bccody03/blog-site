/* Home + Videos behavior: video cards, lightbox player, filters, section fades, latest essays, click counts. */
(function () {
  var d = document;
  var root = d.documentElement;
  var reduce = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  var $ = function (id) { return d.getElementById(id); };
  var esc = function (s) { return String(s || "").replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var V = (window.VIDEOS || []).map(function (v, i) { v.i = i; return v; });
  var TOPICS = ["All", "Overthinking", "Discipline", "Hard seasons", "Letting go", "Life"];
  var PLAY = '<span class="play" aria-hidden="true"><svg width="14" height="14" viewBox="0 0 24 24" fill="#fff"><path d="M7 4l14 8-14 8z"/></svg></span>';

  function track(name) {
    try { if (window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path: name, title: name, event: true }); } catch (e) {}
  }
  d.addEventListener("click", function (e) {
    var el = e.target.closest && e.target.closest("[data-track]");
    if (el) track(el.getAttribute("data-track"));
  });
  d.addEventListener("submit", function (e) {
    var f = e.target;
    if (!f.matches || !f.matches(".news-form")) return;
    track("signup-" + (f.getAttribute("data-where") || "site"));
    /* Brief "Sending…" state. The form itself still goes to Substack exactly as before. */
    var b = f.querySelector('button[type="submit"]');
    if (!b || b.getAttribute("aria-busy")) return;
    var label = b.textContent;
    b.style.minWidth = b.offsetWidth + "px";
    b.textContent = "Sending\u2026";
    b.setAttribute("aria-busy", "true");
    setTimeout(function () { b.textContent = label; b.removeAttribute("aria-busy"); b.style.minWidth = ""; }, 1400);
  });

  var y = $("year"); if (y) y.textContent = new Date().getFullYear();

  function capHtml(v) {
    var t = esc(v.title), hi = esc(v.hi);
    if (hi && t.toLowerCase().indexOf(hi.toLowerCase()) > -1) {
      var at = t.toLowerCase().indexOf(hi.toLowerCase());
      t = t.slice(0, at) + "<em>" + t.slice(at, at + hi.length) + "</em>" + t.slice(at + hi.length);
    }
    return t;
  }
  function fmtDur(s) { s = Math.round(s); return Math.floor(s / 60) + ":" + ("0" + (s % 60)).slice(-2); }
  function thumb(v, featured) {
    var inner = v.cover
      ? '<img src="' + esc(v.cover) + '" alt="" ' + (featured ? 'fetchpriority="high"' : 'loading="lazy"') + ' decoding="async" />'
      : '<span class="cap">' + capHtml(v) + "</span>";
    /* Branded cover: topic and title sit on the picture, with the key word in blue. */
    if (v.cover) inner += '<span class="vcap' + (v.title.length > 26 ? " long" : "") + '" aria-hidden="true"><small>' + esc(v.topic) + "</small><b>" + capHtml(v) + "</b></span>";
    if (v.dur) inner += '<span class="dur" aria-hidden="true">' + fmtDur(v.dur) + "</span>";
    return '<button type="button" class="vthumb" data-play="' + v.i + '" aria-label="Play video: ' + esc(v.title) + (v.dur ? ", " + fmtDur(v.dur) : "") + '">' + inner + PLAY + "</button>";
  }
  function card(v, meta) {
    meta = meta && !v.cover; /* covers carry their own title */
    return '<div class="vcard">' + thumb(v) + (meta ? '<div class="vmeta"><b>' + esc(v.title) + "</b><span>" + esc(v.topic) + "</span></div>" : "") + "</div>";
  }

  /* Home: latest four */
  var row = $("video-row");
  if (row) row.innerHTML = V.length ? V.slice(0, 4).map(function (v) { return card(v, true); }).join("") : '<p class="empty">The first videos are on the way.</p>';

  /* Home: "What are you going through?" One tap gives one video and one essay (picks-data.js).
     Wide screens show the match beside the list, phones open it under the answer tapped. */
  (function () {
    var box = $("picks"), P = (window.PICKS || []).map(function (p) {
      return { p: p, v: V.filter(function (v) { return v.src.split("/").pop().replace(/\.mp4$/, "") === p.video; })[0] };
    }).filter(function (o) { return o.v; });
    if (!box || !P.length) return;
    box.innerHTML = P.map(function (o, i) { return '<button type="button" class="pick" aria-pressed="false" data-pick="' + i + '">' + esc(o.p.say) + "</button>"; }).join("");
    box.classList.add("ready");
    var out = d.createElement("div");
    out.className = "pick-out"; out.setAttribute("role", "region"); out.setAttribute("aria-label", "Picked for you");
    var said = d.createElement("p");
    said.className = "sr-only"; said.setAttribute("aria-live", "polite");
    box.parentNode.insertBefore(said, box.nextSibling);
    function choose(b, tapped) {
      var o = P[+b.getAttribute("data-pick")], p = o.p, was = b.getBoundingClientRect().top;
      Array.prototype.forEach.call(box.querySelectorAll(".pick"), function (x) { x.setAttribute("aria-pressed", String(x === b)); });
      out.innerHTML = '<div class="pick-watch"><p class="label">Watch</p>' + thumb(o.v) + "</div>" +
        '<a class="pick-read" href="https://bccody.substack.com/p/' + esc(p.essay) + '?utm_source=blakecody.com&amp;utm_medium=referral&amp;utm_campaign=home-picks" target="_blank" rel="noopener" data-track="pick-essay-' + esc(p.essay) + '">' +
        '<p class="label">Then read</p><img src="' + esc(p.image) + '" alt="" width="480" height="270" loading="lazy" decoding="async" /><b>' + esc(p.title) + "</b><span>" + esc(p.line) + '</span><em>Read the essay</em></a>';
      out.classList.remove("in"); void out.offsetWidth; out.classList.add("in");
      if (!tapped) { box.appendChild(out); return; }
      /* On phones the match opens under the answer. If that shifts the answer, keep it where the thumb is. */
      b.parentNode.insertBefore(out, b.nextSibling);
      var moved = b.getBoundingClientRect().top - was;
      if (moved) window.scrollBy({ top: moved, behavior: "instant" });
      said.textContent = "Picked for you: the video " + o.v.title + ", and the essay " + p.title + ".";
      track("pick-" + p.say.toLowerCase().replace(/'/g, "").replace(/[^a-z0-9]+/g, "-"));
    }
    out.addEventListener("error", function (e) { if (e.target.tagName === "IMG" && e.target.closest(".pick-read")) e.target.remove(); }, true);
    box.addEventListener("click", function (e) {
      var b = e.target.closest(".pick");
      if (b && b.getAttribute("aria-pressed") !== "true") choose(b, true);
    });
    if (window.matchMedia("(min-width: 861px)").matches) choose(box.querySelector(".pick"), false);
  })();

  /* Videos page */
  var grid = $("video-grid"), chips = $("chips"), count = $("video-count"), feat = $("featured"), watch = $("watch-btn");
  var filter = "All";
  function shown() { return filter === "All" ? V : V.filter(function (v) { return v.topic === filter; }); }
  var countLive = $("video-count-live"), chipInd = null, swapTimer = 0, tickRaf = 0;
  function countText(n) { return n + (n === 1 ? " video" : " videos"); }
  function chipButtons() { return Array.prototype.slice.call(chips.querySelectorAll(".chip")); }
  function drawCards() {
    var list = shown();
    /* The newest video is already featured above, so "All" starts with the next one. */
    var cards = filter === "All" ? list.slice(1) : list;
    grid.innerHTML = cards.length ? cards.map(function (v) { return card(v, true); }).join("") : '<p class="empty">Nothing here yet. New videos land every week.</p>';
    return list.length;
  }
  /* The count ticks to its new value over about 300ms; screen readers hear only the final number. */
  function setCount(n, animate) {
    if (countLive) countLive.textContent = countText(n);
    var from = parseInt(count.textContent, 10);
    cancelAnimationFrame(tickRaf);
    if (!animate || reduce || isNaN(from) || from === n) { count.textContent = countText(n); return; }
    var t0 = performance.now();
    (function step(now) {
      var p = Math.min(1, (now - t0) / 300);
      count.textContent = countText(Math.round(from + (n - from) * p));
      if (p < 1) tickRaf = requestAnimationFrame(step);
    })(t0);
  }
  /* One shared highlight slides between chips. It is built from two round caps and a
     stretchable middle so it stays a clean pill while only transforms animate. */
  function moveIndicator(animate) {
    if (!chipInd) return;
    var on = chips.querySelector('.chip[aria-pressed="true"]');
    if (!on) return;
    var box = chips.getBoundingClientRect(), r = on.getBoundingClientRect();
    var x = r.left - box.left, y = r.top - box.top, w = r.width, h = r.height;
    var parts = chipInd.children;
    chipInd.classList.toggle("snap", !animate);
    for (var i = 0; i < 3; i++) parts[i].style.height = h + "px";
    parts[0].style.width = parts[2].style.width = h + "px";
    parts[0].style.transform = "translate(" + x + "px," + y + "px)";
    parts[1].style.transform = "translate(" + (x + h / 2 - 1) + "px," + y + "px) scaleX(" + Math.max(0, (w - h + 2) / 100) + ")";
    parts[2].style.transform = "translate(" + (x + w - h) + "px," + y + "px)";
  }
  function setFilter(t) {
    if (t === filter) return;
    filter = t;
    chipButtons().forEach(function (b) { b.setAttribute("aria-pressed", String(b.textContent === filter)); });
    moveIndicator(true);
    setCount(shown().length, true);
    clearTimeout(swapTimer);
    if (reduce) { drawCards(); return; }
    /* Simple fade: everything eases out, the grid swaps, the matches ease back in. */
    grid.classList.remove("entering");
    grid.classList.add("leaving");
    swapTimer = setTimeout(function () {
      drawCards();
      grid.classList.remove("leaving");
      grid.classList.add("entering");
      swapTimer = setTimeout(function () { grid.classList.remove("entering"); }, 320);
    }, 200);
  }
  if (grid && chips) {
    chips.innerHTML = '<span class="chip-ind" aria-hidden="true"><i></i><i></i><i></i></span>' +
      TOPICS.map(function (t) { return '<button type="button" class="chip" aria-pressed="' + (t === filter) + '">' + t + "</button>"; }).join("");
    chipInd = chips.querySelector(".chip-ind");
    chips.classList.add("has-ind");
    chips.addEventListener("click", function (e) { var b = e.target.closest(".chip"); if (b) setFilter(b.textContent); });
    setCount(drawCards(), false);
    moveIndicator(false);
    window.addEventListener("resize", function () { moveIndicator(false); });
    window.addEventListener("load", function () { moveIndicator(false); });
    if (d.fonts && d.fonts.ready) d.fonts.ready.then(function () { moveIndicator(false); });
    if (feat && V[0]) feat.outerHTML = thumb(V[0], true);
    if (watch && V[0]) { watch.setAttribute("data-play", "0"); watch.setAttribute("aria-label", "Watch: " + V[0].title); }
    else if (watch) watch.hidden = true;
    /* "New this week" only when the newest video really is under a week old. */
    var label = $("feat-label");
    if (label && V[0]) {
      var age = V[0].date ? (Date.now() - new Date(V[0].date + "T12:00:00").getTime()) / 864e5 : Infinity;
      label.textContent = age >= -1 && age < 7.5 ? "New this week" : "Latest video";
    }
    /* Tell search engines about each video (name, cover, date, length, file). */
    var site = "https://blakecody.com/", items = V.filter(function (v) { return v.src && v.cover && v.date && isFile(v.src); }).map(function (v) {
      var o = { "@type": "VideoObject", name: v.title, description: v.title + ". A short video from Blake Cody on " + v.topic.toLowerCase() + ".",
        thumbnailUrl: site + v.cover, uploadDate: v.date + "T12:00:00-05:00", contentUrl: site + v.src, url: site + "videos.html" };
      if (v.dur) o.duration = "PT" + Math.floor(v.dur / 60) + "M" + (Math.round(v.dur) % 60) + "S";
      return o;
    });
    if (items.length) {
      var ld = d.createElement("script");
      ld.type = "application/ld+json";
      ld.textContent = JSON.stringify({ "@context": "https://schema.org", "@graph": items });
      d.head.appendChild(ld);
    }
  }

  /* Lightbox player: eases open and shut, slides between videos, locks page scroll,
     closes on Esc or a backdrop click, and hands focus back to the thumbnail. */
  var lb = $("lightbox"), stage = $("lb-stage"), lbTitle = $("lb-title"), lbTopic = $("lb-topic"), cur = -1, opener = null, swapping = false;
  var lbInner = lb ? lb.querySelector(".lb-in") : null;
  function isFile(src) { return /\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(src); }
  function fill(i) {
    var v = V[i], old = stage.querySelector("video");
    cur = i;
    lbTitle.textContent = v.title; lbTopic.textContent = v.topic;
    unask();
    if (v.src && isFile(v.src)) {
      /* The same player is kept from one video to the next: phones only allow sound on one that was tapped. */
      if (!old) {
        stage.innerHTML = '<video controls autoplay playsinline preload="metadata"></video>';
        old = stage.querySelector("video");
        old.addEventListener("ended", ask);
        old.addEventListener("play", unask);
      }
      old.poster = v.cover || "";
      old.src = v.src;
      var p = old.play(); if (p && p.catch) p.catch(function () {});
    } else stage.innerHTML = v.src
      ? '<iframe src="' + esc(v.src) + '" title="' + esc(v.title) + '" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>'
      : '<p class="soon">This one is uploading. Check back soon.</p>';
    track("video-play-" + v.title.toLowerCase().replace(/[^a-z0-9]+/g, "-"));
  }

  /* When a video ends: the newsletter, once they have seen what it is about. The form is a
     copy of the one on the page, so it goes to Substack the same way. */
  var signedUp = false;
  function unask() { var c = stage.querySelector(".lb-end"); if (c) c.remove(); }
  function ask() {
    var vid = stage.querySelector("video"), form = d.querySelector(".news-band .news-form");
    if (!vid || !lb.open || stage.querySelector(".lb-end")) return;
    if (d.fullscreenElement && d.exitFullscreen) d.exitFullscreen();
    else if (vid.webkitDisplayingFullscreen && vid.webkitExitFullscreen) vid.webkitExitFullscreen();
    var c = d.createElement("div");
    c.className = "lb-end";
    c.innerHTML = '<div role="status"><p class="lb-ask">' + (signedUp ? "Thanks for watching." : "Want more like this?") + "</p>" +
      (signedUp ? "" : "<p>I send one honest essay every week. It's free.</p>") + "</div>" +
      '<div class="lb-again"><button type="button" class="btn btn-outline" data-end="again">Watch again</button>' +
      (V.length > 1 ? '<button type="button" class="btn btn-light" data-end="next">Next video</button>' : "") + "</div>";
    if (form && !signedUp) {
      var f = form.cloneNode(true), mail = f.querySelector('input[type="email"]');
      f.setAttribute("data-where", "video-end");
      f.querySelector('[name="utm_content"]').value = "video-end";
      f.querySelector("label").htmlFor = mail.id = "end-email";
      mail.value = "";
      f.addEventListener("submit", function () {
        signedUp = true;
        setTimeout(function () {
          var t = d.createElement("p");
          t.className = "lb-done"; t.setAttribute("role", "status");
          t.textContent = "Almost done. Confirm on the Substack page that just opened.";
          f.replaceWith(t);
        }, 1400);
      });
      c.insertBefore(f, c.lastChild);
    }
    c.addEventListener("click", function (e) {
      var b = e.target.closest("[data-end]");
      if (!b) return;
      if (b.getAttribute("data-end") === "next") { go(1); return; }
      unask(); vid.currentTime = 0; vid.play(); vid.focus({ preventScroll: true });
    });
    var had = d.activeElement;
    stage.appendChild(c);
    if (had && had.closest && had.closest(".lb-side") && had.id !== "lb-close") (c.querySelector('[data-end="next"]') || $("lb-close")).focus({ preventScroll: true });
    track("video-finished");
  }

  function open(i) {
    if (!V[i] || !lb) return;
    if (!lb.open) {
      opener = d.activeElement;
      lb.classList.remove("closing");
      fill(i);
      root.classList.add("lb-open");
      if (lb.showModal) lb.showModal(); else lb.setAttribute("open", "");
      hint();
    } else fill(i);
  }
  /* The next (1) or previous (-1) video. On the Videos page it stays inside the topic picked there. */
  function go(way, swiped) {
    if (swapping || V.length < 2) return;
    var list = grid ? shown() : V, at = list.indexOf(V[cur]);
    if (at < 0 || list.length < 2) { list = V; at = cur; }
    var n = list[(at + way + list.length) % list.length].i;
    if (reduce || !lbInner) { fill(n); return; }
    swapping = true;
    /* A button slips it 12px sideways; a swipe carries on in the direction of the finger. */
    lbInner.style.setProperty("--ox", swiped ? "0px" : -12 * way + "px");
    lbInner.style.setProperty("--oy", swiped ? -36 * way + "vh" : "0px");
    lbInner.classList.add("swap-out");
    stage.style.transform = "";
    setTimeout(function () {
      fill(n);
      lbInner.classList.remove("swap-out");
      lbInner.classList.add("swap-pre"); /* the new one waits on the other side */
      void lbInner.offsetWidth;
      lbInner.classList.remove("swap-pre");
      lbInner.classList.add("swap-in");
      setTimeout(function () { lbInner.classList.remove("swap-in"); swapping = false; }, 360);
    }, 180);
  }

  /* Phones: swipe up for the next video, down for the one before. The bottom strip is left
     to the player's own controls. */
  if (lb) (function () {
    var y0 = 0, x0 = 0, t0 = 0, dy = 0, on = false, mine = false;
    lb.addEventListener("touchstart", function (e) {
      var r = stage.getBoundingClientRect(), t = e.touches[0];
      on = e.touches.length === 1 && !swapping && V.length > 1 && stage.contains(e.target) && e.target.tagName !== "INPUT" && (stage.querySelector(".lb-end") || t.clientY < r.bottom - 72);
      mine = false; dy = 0; y0 = t.clientY; x0 = t.clientX; t0 = e.timeStamp;
    }, { passive: true });
    lb.addEventListener("touchmove", function (e) {
      if (!on) return;
      if (e.touches.length > 1) { on = false; stage.style.transform = ""; return; }
      dy = e.touches[0].clientY - y0;
      var dx = Math.abs(e.touches[0].clientX - x0);
      if (!mine) {
        if (Math.max(Math.abs(dy), dx) < 10) return;
        if (dx > Math.abs(dy)) { on = false; return; }
        mine = true;
        stage.classList.remove("settle");
      }
      if (e.cancelable) e.preventDefault();
      if (!reduce) stage.style.transform = "translateY(" + (dy * .8).toFixed(1) + "px)";
    }, { passive: false });
    function end(e) {
      if (!on) return;
      on = false;
      if (!mine) return;
      var quick = Math.abs(dy) > 30 && Math.abs(dy) / Math.max(1, e.timeStamp - t0) > .45;
      if (e.type === "touchend" && (Math.abs(dy) > 90 || quick)) { track("video-swipe"); go(dy < 0 ? 1 : -1, true); return; }
      stage.classList.add("settle");
      stage.style.transform = "";
    }
    lb.addEventListener("touchend", end);
    lb.addEventListener("touchcancel", end);
  })();
  /* Said once per visit, on touch screens only. */
  var hinted = false;
  function hint() {
    if (hinted || V.length < 2 || !window.matchMedia("(hover: none) and (max-width: 760px)").matches) return;
    hinted = true;
    var h = d.createElement("p");
    h.className = "lb-hint"; h.textContent = "Swipe up for the next one"; h.setAttribute("aria-hidden", "true");
    stage.appendChild(h);
    setTimeout(function () { h.remove(); }, 4200);
  }
  function close() {
    if (!lb.open || lb.classList.contains("closing")) return;
    var vid = stage.querySelector("video"); if (vid) vid.pause();
    if (reduce) { lb.close(); return; }
    lb.classList.add("closing");
    setTimeout(function () { lb.close(); lb.classList.remove("closing"); }, 220);
  }
  if (lb) {
    lb.addEventListener("close", function () {
      stage.innerHTML = "";
      root.classList.remove("lb-open");
      if (opener && d.contains(opener) && opener.focus) opener.focus();
      opener = null;
    });
    lb.addEventListener("cancel", function (e) { e.preventDefault(); close(); }); /* Esc */
    lb.addEventListener("click", function (e) { if (e.target === lb) close(); });
    $("lb-close").addEventListener("click", close);
    var nx = $("lb-next");
    if (nx) { if (V.length < 2) nx.hidden = true; nx.addEventListener("click", function () { go(1); }); }
    d.addEventListener("click", function (e) {
      var b = e.target.closest && e.target.closest("[data-play]");
      if (b) open(parseInt(b.getAttribute("data-play"), 10));
    });
  }

  /* One passive scroll listener for everything that follows the scroll position. */
  var scrollFns = [], ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () { ticking = false; var y = window.pageYOffset || 0; scrollFns.forEach(function (f) { f(y); }); });
  }
  window.addEventListener("scroll", onScroll, { passive: true });

  /* Nav: solid after 40px. Past the first screen it tucks away on the way down and
     returns on the way up (small thresholds stop it flickering on tiny movements). */
  (function () {
    var top = d.querySelector(".top");
    if (!top) return;
    top.classList.add("follows"); /* stays with the reader only once this script runs */
    var lastY = window.pageYOffset || 0, run = 0;
    function update(y) {
      top.classList.toggle("stuck", y > 40);
      var dy = y - lastY; lastY = y;
      if (reduce) return;
      if (y < 320) { run = 0; top.classList.remove("away"); return; }
      if ((dy > 0) !== (run > 0)) run = 0;
      run += dy;
      if (run > 56) top.classList.add("away");
      else if (run < -12) top.classList.remove("away");
    }
    scrollFns.push(update);
    update(lastY);
    top.addEventListener("focusin", function () { top.classList.remove("away"); });
  })();

  /* Home: the three newest essays. The page ships with the latest three written in;
     if Substack has newer ones, the titles and links are updated in place. */
  var rows = $("home-essays");
  function setPic(a, src) {
    var im = a.querySelector(".pic");
    if (!src) { if (im) im.remove(); return; }
    if (!im) {
      im = new Image();
      im.className = "pic"; im.alt = ""; im.loading = "lazy";
      a.insertBefore(im, a.firstChild);
    }
    im.src = src;
  }
  /* A picture that won't load simply goes; the title stands on its own. */
  if (rows) rows.addEventListener("error", function (e) { if (e.target.className === "pic") e.target.remove(); }, true);
  if (rows && typeof loadEssays === "function") {
    loadEssays().then(function (posts) {
      var links = rows.querySelectorAll("a");
      if (posts.length < links.length) return;
      Array.prototype.forEach.call(links, function (a, i) {
        if (essayKey(a.href) === essayKey(posts[i].link)) return;
        a.href = withUtm(posts[i].link, "home-essays");
        a.querySelector("b").textContent = plainText(posts[i].title);
        setPic(a, posts[i].image);
      });
    }).catch(function () { track("feed-error"); });
  }

  /* Motion. Everything here only starts hidden or grey if this script puts it there,
     and only below the screen, so if it never runs the page is simply complete. */
  function onArrive(els, prep, arrive) {
    var waiting = [];
    var io = new IntersectionObserver(function (entries) {
      if (!entries.some(function (en) { return en.isIntersecting; })) return;
      /* What arrived, plus anything a jump down the page skipped over. */
      waiting = waiting.filter(function (el) {
        if (el.getBoundingClientRect().top > window.innerHeight) return true;
        io.unobserve(el);
        arrive(el);
        return false;
      });
    }, { rootMargin: "0px 0px -12% 0px" });
    Array.prototype.forEach.call(els, function (el) {
      if (el.getBoundingClientRect().top < window.innerHeight) return;
      prep(el);
      waiting.push(el);
      io.observe(el);
    });
  }
  if (!reduce && "IntersectionObserver" in window) {
    /* Each section fades in once, 0.3s. */
    onArrive(d.querySelectorAll(".fade"), function (el) { el.classList.add("wait"); }, function (el) { el.classList.remove("wait"); });
    /* Its heading fills in from grey. */
    onArrive(d.querySelectorAll(".fade h2:not(#book-h)"), function (h) { h.classList.add("fill"); }, function (h) {
      h.classList.add("go");
      setTimeout(function () { h.classList.remove("fill", "go"); }, 850);
    });
  }

  /* ALIGNED on Home: the letters sit crooked and grey, then straighten into the word as it
     scrolls up the screen. Once straight it goes back to being an ordinary heading. */
  (function () {
    var h = $("book-h");
    if (!h || reduce || !h.animate || h.getBoundingClientRect().top < window.innerHeight) return;
    var word = h.textContent;
    /* Per letter, in ems and degrees: across, down, tilt. */
    var mess = [[-.34, .1, -24], [-.12, -.3, 17], [.06, .14, -36], [-.04, -.24, 26], [.1, .13, -15], [.16, -.32, 21], [.36, .06, -29]];
    var spans = [], p = 0, goal = 0, raf = 0, done = false, em = 0;
    function build() {
      if (done) return;
      h.textContent = word;
      /* Where each letter sits in the finished word, so there is no nudge at the end. */
      var r = d.createRange(), text = h.firstChild, home = [], i;
      for (i = 0; i < word.length; i++) { r.setStart(text, i); r.setEnd(text, i + 1); home.push(r.getBoundingClientRect().left); }
      em = parseFloat(getComputedStyle(h).fontSize);
      h.innerHTML = '<span class="sr-only">' + esc(word) + '</span><span class="ltrs" aria-hidden="true">' + word.split("").map(function (c) { return "<i>" + esc(c) + "</i>"; }).join("") + "</span>";
      spans = Array.prototype.map.call(h.querySelectorAll("i"), function (el, n) { return { el: el, fix: home[n] - el.getBoundingClientRect().left, m: mess[n % mess.length] }; });
      draw();
    }
    function draw() {
      spans.forEach(function (s, n) {
        /* The first letters settle a touch before the last. */
        var k = Math.min(1, Math.max(0, p * 1.3 - n * .05)), left = Math.pow(1 - k, 2.2);
        s.el.style.transform = "translate(" + (s.fix + s.m[0] * em * left).toFixed(2) + "px," + (s.m[1] * em * left).toFixed(2) + "px) rotate(" + (s.m[2] * left).toFixed(2) + "deg)";
        s.el.style.opacity = (.32 + .68 * k).toFixed(3);
      });
    }
    function aim() {
      var r = h.getBoundingClientRect(), vh = window.innerHeight, mid = r.top + r.height / 2;
      return Math.min(1, Math.max(0, (vh * .92 - mid) / (vh * .42)));
    }
    function step() {
      p += (goal - p) * .13;
      if (goal === 1 && p > .997) {
        done = true; raf = 0;
        h.textContent = word;
        window.removeEventListener("resize", build);
        return;
      }
      draw();
      raf = Math.abs(goal - p) > .002 ? requestAnimationFrame(step) : 0;
    }
    scrollFns.push(function () { if (done) return; goal = Math.max(goal, aim()); if (!raf && goal > p) raf = requestAnimationFrame(step); });
    window.addEventListener("resize", build);
    build();
    if (d.fonts && d.fonts.ready) d.fonts.ready.then(build);
  })();

  /* Video covers come alive: hover (or tab to) a cover and a few silent seconds play over it.
     The clip starts on the exact frame of the cover, and loads only when asked for. */
  if (!reduce && !(navigator.connection && navigator.connection.saveData)) (function () {
    var on = null, wait = 0, byMouse = false;
    function stop() {
      clearTimeout(wait);
      if (!on) return;
      var c = on.querySelector(".clip"); on = null;
      if (!c) return;
      c.classList.remove("on");
      setTimeout(function () { c.pause(); c.remove(); }, 320);
    }
    function start(b, mouse) {
      if (b === on) return;
      stop();
      byMouse = mouse;
      var v = V[parseInt(b.getAttribute("data-play"), 10)];
      if (!v || !v.clip) return;
      on = b;
      wait = setTimeout(function () {
        var c = d.createElement("video");
        c.className = "clip"; c.muted = true; c.loop = true; c.playsInline = true;
        c.setAttribute("aria-hidden", "true"); c.tabIndex = -1;
        c.addEventListener("playing", function () { if (on === b) c.classList.add("on"); });
        c.src = v.clip;
        b.insertBefore(c, b.querySelector("img").nextSibling);
        var q = c.play(); if (q && q.catch) q.catch(function () {});
      }, 140);
    }
    function cover(e) { return e.target.closest && e.target.closest(".vthumb"); }
    d.addEventListener("pointerover", function (e) { if (e.pointerType !== "mouse") return; var b = cover(e); if (b) start(b, true); else if (on && byMouse) stop(); });
    d.addEventListener("pointerdown", stop);
    d.documentElement.addEventListener("pointerleave", stop);
    d.addEventListener("focusin", function (e) { var b = cover(e); if (b && b.matches(":focus-visible")) start(b, false); });
    d.addEventListener("focusout", function (e) { if (cover(e)) stop(); });
  })();

  /* Essay pictures on Home: the cover floats beside the mouse, clear of the title being read.
     Mouse and trackpad only; phones show a small picture in the row instead. */
  if (rows && window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches) (function () {
    var box = d.createElement("div"), now = null, x = 0, y = 0, tx = 0, ty = 0, raf = 0, W = 300, H = 169;
    box.className = "ess-float"; box.setAttribute("aria-hidden", "true");
    d.body.appendChild(box);
    function aim(a, cx, cy) {
      var r = d.createRange(); r.selectNodeContents(a.querySelector("b"));
      var clear = r.getBoundingClientRect().right + 28, max = window.innerWidth - W - 20;
      tx = Math.min(max, Math.max(clear, cx + 26));
      ty = Math.min(window.innerHeight - H - 12, Math.max(12, cy - H / 2));
    }
    function place() { box.style.transform = "translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px) rotate(" + (reduce ? 0 : Math.max(-5, Math.min(5, (tx - x) * .05))).toFixed(2) + "deg)"; }
    function step() {
      x += (tx - x) * .14; y += (ty - y) * .14; place();
      raf = Math.abs(tx - x) + Math.abs(ty - y) > .4 ? requestAnimationFrame(step) : 0;
    }
    function hide() { now = null; box.classList.remove("on"); }
    function show(a) {
      now = a;
      var pic = a.querySelector(".pic");
      if (!pic) { box.classList.remove("on"); return; }
      Array.prototype.forEach.call(box.children, function (o) { o.classList.remove("on"); });
      var im = Array.prototype.filter.call(box.children, function (o) { return o.src === pic.src; })[0];
      if (!im) { im = new Image(); im.alt = ""; im.src = pic.src; box.appendChild(im); }
      var go = function () { if (now !== a) return; im.classList.add("on"); box.classList.add("on"); };
      if (im.complete && im.naturalWidth) { void im.offsetWidth; go(); } else { box.classList.remove("on"); im.onload = go; }
    }
    rows.addEventListener("pointermove", function (e) {
      if (e.pointerType !== "mouse") return;
      var a = e.target.closest("a"); if (!a) return;
      var fresh = !now;
      aim(a, e.clientX, e.clientY);
      if (fresh || reduce) { x = tx; y = ty; place(); }
      if (a !== now) show(a);
      if (!raf && !reduce) raf = requestAnimationFrame(step);
    });
    rows.addEventListener("pointerleave", hide);
    window.addEventListener("scroll", function () { if (now) hide(); }, { passive: true });
  })();

  /* Cursor light: a soft circle that trails the mouse. Mouse and trackpad only. */
  function follow(area, target, on) {
    var x = 0, y = 0, tx = 0, ty = 0, raf = 0, inside = false;
    function aim(e) { var r = target.getBoundingClientRect(); tx = e.clientX - r.left; ty = e.clientY - r.top; }
    function step() {
      x += (tx - x) * .16; y += (ty - y) * .16;
      target.style.setProperty("--x", x.toFixed(1) + "px");
      target.style.setProperty("--y", y.toFixed(1) + "px");
      raf = Math.abs(tx - x) + Math.abs(ty - y) > .5 ? requestAnimationFrame(step) : 0;
    }
    area.addEventListener("pointermove", function (e) {
      if (e.pointerType === "touch") return;
      aim(e);
      if (!inside) { if (target.classList.contains("fill") || target.querySelector(".ltrs")) return; inside = true; x = tx; y = ty; target.classList.add(on); }
      if (!raf) raf = requestAnimationFrame(step);
    });
    area.addEventListener("pointerleave", function () { inside = false; target.classList.remove(on); });
  }
  if (!reduce && window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
    var photo = d.querySelector(".hero-photo");
    if (photo) {
      var lit = photo.cloneNode();
      lit.className = "hero-photo hero-lit";
      lit.alt = "";
      lit.setAttribute("aria-hidden", "true");
      photo.parentNode.appendChild(lit);
      follow(d.querySelector(".hero"), lit, "on");
    }
    var aligned = d.querySelector(".book h2");
    if (aligned) follow(aligned, aligned, "lit");
  }
})();
