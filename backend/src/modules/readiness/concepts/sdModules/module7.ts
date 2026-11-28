import type { SystemDesignConceptDefinition } from '../concepts.types.js';
import { getSystemDesignDiagramSvg } from '../systemDesignDiagrams.js';

const MODULE_ID = 'sd-mod-7';
const MODULE_TITLE = 'Module 7: Real-World Case Studies (Vol 1 & Vol 2)';
const MODULE_ORDER = 7;

export const SD_MODULE_7: SystemDesignConceptDefinition[] = [
  {
    id: 'sd-case-url-shortener',
    domain: 'system-design',
    title: 'Design a URL Shortener (TinyURL) & Unique ID Pipeline',
    subtitle: 'Base62 collision-free encoding, 100:1 read redirect caching, and click analytics',
    level: 'case-study',
    track: 'system-design',
    isOptional: false,
    estimatedMinutes: 20,
    moduleId: MODULE_ID,
    moduleTitle: MODULE_TITLE,
    moduleOrder: MODULE_ORDER,
    subtopicOrder: 1,
    summary:
      'URL shorteners handle extreme 100:1 read-heavy redirect bursts using collision-free 7-char Base62 keys backed by Key Generation / Snowflake IDs, Redis hot caching, and async click analytics.',
    studyNotes: {
      coreDeepDive: [
        'Encode 64-bit unique integers or pre-generated KGS tokens into Base62 (`[0-9a-zA-Z]`): 62^7 = 3.5 trillion distinct 7-character short URLs, lasting centuries at 100M links/month.',
        'Prefer Snowflake / Pre-allocated DB Token Ranges (or offline Key Generation Service) over hashing the raw URL + retry loops so write latency stays constant without DB collision races.',
        'Redirect HTTP `302 Found` (Temporary) vs `301 Moved Permanently`: 302 forces clients to revisit your redirect service/edge so per-click analytics count accurately; 301 gets browser-cached aggressively.',
      ],
      capacityAndScale: [
        '100M new URLs/month ~ 40 write QPS; at 100:1 read:write, reads reach ~4,000 avg QPS (~12k peak QPS).',
        '1 URL row ~500 bytes -> 5 years (6B rows) = ~3 TB storage; caching the hot 20% daily reads takes only ~4–8 GB Redis RAM.',
      ],
      failureModes: [
        'Unvalidated `longUrl` permits Open Redirect phishing campaigns or `javascript:` XSS payloads—validate `http/https` schemes strictly + run SafeBrowsing checks.',
        'Hot viral link slamming DB on Redis miss -> guard with Negative Null Cache + Singleflight + CDN edge redirect cache.',
      ],
    },
    diagramSvg: getSystemDesignDiagramSvg('sd-case-url-shortener'),
    architectureFlow: [
      'POST /api/v1/shorten validates scheme, claims collision-free numeric range / Snowflake ID, encodes Base62 slug, writes partitioned DB + caches in Redis.',
      'GET /:shortCode checks CDN edge / Redis L2 (`code -> longUrl`); serve 302 Location in <10ms on cache hit.',
      'On cache miss, fetch shard cleanly by `short_code` hash; cache NULL sentinel briefly for bogus non-existent codes.',
      'Emit non-blocking Kafka click event (ipHash, userAgent, referrer) for async OLAP aggregation without blocking redirects.',
    ],
    tradeOffs: [
      {
        topic: 'HTTP 302 Temporary Redirect',
        whenToUse: 'Need live click analytics, link expiration, A/B destination rules, or malware kill-switch.',
        whenToAvoid: 'Pure SEO link-equity handoff with zero tracking requirements.',
        alternative: 'HTTP 301 + Edge Worker analytics',
      },
      {
        topic: 'Distributed Counter Range / KGS',
        whenToUse: 'Strictly shortest deterministic URLs (exact 7 chars) without exposing sequential counts publicly.',
        whenToAvoid: 'Tiny volumes where random retry-on-conflict Base62 generation is simpler.',
        alternative: 'Snowflake ID + Base62 shuffle',
      },
    ],
    scaleBenchmarks: [
      { label: '7-Char Base62 Keyspace', value: '3.52 Trillion URLs', note: '62^7 unique identifiers (~100+ years headroom)' },
      { label: 'Redirect P99 Latency', value: '< 10 ms', note: 'Served directly from Redis cluster / CDN edge workers' },
    ],
    youtubeLinks: [
      {
        title: 'Design a URL Shortener (TinyURL) Step-by-Step',
        channel: 'Hello Interview',
        url: 'https://www.youtube.com/@hello_interview/search?query=URL%20shortener%20TinyURL',
        focus: 'Estimation, Base62 keys & read-heavy optimization',
      },
      {
        title: 'System Design: TinyURL Architecture',
        channel: 'ByteByteGo',
        url: 'https://www.youtube.com/@ByteByteGo/search?query=URL%20shortener',
        focus: '301 vs 302, KGS & Redis hotspots',
      },
    ],
    rapidQA: [
      {
        id: 'sd-url-q1',
        question: 'Why does TinyURL choose HTTP 302 over HTTP 301 even though 301 lowers server load?',
        answer:
          'Browsers cache 301 permanently, completely bypassing your origin on repeat visits—making click analytics, link deactivation, and destination edits impossible without cache invalidation.',
      },
      {
        id: 'sd-url-q2',
        question: 'How do pre-allocated ID Ranges or a Key Generation Service prevent duplicate short codes cleanly?',
        answer:
          'Each web server atomically checks out a disjoint block of IDs (e.g., 1,000,000–1,001,000) in memory from a coordinator DB/KGS, encoding locally in zero DB round-trips per shorten call.',
      },
      {
        id: 'sd-url-q3',
        question: 'How do you keep sequential IDs non-predictable so competitors cannot scrape or guess private links?',
        answer:
          'Apply a reversible 1-to-1 permutation (Feistel cipher / bit-XOR mask before Base62 encoding) or mix in pseudorandom bits so consecutive IDs produce uncorrelated short strings.',
      },
      {
        id: 'sd-url-q4',
        question: 'How do you handle a custom alias (`dev.tk/launch26`) competing with auto-generated keys?',
        answer:
          'Store all slugs in the same unique primary index; enforce custom alias length rules (e.g., >=8 chars or reserved prefix) and reject collisions atomically via `UNIQUE(short_code)`.',
      },
      {
        id: 'sd-url-q5',
        question: 'How do you stop click-flood bots requesting `/randomNonExistent` from melting the database?',
        answer:
          'Maintain a tiny in-memory Bloom Filter of existing codes at the gateway (fast negative reject) plus short-TTL negative caching in Redis.',
      },
    ],
    practicePrompt: 'Design TinyURL handling 10k redirects/sec globally, custom expiring vanity aliases, and privacy-safe click analytics.',
  },
  {
    id: 'sd-case-notification-pipeline',
    domain: 'system-design',
    title: 'Design a Distributed Notification & Messaging System',
    subtitle: 'Priority SLA isolation, per-channel retry workers, user DND preferences & deduplication',
    level: 'case-study',
    track: 'system-design',
    isOptional: false,
    estimatedMinutes: 20,
    moduleId: MODULE_ID,
    moduleTitle: MODULE_TITLE,
    moduleOrder: MODULE_ORDER,
    subtopicOrder: 2,
    summary:
      'High-volume notification platforms decouple urgent OTP alerts from noisy marketing blasts via priority-isolated queues, user preference engines, third-party failover, and strict deduplication.',
    studyNotes: {
      coreDeepDive: [
        'Priority Queue Segregation keeps a 10M marketing digest from starving P0 2FA OTP logins (`P0 OTP`, `P1 Transactional`, `P2 Marketing` separate topics/worker pools).',
        'Before sending, Notification Core validates user opt-in settings, DND quiet hours (defer non-urgent to local timezone morning), and frequency caps.',
        'At-least-once queues risk double-sending invoices or alerts unless workers enforce an atomic `notification_dedup(idempotency_key)` cache/table check.',
      ],
      capacityAndScale: [
        'Abstract third-party providers (SES/SendGrid, Twilio/SNS, APNs/FCM) behind uniform adapters with weighted failover when provider APIs degrade.',
        'Scale templated multi-locale rendering horizontally via stateless workers reading versioned templates cached in Redis.',
      ],
      failureModes: [
        'Sharing one queue across OTPs and promo batches causes 20-minute OTP expirations whenever marketing runs.',
        'Missing per-recipient frequency caps bugs during retry storms spam users with 50 identical push alerts.',
      ],
    },
    diagramSvg: getSystemDesignDiagramSvg('sd-case-notification-pipeline'),
    architectureFlow: [
      'Upstream services call POST /notifications/send with `event_id` idempotency key and priority tier (`P0/P1/P2`).',
      'Notification API validates schema, deduplicates `event_id`, checks preferences + rate cap, and pushes into dedicated priority Kafka topic.',
      'Channel Workers render localized templates and dispatch to APNs/FCM, Twilio SMS, or SES Email with circuit breakers + backup vendors.',
      'Deliveries log async tracking webhooks (`sent`, `bounced`, `clicked`) and route terminal failures into inspectable DLQs.',
    ],
    tradeOffs: [
      {
        topic: 'Separate Priority Topics & Worker Pools',
        whenToUse: 'Always when OTP/security alerts coexist with bulk digests or marketing drops.',
        whenToAvoid: 'Tiny apps sending <1k/day uniform transactional emails.',
        alternative: 'Managed AWS SNS/SQS FIFO',
      },
      {
        topic: 'Provider Failover Adapters',
        whenToUse: 'Mission-critical OTP SMS/Email with strict SLA (<10s delivery P99).',
        whenToAvoid: 'Single-vendor tight webhook lock-in where multi-vendor maintenance outweighs risk.',
        alternative: 'Single primary + fallback alert',
      },
    ],
    scaleBenchmarks: [
      { label: 'P0 OTP Delivery P99', value: '< 3 - 5 seconds', note: 'Guaranteed via isolated fast-lane workers' },
      { label: 'Dedupe Window', value: '24h Redis SET NX', note: 'Prevents duplicate alerts on producer/queue retries' },
    ],
    youtubeLinks: [
      {
        title: 'Design a Scalable Notification System',
        channel: 'ByteByteGo',
        url: 'https://www.youtube.com/@ByteByteGo/search?query=notification%20system%20design',
        focus: 'Queues, templates, opt-out & rate limiting',
      },
      {
        title: 'Notification Service Architecture Deep Dive',
        channel: 'System Design Fight Club',
        url: 'https://www.youtube.com/@SystemDesignFightClub/search?query=notification%20system',
        focus: 'Priority isolation, vendor failover & DLQs',
      },
    ],
    rapidQA: [
      {
        id: 'sd-notif-q1',
        question: 'How do you ensure a 5-million email marketing batch never delays a user’s 2FA login SMS?',
        answer:
          'Segregate topics and downstream worker pods strictly by priority tier (`p0_security` vs `p1_transactional` vs `p2_bulk`) with separate provider rate-limit quotas.',
      },
      {
        id: 'sd-notif-q2',
        question: 'How do you guarantee a flaky webhook retry never notifies the same customer twice?',
        answer:
          'Require a deterministic `idempotencyKey` (`order_paid:12345`); workers atomically claim `SETNX notif:{key}` (backed by a unique DB constraint) before invoking SendGrid/Twilio.',
      },
      {
        id: 'sd-notif-q3',
        question: 'How do you handle hard email bounces or uninstalled mobile push tokens automatically?',
        answer:
          'Ingest async provider webhook callbacks (`APNs InvalidToken` / `SES HardBounce`) and mark that device/address invalid in Contact DB so future retries stop hurting sender reputation.',
      },
      {
        id: 'sd-notif-q4',
        question: 'How should User Quiet Hours ("Do Not Disturb") work cleanly across global timezones?',
        answer:
          'Store each user’s IANA timezone and DND window; non-P0 notifications caught inside quiet hours schedule into a delayed timer queue targeted for their local 08:00 AM wake-up.',
      },
      {
        id: 'sd-notif-q5',
        question: 'Why enforce both Global User Rate Caps and Channel Provider Rate Limits?',
        answer:
          'Global user caps protect UX (e.g., max 5 promos/day per user) while channel limits obey strict Twilio/APNs TPS limits so providers do not blacklist/throttle your account.',
      },
    ],
    practicePrompt: 'Design a multi-channel notification platform dispatching 20M daily alerts across Push, Email, and SMS with <5s OTP P99.',
  },
  {
    id: 'sd-case-realtime-chat',
    domain: 'system-design',
    title: 'Design a Real-Time Chat System (WebSockets, Presence & Message Sync)',
    subtitle: 'Stateful connection gateways, Redis/Kafka pub/sub routing, and multi-device message history',
    level: 'case-study',
    track: 'system-design',
    isOptional: false,
    estimatedMinutes: 22,
    moduleId: MODULE_ID,
    moduleTitle: MODULE_TITLE,
    moduleOrder: MODULE_ORDER,
    subtopicOrder: 3,
    summary:
      'Chat applications hold millions of long-lived stateful WebSocket connections across horizontally scaled Chat Gateways—coordinating cross-server routing via Pub/Sub, monotonic IDs, and offline push sync.',
    studyNotes: {
      coreDeepDive: [
        'Each online user holds a persistent full-duplex WebSocket on one specific Chat Gateway node; Redis (`user_id -> gateway_id`) or consistent Pub/Sub routes cross-server deliveries.',
        'Ordering requires monotonic per-conversation sequence IDs (Snowflake or per-channel DB counter); wall-clock timestamps differ across client devices.',
        'Presence ("Online / Last Seen") uses periodic client heartbeats (e.g., every 10–15s to Redis TTL key `presence:user` 35s) and fans out status selectively to active chat peers rather than global friend broadcasts.',
      ],
      capacityAndScale: [
        'One tuned Linux WebSocket gateway handles ~100k–500k idle TCP sockets cleanly (~10–20 KB RAM/conn).',
        'Store messages cleanly in Wide-Column KV (Cassandra / Scylla) partitioned by `(channel_id, bucket)` with `message_id DESC` clustering for instant scrolling sync.',
      ],
      failureModes: [
        'Presence Thundering Herd: user reconnect storms online triggering synchronous online alerts to 5,000 followers at once—debounce disconnects (`>30s` grace) + fetch presence lazily on open threads.',
        'Server rolling restart disconnects 200k sockets simultaneously -> stagger drains cleanly over minutes with client jittered exponential reconnect backoff.',
      ],
    },
    diagramSvg: getSystemDesignDiagramSvg('sd-case-realtime-chat'),
    architectureFlow: [
      'Client authenticates via HTTPS and upgrades persistent TLS WebSocket to stateful Chat Gateway (sticky LB / discovery endpoint).',
      'Sender publishes chat payload over WS; Gateway calls Chat Service to assign Snowflake `message_id` and persist durably in Cassandra partitioned by `channel_id`.',
      'Chat Service looks up online recipient gateway(s) in Session Store and pushes via Redis/NATS Pub/Sub.',
      'Online devices get live WS frame immediately; offline devices trigger APNs/FCM push and catch up via `GET /messages?afterSeq=` delta sync on reconnect.',
    ],
    tradeOffs: [
      {
        topic: 'WebSockets + Delta Sync API',
        whenToUse: 'Bidirectional low-latency messaging, typing indicators, receipts, and live group chats.',
        whenToAvoid: 'Purely unidirectional live score tickers where Server-Sent Events (SSE) stay simpler over HTTP.',
        alternative: 'SSE (downstream) + HTTP POST',
      },
      {
        topic: 'Small Group Pub/Sub vs Megagroup Fanout',
        whenToUse: 'Groups <= 500 members write/push cleanly to online channels.',
        whenToAvoid: '100k-member Discord channels pushing every keystroke greedily.',
        alternative: 'Lazy Pull + Partitioned Kafka Fanout',
      },
    ],
    scaleBenchmarks: [
      { label: 'Sockets per Chat Gateway Node', value: '100k - 500k WS', note: 'Limited mainly by epoll RAM & TLS cipher buffers' },
      { label: 'Message Delivery P99', value: '< 100 ms in-region', note: 'Persistent WebSocket + Pub/Sub hop' },
    ],
    youtubeLinks: [
      {
        title: 'Design a Chat System (WhatsApp / Slack / Discord)',
        channel: 'ByteByteGo',
        url: 'https://www.youtube.com/@ByteByteGo/search?query=design%20chat%20system%20WhatsApp',
        focus: 'WebSocket gateways, KV store & presence',
      },
      {
        title: 'Real-Time Messaging & Presence Architecture',
        channel: 'Hello Interview',
        url: 'https://www.youtube.com/@hello_interview/search?query=WhatsApp%20chat%20system%20design',
        focus: 'Ordering, multi-device sync & offline queue',
      },
    ],
    rapidQA: [
      {
        id: 'sd-chat-q1',
        question: 'How does Alice connected to Gateway-1 deliver a message instantly to Bob connected to Gateway-4?',
        answer:
          'Chat Service checks Session Cache to learn Bob’s active sockets sit on Gateway-4, then publishes the frame onto Gateway-4’s internal Redis/NATS/gRPC channel for immediate WS push.',
      },
      {
        id: 'sd-chat-q2',
        question: 'Why does Discord / WhatsApp store messages in Wide-Column KV partitioned by `(channel_id, time_bucket)` instead of single MySQL tables?',
        answer:
          'Chat traffic is append-heavy with sequential time-ordered reads per channel; time-bucketed Cassandra partitions keep each partition bounded (<100 MB) and fetch recent 50 messages in one fast disk scan.',
      },
      {
        id: 'sd-chat-q3',
        question: 'How do you handle ordering and duplicate message prevention when a mobile user sends over flaky 3G?',
        answer:
          'Client attaches an optimistic `client_nonce_uuid` used as an idempotency key on the server, while the server assigns canonical authoritative `snowflake_seq` order upon persistence.',
      },
      {
        id: 'sd-chat-q4',
        question: 'How do you sync multiple devices (Phone + Laptop + Tablet) reliably?',
        answer:
          'Persist per-device `cur_max_seq_id` watermarks on server/client so reconnecting laptops pull missed events (`seq > cur_max_seq_id`) cleanly and mark read cursors independently.',
      },
      {
        id: 'sd-chat-q5',
        question: 'How do you prevent WebSocket reconnect storms from flattening Auth & Gateway tiers during node deploys?',
        answer:
          'Drain sockets progressively across batches of nodes AND enforce randomized jittered exponential backoff in clients so reconnects spread evenly across 30–60 seconds.',
      },
    ],
    practicePrompt: 'Design WhatsApp/Slack supporting 50M DAU, group chats up to 1,000 members, read receipts, and offline mobile push.',
  },
  {
    id: 'sd-case-feed-fanout',
    domain: 'system-design',
    title: 'Design a News Feed System (Push / Pull Hybrid Fan-Out)',
    subtitle: 'Precomputed Redis timeline caches, solving the Celebrity fan-out problem & ranking',
    level: 'case-study',
    track: 'system-design',
    isOptional: false,
    estimatedMinutes: 20,
    moduleId: MODULE_ID,
    moduleTitle: MODULE_TITLE,
    moduleOrder: MODULE_ORDER,
    subtopicOrder: 4,
    summary:
      'News Feeds use Hybrid Fan-Out: pushing post IDs asynchronously into followers’ Redis feeds for normal authors (<10k followers) while merging celebrity posts on read to eliminate multi-million-write storms.',
    studyNotes: {
      coreDeepDive: [
        'Push (Fan-out on Write) makes timeline reads O(1) fast (<20ms) because feeds are prebuilt in Redis, at the expense of write amplification proportional to follower count.',
        'Pull (Fan-out on Read) eliminates heavy writes for mega-celebrities (50M+ followers) by dynamically merging recent celebrity posts only when an active user opens their feed.',
        'Store only tiny `(post_id, score/ts, author_id)` pointers in Redis timeline lists (top 500 recent IDs) and hydrate full content + user avatars lazily from fast read caches on render.',
      ],
      capacityAndScale: [
        'At 100M DAU loading home timeline 5x/day -> ~6,000 avg / 18k+ peak feed QPS served sub-50ms cleanly out of Redis + CDN.',
        'Cold/inactive users (not active in 30 days) skip precomputed push fan-out entirely to conserve massive Redis RAM, falling back to pull on return.',
      ],
      failureModes: [
        'Pure Fan-out-on-Write crashes queues whenever Cristiano Ronaldo tweets once to 100M followers (taking minutes before all feeds update while clogging queues for everyone else).',
        'Deleting or editing a widely fanned-out post needs central `posts` hydration/tombstone checking on read rather than hunting through millions of follower lists.',
      ],
    },
    diagramSvg: getSystemDesignDiagramSvg('sd-case-feed-fanout'),
    architectureFlow: [
      'Author creates post: Post Service writes canonical DB record + media URLs, warms Post Cache, and emits PostCreated event.',
      'Fan-out Service checks author follower tier: normal accounts push `post_id` into active followers’ Redis Timeline ZSETs via worker queue.',
      'Celebrity posts bypass massive push queues completely, populating only the author’s fast Outbox list.',
      'Timeline Reader fetches user prebuilt Redis list + merges followed celebrity outboxes + applies ML ranking + hydrates post bodies in batch.',
    ],
    tradeOffs: [
      {
        topic: 'Hybrid Fan-Out (Push Normal + Pull Celeb)',
        whenToUse: 'Skewed social graphs (Twitter/X, Instagram, LinkedIn) with both small users and huge influencers.',
        whenToAvoid: 'Tiny symmetrical networks (Slack channels, strict chronological team feeds) where pure pull or push is simpler.',
        alternative: 'Pure Fan-out on Read + Aggressive Caching',
      },
      {
        topic: 'Store Post IDs Only in Feed Cache',
        whenToUse: 'Always — keeps Redis RAM tiny and ensures post edits/deletes reflect instantaneously upon hydration.',
        whenToAvoid: 'Never embed full mutable JSON blobs into millions of copies.',
        alternative: 'Small metadata preview + Batch Hydration',
      },
    ],
    scaleBenchmarks: [
      { label: 'Feed Cache Footprint', value: '~24 bytes / post ID', note: '500 entries x 10M active users ~ 120 GB sharded Redis' },
      { label: 'Home Feed P99', value: '< 50 ms', note: 'Prebuilt Redis ID slice + batch MGET hydration' },
    ],
    youtubeLinks: [
      {
        title: 'Design Twitter / Instagram News Feed (Hybrid Fan-out)',
        channel: 'Hello Interview',
        url: 'https://www.youtube.com/@hello_interview/search?query=news%20feed%20Twitter%20fanout',
        focus: 'Push vs pull threshold, ranking & hydration',
      },
      {
        title: 'News Feed Architecture & Celebrity Hotspot',
        channel: 'Gaurav Sen',
        url: 'https://www.youtube.com/@gkcs/search?query=news%20feed%20system%20design',
        focus: 'Social graph lookups & inactive pruning',
      },
    ],
    rapidQA: [
      {
        id: 'sd-feed-q1',
        question: 'Why store ONLY post IDs (not full text/image objects) inside each user’s Redis timeline cache?',
        answer:
          'Storing 24-byte IDs shrinks memory usage 50x AND automatically handles post edits/deletions cleanly during batch hydration without scanning millions of user timelines.',
      },
      {
        id: 'sd-feed-q2',
        question: 'How does the Hybrid Fan-Out threshold solve both normal latency and celebrity storms?',
        answer:
          'Authors below threshold (e.g., <10k followers) push post IDs to followers’ Redis feeds in ms; celebrities bypass the queue so followers merge those few celebrity lists only at read time.',
      },
      {
        id: 'sd-feed-q3',
        question: 'How do you handle muted/deleted posts without slowing down push-based timelines?',
        answer:
          'Filter muted author IDs and deleted post tombstones cleanly during the read-time batch hydration/ranking step; precomputed lists stay append-light.',
      },
      {
        id: 'sd-feed-q4',
        question: 'Why skip Fan-out-on-Write for users who have not logged in for 30+ days?',
        answer:
          'Updating Redis timelines for dormant accounts wastes massive CPU and RAM on data nobody ever reads; lazy backfill runs cleanly if they return.',
      },
      {
        id: 'sd-feed-q5',
        question: 'How does Cursor-based Pagination outperform `OFFSET / LIMIT` on rapidly changing social feeds?',
        answer:
          'New posts shift row indexes continuously, causing duplicates or skipped posts with OFFSET; cursor pagination (`before_post_id` / `before_score`) gives deterministic endless scroll.',
      },
    ],
    practicePrompt: 'Design an algorithmic + chronological social feed handling 500M users, celebrity tweets, and real-time like counts.',
  },
  {
    id: 'sd-case-youtube-storage',
    domain: 'system-design',
    title: 'Design YouTube / Cloud Storage (Chunked Upload, Transcoding & CDN)',
    subtitle: 'Resumable multipart uploads, DAG adaptive bitrate encoding, dedupe & ABR streaming',
    level: 'case-study',
    track: 'system-design',
    isOptional: false,
    estimatedMinutes: 22,
    moduleId: MODULE_ID,
    moduleTitle: MODULE_TITLE,
    moduleOrder: MODULE_ORDER,
    subtopicOrder: 5,
    summary:
      'Large media platforms bypass API tiers via direct chunked object uploads, split raw media into GOP segments for parallel DAG transcoding (HLS/DASH), and stream popular tracks from Edge CDNs.',
    studyNotes: {
      coreDeepDive: [
        'Clients split multi-GB files/videos into 5–10 MB chunks uploading in parallel directly to S3 presigned URLs (`ETag` + SHA-256 content hashes enable instant resumable retry and block-level dedupe).',
        'Transcoding splits videos at Group-of-Pictures (GOP) keyframes so distributed worker fleets encode `240p/480p/1080p/4K` + WebP thumbnails + audio tracks in parallel via DAG pipelines.',
        'Adaptive Bitrate Streaming (HLS `.m3u8` / MPEG-DASH `.mpd` manifests) dynamically swaps segment resolution every 2–6s based on live client bandwidth without rebuffering.',
      ],
      capacityAndScale: [
        'Only the top ~10–20% hot videos consume ~80%+ bandwidth—serve those aggressively from regional CDN SSD caches; serve long-tail 80% directly from cheaper Origin + Origin Shield.',
        'Cloud File Sync (Dropbox/Drive) uses block-level delta sync (`4MB` rolling checksum chunks): changing 1 word in a 100 MB deck uploads only the mutated 4 MB block.',
      ],
      failureModes: [
        'Proxying 4 GB uploads through REST Express/Node gateways saturates server NIC bandwidth and times out reverse proxies.',
        'Encoding full 2-hour movies on one sequential machine causes hours of creator publish delay and high failure blast radius.',
      ],
    },
    diagramSvg: getSystemDesignDiagramSvg('sd-case-youtube-storage'),
    architectureFlow: [
      'Client requests upload session; API returns resumable presigned S3 chunk URLs + records pending media metadata in DB.',
      'Browser/Desktop uploads 5–10 MB chunks in parallel straight to Raw Object Storage, committing manifest upon completion.',
      'DAG Transcoding Orchestrator splits video at GOP boundaries, spawns parallel encoder workers (multi-resolution HLS/DASH + captions/thumbnails), and writes segments to Encoded S3.',
      'Playback manifest serves smoothly via global Edge CDNs with Adaptive Bitrate switching and regional caching tiers.',
    ],
    tradeOffs: [
      {
        topic: 'Pre-transcoded Multiple Bitrates (HLS/DASH)',
        whenToUse: 'All public user video streaming requiring zero startup stall across 3G phones and 4K TVs.',
        whenToAvoid: 'Raw private file archiving (Dropbox/Drive) where original binary integrity must stay untouched.',
        alternative: 'Just-in-time Origin Packaging',
      },
      {
        topic: 'Block-Level Delta Sync + Dedupe',
        whenToUse: 'Cloud Drive sync tools handling frequent minor edits on large documents/assets.',
        whenToAvoid: 'Immutable once-written video clips already compressed per chunk.',
        alternative: 'Whole-file multipart checksums',
      },
    ],
    scaleBenchmarks: [
      { label: 'Chunk Size Trade-Off', value: '4 - 10 MB blocks', note: 'Balances parallel retry granularity vs metadata DB bloat' },
      { label: 'HLS Segment Duration', value: '2 - 6 seconds', note: 'Fast ABR quality adaptation without excessive HTTP chatter' },
    ],
    youtubeLinks: [
      {
        title: 'Design YouTube / Video Streaming System',
        channel: 'ByteByteGo',
        url: 'https://www.youtube.com/@ByteByteGo/search?query=design%20YouTube%20video%20streaming',
        focus: 'GOP splitting, DAG transcoding & ABR CDNs',
      },
      {
        title: 'Design Dropbox / Google Drive Sync Architecture',
        channel: 'Hello Interview',
        url: 'https://www.youtube.com/@hello_interview/search?query=Dropbox%20Google%20Drive%20system%20design',
        focus: 'Chunked uploads, block dedupe & metadata notifications',
      },
    ],
    rapidQA: [
      {
        id: 'sd-yt-q1',
        question: 'How does DAG GOP-splitting cut 4K video transcoding time from hours down to minutes?',
        answer:
          'Splitting video strictly along independent GOP keyframe boundaries lets 50 stateless workers transcode small chunks concurrently in parallel across resolutions before stitching the `.m3u8` HLS manifest cleanly.',
      },
      {
        id: 'sd-yt-q2',
        question: 'Explain Adaptive Bitrate Streaming (HLS / DASH) and why CDNs love it.',
        answer:
          'Videos are broken into short 4-second cacheable static `.ts`/`.m4s` files per quality tier; standard HTTP CDNs cache segments effortlessly while the player monitors download speed and requests lighter/sharper chunks seamlessly.',
      },
      {
        id: 'sd-yt-q3',
        question: 'How do Content Deduplication and Delta Sync work in Cloud Storage (Dropbox/Drive)?',
        answer:
          'Each 4 MB block is SHA-256 hashed; if a hash already exists globally/per-tenant (e.g., duplicated ZIPs or minor doc edits), only unchanged block pointers link in Metadata DB—uploading zero duplicate bytes.',
      },
      {
        id: 'sd-yt-q4',
        question: 'Why should long-tail unpopular videos NOT be pushed to every global CDN PoP eagerly?',
        answer:
          'Push-caching 90% rarely watched uploads burns astronomical edge SSD capacity; use Pull CDN caching by regional request popularity so hot 20% streams stay cached locally while rare clips pull via Origin Shield.',
      },
      {
        id: 'sd-yt-q5',
        question: 'How do clients recover seamlessly if Wi-Fi drops at 85% of a 4 GB upload?',
        answer:
          'Querying the upload session returns already committed part ETags `(1..340)`; the client resumes cleanly from chunk `341` without re-transmitting the initial 3.4 GB.',
      },
    ],
    practicePrompt: 'Architect a dual Video Publishing + Cloud Drive workspace supporting 2 GB resumable uploads, parallel transcoding, and multi-device delta sync.',
  },
  {
    id: 'sd-case-payment-ledger',
    domain: 'system-design',
    title: 'Design a Payment System & Ledger (Idempotency, Double-Entry, Reconciliation)',
    subtitle: 'Zero double-charges, immutable double-entry accounting, PSP webhooks & T+1 settlement',
    level: 'case-study',
    track: 'system-design',
    isOptional: false,
    estimatedMinutes: 22,
    moduleId: MODULE_ID,
    moduleTitle: MODULE_TITLE,
    moduleOrder: MODULE_ORDER,
    subtopicOrder: 6,
    summary:
      'Financial systems require strict ACID invariants: mandatory client `Idempotency-Key` enforcement, immutable Double-Entry Ledgers where debits always balance credits, and automated T+1 PSP reconciliation.',
    studyNotes: {
      coreDeepDive: [
        'Never mutate a single `balance` column blindly in place without an audit trail; Double-Entry Ledgers append balanced immutable pairs (`Debit Buyer -$50`, `Credit Merchant +$50`, `SUM == 0`).',
        'Distributed payment retries demand an `Idempotency-Key` (UUID per checkout intent): acquire atomic DB lock / `UNIQUE(user_id, idempotency_key)` before invoking Stripe/Adyen and replay cached outcome on retries.',
        'External PSP webhooks run asynchronously; internal state transitions follow a strict one-way Finite State Machine (`CREATED -> PROCESSING -> AUTHORIZED -> CAPTURED` or `FAILED`).',
      ],
      capacityAndScale: [
        'Use integer minor units (`cents: 4999` BIGINT) or fixed-precision `DECIMAL(19, 4)` instead of IEEE-754 floating point to prevent rounding penny leaks.',
        'Partition hot merchant ledger accounts cleanly using sub-buckets or serialize balance snapshots asynchronously off the hot append ledger.',
      ],
      failureModes: [
        'Floating-point rounding (`0.1 + 0.2 !== 0.3`) or blind overwrite updates (`SET balance = balance - 50` outside serializable/row-locked TX) leak or invent money silently.',
        'Network timeout AFTER bank captures funds but BEFORE response reaches our server causes accidental double-charge if idempotency isn’t forwarded straight to the PSP.',
      ],
    },
    diagramSvg: getSystemDesignDiagramSvg('sd-case-payment-ledger'),
    architectureFlow: [
      'Checkout app generates client UUID `Idempotency-Key` and calls Pay-In Orchestrator over TLS.',
      'Orchestrator starts ACID TX acquiring `UNIQUE(idempotency_key)` lock, checks request hash match, creates `PROCESSING` payment order, and forwards key to PSP Gateway.',
      'On PSP Auth/Webhook confirmation, atomically write Double-Entry Ledger rows (`Debit` + `Credit`) and Transactional Outbox notification inside one ACID commit.',
      'Nightly T+1 Reconciliation worker compares PSP settlement CSV reports against internal Double-Entry Ledger rows, alerting ops instantly on any penny discrepancy.',
    ],
    tradeOffs: [
      {
        topic: 'Immutable Append-Only Double-Entry Ledger',
        whenToUse: 'Always for wallets, payouts, invoicing, fintech, and audit-compliant marketplaces.',
        whenToAvoid: 'Never downgrade to mutable balance columns alone for real money.',
        alternative: 'Ledger + Cached Read Snapshot',
      },
      {
        topic: 'Pessimistic Lock / Serializable vs Optimistic',
        whenToUse: 'Use `SELECT FOR UPDATE` / serializable isolation per account lock, or deterministic ordering of account IDs to prevent deadlocks.',
        whenToAvoid: 'Unchecked concurrent optimistic retries on single giant marketplace escrow account.',
        alternative: 'Sharded Escrow Clearing Sub-Accounts',
      },
    ],
    scaleBenchmarks: [
      { label: 'Accounting Invariant', value: 'SUM(Debits) == SUM(Credits)', note: 'Refunds append reversing entries; never UPDATE/DELETE history' },
      { label: 'Currency Precision', value: 'Integer Minor Units', note: 'Store $19.99 as 1999 BIGINT cents (zero float drift)' },
    ],
    youtubeLinks: [
      {
        title: 'Design a Payment System & Double-Entry Ledger',
        channel: 'ByteByteGo',
        url: 'https://www.youtube.com/@ByteByteGo/search?query=payment%20system%20ledger%20idempotency',
        focus: 'Pay-in, pay-out, PSP retries & T+1 reconciliation',
      },
      {
        title: 'Building Financial Ledgers & Idempotent APIs',
        channel: 'Hello Interview',
        url: 'https://www.youtube.com/@hello_interview/search?query=payment%20system%20design',
        focus: 'Double-entry math & concurrency control',
      },
    ],
    rapidQA: [
      {
        id: 'sd-pay-q1',
        question: 'How does Double-Entry Accounting detect bugs or corruption automatically that simple `balance -= X` misses?',
        answer:
          'Every financial movement records equal and opposite immutable ledger entries (`Debit` + `Credit`); if the net system ledger balance deviates from zero by even $0.01, reconciliation catches the bug immediately with full audit provenance.',
      },
      {
        id: 'sd-pay-q2',
        question: 'What happens if our server crashes right AFTER Stripe returns success, before committing our database?',
        answer:
          'Because we forwarded the client’s `Idempotency-Key` to Stripe AND stored initial `PROCESSING` state beforehand, both a client retry (returning cached PSP state from Stripe) and Stripe’s webhook + T+1 reconciliation heal state without double-charging.',
      },
      {
        id: 'sd-pay-q3',
        question: 'Why must refund/void flows append reversing ledger rows instead of running SQL `DELETE` or `UPDATE`?',
        answer:
          'Mutable mutations destroy audit traceability required by regulators and break historical point-in-time balance reconstruction; reversing entries explain WHO, WHEN, and WHY money moved back.',
      },
      {
        id: 'sd-pay-q4',
        question: 'Why is T+1 Reconciliation mandatory even when real-time webhooks exist?',
        answer:
          'Webhooks can drop, arrive out of order, or experience silent vendor bugs/chargebacks/FX adjustments; comparing authoritative daily PSP settlement reports guarantees financial ground truth.',
      },
      {
        id: 'sd-pay-q5',
        question: 'How do you prevent database deadlocks during concurrent A -> B and B -> A wallet transfers?',
        answer:
          'Always acquire row-level locks (`SELECT FOR UPDATE`) in deterministic sorted ascending account_id order (`min(A, B)` then `max(A, B)`), breaking circular wait permanently.',
      },
      {
        id: 'sd-pay-q6',
        question: 'Why check that the incoming payload hash matches when a client reuses an existing `Idempotency-Key`?',
        answer:
          'If a buggy or malicious client reuses an old `Idempotency-Key` for a $500 purchase when the original key paid $10, silently returning the old result or mismatching amounts breaks integrity—reject payload mismatches cleanly with HTTP 422.',
      },
    ],
    practicePrompt: 'Design a marketplace payment orchestrator (buyer -> platform escrow -> multi-merchant payout) handling 5k checkout TPS with zero double charges.',
  },
];
