/* All videos live here. Newest first. To add a video, add ONE line.
   title : shown under the thumbnail and in the player
   topic : one of Overthinking, Discipline, Hard seasons, Letting go, Life
   src   : path or URL of the MP4 (for example "videos/life-backwards.mp4"),
           or an embed URL (YouTube, Vimeo, Cloudflare Stream)
   cover : path of the cover image (9:16). Leave "" to use a title card.
   clip  : a few silent seconds, cut to start on the cover frame, that play when
           someone hovers the cover. Optional.
   hi    : the word in the title to highlight in blue on the title card
   date  : the day it went up, as "YYYY-MM-DD". Drives the "New this week" label
           and tells search engines when it was published. Optional.
   dur   : length in seconds, shown on the thumbnail. Optional. */
window.VIDEOS = [
  { title: "Imperfect December beats perfect January", topic: "Discipline", src: "videos/mp4/imperfect-december-beats-perfect-january.mp4", cover: "videos/imperfect-december-beats-perfect-january.jpg", clip: "videos/preview/imperfect-december-beats-perfect-january.mp4", hi: "December", date: "2026-11-29", dur: 74 },
  { title: "Explains you, doesn't excuse you", topic: "Discipline", src: "videos/mp4/explains-you-doesnt-excuse-you.mp4", cover: "videos/explains-you-doesnt-excuse-you.jpg", clip: "videos/preview/explains-you-doesnt-excuse-you.mp4", hi: "excuse", date: "2026-11-22", dur: 61 },
  { title: "The growth paradox", topic: "Overthinking", src: "videos/mp4/the-growth-paradox.mp4", cover: "videos/the-growth-paradox.jpg", clip: "videos/preview/the-growth-paradox.mp4", hi: "paradox", date: "2026-11-14", dur: 51 },
  { title: "Three fuel sources", topic: "Discipline", src: "videos/mp4/three-fuel-sources.mp4", cover: "videos/three-fuel-sources.jpg", clip: "videos/preview/three-fuel-sources.mp4", hi: "fuel", date: "2026-11-03", dur: 58 },
  { title: "The lonely chapter", topic: "Hard seasons", src: "videos/mp4/the-lonely-chapter.mp4", cover: "videos/the-lonely-chapter.jpg", clip: "videos/preview/the-lonely-chapter.mp4", hi: "lonely", date: "2026-11-03", dur: 58 },
  { title: "Life makes sense backwards", topic: "Letting go", src: "videos/mp4/life-makes-sense-backwards.mp4", cover: "videos/life-makes-sense-backwards.jpg", clip: "videos/preview/life-makes-sense-backwards.mp4", hi: "backwards", date: "2026-11-02", dur: 46 },
  { title: "Give it good problems to solve", topic: "Overthinking", src: "videos/mp4/give-it-good-problems-to-solve.mp4", cover: "videos/give-it-good-problems-to-solve.jpg", clip: "videos/preview/give-it-good-problems-to-solve.mp4", hi: "problems", date: "2026-10-30", dur: 43 },
  { title: "The worst thing that ever happened to you", topic: "Hard seasons", src: "videos/mp4/the-worst-thing-that-ever-happened-to-you.mp4", cover: "videos/the-worst-thing-that-ever-happened-to-you.jpg", clip: "videos/preview/the-worst-thing-that-ever-happened-to-you.mp4", hi: "worst", date: "2026-10-30", dur: 41 },
  { title: "Three things that would change your life", topic: "Life", src: "videos/mp4/three-things-that-would-change-your-life.mp4", cover: "videos/three-things-that-would-change-your-life.jpg", clip: "videos/preview/three-things-that-would-change-your-life.mp4", hi: "life", date: "2026-10-28", dur: 62 },
  { title: "It has to get bad enough", topic: "Hard seasons", src: "videos/mp4/it-has-to-get-bad-enough.mp4", cover: "videos/it-has-to-get-bad-enough.jpg", clip: "videos/preview/it-has-to-get-bad-enough.mp4", hi: "bad", date: "2026-10-28", dur: 45 }
];
