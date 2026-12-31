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
  }  ,
  {
    id: "rate-limiter",
    title: "Rate Limiter",
    aliases: ["rate limiting", "429", "too many requests", "token bucket", "leaky bucket", "sliding window", "fixed window", "throttling"],
    level: 2,
    concern: "case-studies",
    kind: "technique",
    prereqs: ["load-balancer", "cache"],
    short: "Count how many requests each user makes, and reject the ones over the limit with HTTP 429. Protects the system from overload and abuse.",
    what: [
      "A **rate limiter** puts a cap on how many requests one user, API key or IP address may make in a time window — for example, 100 requests per minute. Requests inside the limit go through. Requests over it are rejected with **HTTP 429 Too Many Requests**, ideally with a `Retry-After` header saying when to try again.",
      "The hard part is doing this **fast, on every request, across many servers**, without two servers both letting the same last slot through. That is why the counting state lives in Redis and each check is one atomic operation."
    ],
    example:
      "A popular tea stall gives each regular a card with 10 stamps a day. Every cup gets a stamp; when the card is full, no more tea until tomorrow, however much you ask. If the stall opens three counters, they must share one stamp book, or a regular could get 10 cups at each counter. That shared stamp book is Redis, and stamping the card and checking the count must happen as one step, or two counters could both serve the eleventh cup.",
    why: "Without a limiter, one buggy client, one scraper or one attacker can take the whole system down for everyone else. A limiter turns overload into a clean, honest 429 for the caller who caused it, and it is also how free and paid API tiers are enforced.",
    details: [
      "**Requirements:** limit requests by configurable rules, per API endpoint. Identify callers by **userId** for logged-in users, **apiKey** for integrations, and **IP address** for anonymous users — but only trust an IP from headers your own load balancer sets, or callers can spoof it. Admins configure limit, time window, algorithm and target endpoints, and rules must update **without deploying code**. Over the limit: HTTP 429.",
      "**Non-functional:** low latency (the check sits in front of every request), high availability, horizontal scaling, consistent enforcement across instances, high request volume, and no bypassing the limit with concurrent requests. Note the tension: perfect consistency and perfect availability fight each other, so each endpoint picks its side when the limiter itself fails — see fail open vs fail closed below.",
      "**Capacity:** 1 million daily users at 100 requests each is **100M requests/day**, about **1,158 requests/sec** average and roughly **3,474/sec** at 3x peak. Design for a high-load case of **50,000 requests/sec**: Redis must hold the runtime state and run the atomic checks at that rate.",
      "**Algorithms:** **Fixed window counter** — one counter per interval; simple and memory-light, but a boundary burst can allow nearly **twice** the limit in a short period (100 at 11:59:59 plus 100 at 12:00:01). **Sliding window log** — store every request timestamp; accurate but memory-intensive. **Sliding window counter** — weight the previous and current window counts; efficient and close, but approximate. **Token bucket** — a bucket of up to, say, 100 tokens refilling at 10/sec; each request spends one token, so bursts are allowed while the average rate is capped. **Leaky bucket** — requests queue and drain at a fixed rate, smoothing traffic completely. Choose by behaviour: token bucket when bursts are fine, sliding window counter when a rolling limit matters, leaky bucket when processing must be steady. For a payment API, sliding window counter was preferred because sudden bursts were undesirable.",
      "**API:** admin endpoints `POST /api/v1/rate-limits`, `GET /api/v1/rate-limits/{id}`, `PUT /api/v1/rate-limits/{id}`, `DELETE /api/v1/rate-limits/{id}`, plus an optional status lookup per identifier. A rule names method, path, identifier type, algorithm, limit and window. Rejections return **429** with `X-RateLimit-Limit`, `X-RateLimit-Remaining` and `Retry-After` headers.",
      "**Storage:** MongoDB stores the **configuration** — stable rules with endpoint, identifier type, algorithm, capacity/refill or limit/window, enabled flag and a **version**. Redis stores the **runtime state** — counters or bucket state like `{ tokens: 45, lastRefillTimestamp: ... }` under a key like `rate_limit:rule_123:user:123`, so every rule and every user has separate state. Expire inactive state with a TTL, and make every check atomic.",
      "**Architecture:** Client → Load Balancer → Rate Limiter Service → Redis Cluster → Application Servers → Database. The limiter is its own independently scalable service and every instance shares the same Redis state. Cache configurations locally so MongoDB is not read per request; when an admin updates a rule, publish a `RATE_LIMIT_CONFIG_UPDATED` event so instances invalidate their local copies, keep per-rule versions, and reconcile versions periodically to catch missed events. Brief version differences mean briefly inconsistent enforcement — acceptable, but know it happens.",
      "**Atomicity:** two servers can read the same remaining count and both accept a request when only one slot is left. Fix it with a **Redis Lua script** that runs as one atomic step: read state, refill or compute the window, check the limit, consume a token or record the request, update state and expiry. One script also means one network round trip instead of several.",
      "**Scaling Redis:** Redis Cluster shards keys across nodes with replicas for failover; keep each bucket's whole state in one logical key so the Lua script stays atomic. Monitor command volume, latency and hot keys. Batch only when measurements justify the complexity.",
      "**Failures:** **Fail open** allows requests when the limiter is down — better availability, excess traffic gets through. **Fail closed** rejects them — better protection, legitimate users get blocked. Choose per endpoint: public browsing can fail open; payments and authentication should fail closed. If Redis itself fails, fall back to temporary in-memory limiting per instance: protection degrades, users may exceed the limit across instances, and on recovery Redis becomes authoritative again — do not blindly merge conflicting local counters. Redis replication is asynchronous, so a failover can lose recent counter writes and briefly allow excess requests.",
      "**Hot keys and monitoring:** one key taking unusual traffic — `rate_limit:rule_123:user:456` — means investigate first: bots, a shared API key, or a genuine spike. Tighten limits or block credentials only when abuse is confirmed; not every hot key is malicious. Monitor allowed vs rejected (429) counts, limiter p95/p99 latency, Redis CPU, memory, command throughput and connection errors, configuration version mismatches, fail-open/fail-closed counts, and false accepts/rejects.",
      "**Trade-offs to say out loud:** centralised limiter = consistent enforcement vs an extra network hop. Redis = fast shared state vs an infrastructure dependency. Local config cache = low latency vs stale rules. Sliding window counter = efficient vs approximate. Token bucket = bursts vs sudden load. Fail open = availability vs protection; fail closed = the reverse."
    ],
    pros: [
      "One abusive or buggy caller gets 429s instead of taking the system down for everyone",
      "Rules change without a deploy, and different endpoints and callers get different limits",
      "Redis Lua scripts make the check atomic and fast, so concurrency cannot bypass the limit"
    ],
    cons: [
      "Every request pays an extra hop and a Redis operation, so the limiter itself must scale",
      "When Redis or the limiter fails, you must choose between letting excess traffic through and blocking good users",
      "Approximate algorithms and async replication mean the limit is enforced closely, not perfectly"
    ],
    remember: "Shared state in Redis, one atomic Lua check per request, 429 over the limit. Fail open for browsing, fail closed for payments.",
    sources: [
      link("MDN: 429 Too Many Requests", "https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status/429"),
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
  { from: "url-shortener", to: "eventual-consistency", label: "accepts stale reads with" },
  { from: "rate-limiter", to: "load-balancer", label: "sits behind a" },
  { from: "rate-limiter", to: "cache", label: "keeps its counters in a" },
  { from: "rate-limiter", to: "database", label: "stores its rules in a" },
  { from: "rate-limiter", to: "url-shortener", label: "protects systems like the" }
];

export default { nodes, edges, confusions };
