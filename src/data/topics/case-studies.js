/*
 * Topic: Case studies
 * One real system at a time, putting the concepts together.
 * Each case study is a single concept node, so it can be revised
 * from one page: requirements, numbers, API, data, scaling, failures.
 *
 * `sources` = the "Learn more" links: the best beginner-friendly page per concept.
 */

const link = (label, url) => ({ label, url });

const nodes = [
  {
    id: "url-shortener",
    title: "URL Shortener",
    aliases: ["short url", "tinyurl", "bitly", "redirect", "base62", "short code", "link shortener"],
    level: 2,
    concern: "case-studies",
    kind: "technique",
    prereqs: ["load-balancer", "cache", "eventual-consistency"],
    short: "Turn a long web address into a short code, then redirect anyone who opens it. A read-heavy system: redirects must be fast.",
    what: [
      "A **URL shortener** takes a long web address and gives back a short one, like `sho.rt/aB3x9`. Anyone who opens the short address is **redirected** (sent on automatically) to the original address.",
      "The hard part is not creating links. It is answering redirects quickly, at large scale, without the database melting. In the numbers below there are about **100 redirects for every 1 link created**, so the whole design is shaped around fast reads."
    ],
    example:
      "You want to share the address of a shop that is down three lanes, two turns and a landmark away. Instead you give everyone a short nickname for it, and the tea stall at the corner keeps a register: nickname in, full directions out. Creating a nickname is rare. Asking the stall for directions happens all day, so the stall keeps the popular nicknames on a board by the counter instead of opening the register every time. That board is the cache.",
    why: "It is the classic first design problem because it looks tiny and then forces real decisions: how to make unique codes on many servers, how to cache hot links, how to count visits without slowing redirects down, and what to do when parts fail.",
    details: [
      "**Requirements:** create a short URL from an original URL; redirect the short URL to the original; support expiration; track visits and analytics; allow deactivation/deletion; every short code must be unique.",
      "**Capacity:** 1 million daily users, 2 URLs per user per day = **2M writes/day**. At 100 redirects per URL per day that is **200M reads/day**, a read/write ratio of **100:1**. At 3x peak traffic that is about **69 writes/sec** and **6,945 reads/sec**.",
      "**Storage:** 2M links a day for 5 years is about **3.65B records**. At roughly **600 bytes per record** (short code, original URL, owner, timestamps, expiry) that is about **2.22 TB** of raw storage, before indexes and copies. Visit analytics are the bigger problem: 200M visits a day cannot be kept raw forever, so aggregate them (counts per link per day) and expire the raw events.",
      "**API:** `POST /api/v1/urls` creates a short URL. `GET /{shortCode}` redirects with **302**, not 301: a 301 is cached by the browser, so later visits would skip your server and analytics and deactivation would stop working. `DELETE /api/v1/urls/{shortCode}` deactivates a URL. `GET /api/v1/urls/{shortCode}/analytics` returns its analytics.",
      "**Database and short codes:** MongoDB, with separate **URLs** and **visits** collections and a unique index on `short_code`. Never keep an unlimited list of visits inside the URL document; it would grow forever. Generate numeric IDs by **range allocation** (each server takes a block of numbers, so servers never need to ask each other), then convert the number to **Base62** (digits, small and capital letters) for a short code. Duplicate-key retries are only needed for user-chosen custom aliases, not for range-allocated codes, and even then keep retries bounded. Check expiration during redirects.",
      "**Architecture:** Client → Load Balancer → Application Servers → Redis → MongoDB. On a **cache hit**, Redis answers the redirect. On a **cache miss**, fetch from MongoDB and populate Redis. Analytics events go to a **queue**, then workers write them to the analytics store, so counting visits never slows a redirect down.",
      "**Scaling and cache:** Redis cuts database read load. A small local in-memory cache on each server cuts Redis hot-key traffic for viral links. Invalidate caches with events when a link changes, with a **TTL** (time to live, an expiry on cached copies) as a fallback if an event is missed. Use weighted round robin when servers have different capacities, read replicas to spread database reads, and rate limiting plus circuit breakers to protect MongoDB from spikes.",
      "**Failures and consistency:** if Redis fails, fall back to MongoDB. If the MongoDB primary fails, wait for a replica to be elected; already-cached URLs can keep redirecting meanwhile. Replicas may return stale data because of replication lag, so read from the primary when authoritative data is needed, and return a temporary error if the primary is unavailable. The clean line is: **redirects favour availability and may serve a slightly stale read; creation and deactivation favour correctness.** The CAP trade-off applies during network partitions, and multi-master setups add conflict-resolution complexity, so avoid them unless you truly need them.",
      "**Core principle:** optimise redirects for speed and availability, keep analytics asynchronous, maintain unique short codes, protect the database from traffic spikes, and handle cache invalidation and replication lag carefully."
    ],
    pros: [
      "Redirects stay fast: most are answered from cache, not the database",
      "Analytics never block a redirect, because they go through a queue",
      "Range allocation makes unique codes without servers coordinating per request"
    ],
    cons: [
      "Cached redirects can be briefly stale after a link is changed or deactivated",
      "A viral link becomes a hot key and needs local caching on top of Redis",
      "Raw visit data grows far faster than the links themselves, so it must be aggregated and expired"
    ],
    remember: "Redirects favour availability; creation and deactivation favour correctness. Cache the hot path, queue the analytics.",
    sources: [
      link("MDN: 302 Found", "https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status/302"),
      link("System Design Primer", "https://github.com/donnemartin/system-design-primer")
    ]
  }
];

// Pairs that look alike but mean different things (shown as "Don't confuse with").
const confusions = [];

// Related concepts. Read each edge as: "<from> <label> <to>"
const edges = [
  { from: "url-shortener", to: "cache", label: "answers most redirects from a" },
  { from: "url-shortener", to: "load-balancer", label: "sits behind a" },
  { from: "url-shortener", to: "message-queue", label: "sends analytics through a" },
  { from: "url-shortener", to: "database", label: "stores links in a" },
  { from: "url-shortener", to: "eventual-consistency", label: "accepts stale reads with" }
];

export default { nodes, edges, confusions };
