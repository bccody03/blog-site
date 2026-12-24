/* Essays from Substack, shared by every page that lists them (Home, Essays, 404).
   Loads the feed, checks it, and turns it into plain { title, link, pubDate, image, description }. */
const SUBSTACK_URL = "https://bccody.substack.com";
// Free rss2json.com key. It is public by design (the browser needs it) and can't be billed.
const RSS_API_KEY = "twjzn4hogufejzoxy2wgo6iajtvyqtycosvavtqv";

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

// rss2json sends "2026-12-14 13:00:05" (UTC, no zone), the raw feed sends RFC dates.
function toDate(s) {
  const t = String(s || "");
  return new Date(/^\d{4}-\d\d-\d\d \d/.test(t) ? t.replace(" ", "T") + "Z" : t);
}
// The day it went up where Blake is, whatever time zone the reader is in.
function fmtDate(s) {
  if (/^[A-Z][a-z]+ \d{1,2}, \d{4}$/.test(s)) return s; // already written out in the page
  const d = toDate(s);
  return isNaN(d) ? "" : d.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "America/Detroit" });
}

// Plain text from feed HTML. Block tags become a space so paragraphs never run
// together; inline tags vanish so words stay whole. Trims at a word, never inside one.
const BLOCK_TAGS = /<\/?(p|div|br|hr|h[1-6]|ul|ol|li|blockquote|figure|figcaption|section|article|table|tr|td|pre)\b[^>]*>/gi;
function plainText(html) {
  const bare = String(html || "").replace(BLOCK_TAGS, " ").replace(/<[^>]*>?/g, "");
  // DOMParser builds an inert document, used here only to decode entities like &amp;.
  const text = new DOMParser().parseFromString(bare, "text/html").body.textContent || "";
  return text
    .replace(/([a-z]{2}[.!?]["\u201d\u2019)]?)(?=["\u201c\u2018(]?[A-Z])/g, "$1 ") // the relay sometimes strips tags first
    .replace(/\s+/g, " ").trim();
}
function excerpt(html, max = 110) {
  const text = plainText(html);
  if (text.length <= max) return text;
  const cut = text.slice(0, max + 1);
  const at = cut.lastIndexOf(" ");
  return cut.slice(0, at > 0 ? at : max).replace(/[\s,;:.\u2013\u2014-]+$/, "") + "\u2026";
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
  if (RSS_API_KEY) {
    try {
      const api =
        "https://api.rss2json.com/v1/api.json?rss_url=" + enc +
        "&api_key=" + encodeURIComponent(RSS_API_KEY) + "&count=50";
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


// The one call pages use: newest first, only real Substack links.
async function loadEssays() {
  const { posts } = await loadFromSubstack(SUBSTACK_URL);
  return posts.map(cleanPost).filter((p) => p.link).sort((a, b) => toDate(b.pubDate) - toDate(a.pubDate));
}
// Same essay, same key, whatever tracking tags the link carries.
function essayKey(link) {
  try { return new URL(link).pathname.replace(/\/+$/, "").toLowerCase(); } catch (e) { return ""; }
}
