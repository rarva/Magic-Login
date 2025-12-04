Project: RicardoAmadoStats — Backend (Low-Latency Design)

Purpose:
- Ingest live football match events from multiple provider APIs
- Deduplicate and normalize events across providers
- Deliver near-real-time updates to clients (web/mobile) with low end-to-end latency
- Keep costs minimal (zero-cost preferences for prototyping) while retaining a path to scale

High-level Architecture Summary:
- Ingress Layer: Provider Adapters
  - Small, pluggable adapter modules per provider (polling or webhook) that normalize incoming events into a shared event schema.
  - Prefer webhooks (push) when provider supports it; otherwise use short-interval polling (sub-10s where feasible).

- Aggregation & Deduplication Worker
  - A dedicated, long-running worker process handles event ingestion, deduplication, normalization, and persistence.
  - Reason: Vercel/serverless is unsuitable for long-running or high-frequency polling; use a lightweight VPS, Render, Fly, or a free-tier VM for prototyping.
  - Deduplication strategy: canonical event fingerprinting (provider_id + match_id + event_type + event_timestamp +/- tolerance). Use a short in-memory cache (or Redis) for recent event fingerprints to dedupe quickly, then persist canonical events to DB.

- Data Store & Realtime Layer
  - Minimum viable: SQLite for local prototyping (zero-cost), but lacks a managed realtime push layer.
  - Recommended production path: Supabase (hosted Postgres + Realtime) — provides replication, Realtime channeling, and built-in auth on a free tier for prototyping.
  - Schema: matches table (metadata), events table (canonical events, normalized payload, provider_refs array), providers table, dedupe_index (fingerprints with TTL).

- Client Delivery / Realtime Push
  - Use Supabase Realtime (or Postgres LISTEN/NOTIFY + a websocket layer) to push new canonical events to subscribed clients.
  - Alternative: worker publishes to a lightweight pub/sub (Redis Pub/Sub) and a small websocket server relays to clients.

- API & Edge Routes
  - Provide read APIs (serverless is fine) for fetching match history, snapshots, and subscribe endpoints.
  - Keep long-running operations (polling and heavy processing) on the dedicated worker — serverless only for short-lived functions.

- Observability & Idempotency
  - Events must be idempotent. Store provider references and original payloads for debugging and reprocessing.
  - Add structured logging (pino/winston) and error capture (Sentry or roll-your-own logs persisted to storage).

Component Details:
1. Provider Adapter
   - Responsibilities: fetch or receive provider events, map fields to canonical schema, assign provider-specific IDs, and forward events to Aggregation Worker.
   - Implementation: small Node modules (TypeScript optional) exporting a normalize(payload) -> canonicalEvent.

2. Aggregation Worker
   - Responsibilities: receive normalized events, deduplicate using fingerprint store, persist canonical events, emit to realtime layer.
   - Implementation choices: Node.js worker process with an in-memory LRU + optional Redis for distributed dedupe.
   - Job queue: for reliability and backpressure, use a small queue (BullMQ with Redis) if multiple workers are expected.

3. Database Schema (minimal)
   - matches(id, provider_match_ids[], start_time, status, metadata)
   - events(id, match_id, event_type, timestamp, payload_json, canonical_fingerprint, provider_refs[])
   - providers(id, name, config)
   - fingerprints(fingerprint, event_id, created_at) — optional TTL eviction for memory savings

Deduplication Details:
- Fingerprint = hash(provider_normalized_id + match_id + event_type + rounded_timestamp)
- Use sliding time-window tolerance for timestamps (e.g., +/- 2s) to account for provider clock drift.
- First pass: check in-memory LRU for immediate dedupe. If absent, persist event and record fingerprint in DB.
- If scaled horizontally, use Redis SET with short TTL for atomic dedupe across workers.

Realtime Delivery Patterns:
- Preferred: Supabase Realtime channels on the events table. Clients subscribe to match-specific channels.
- Alternative: Worker publishes to Redis Pub/Sub or a message broker; a small socket server relays to connected clients.

Deployment Recommendations (zero-cost → production):
- Prototype (zero-cost):
  - Worker + adapters: run locally or on a low-cost VPS/free-tier instance (e.g., Fly/Render free plan).
  - DB: SQLite locally; switch to Supabase Postgres for shared testing and realtime.
  - Clients: static site on Vercel; use Supabase JS for subscriptions.
- Production (low-latency and reliable):
  - Use Supabase (hosted Postgres + Realtime) for DB + realtime.
  - Run worker on a small VPS or server (digital ocean / render) with autoscaling if needed.
  - Use Redis for dedupe and queueing at scale.

Security & Secrets:
- Keep provider keys and DB creds in environment variables; do not check into repo.
- Use runtime config endpoints or server-side-only env injection for clients if necessary.

Operational Considerations:
- Rate limits: be mindful of provider rate limits; implement exponential backoff and jitter.
- Replay & backfill: keep raw provider payloads or a change-log to allow reprocessing when adapter code changes.
- Monitoring: track event latency (ingest->client), dropped events, and duplicate suppression stats.

Next Steps / Minimal Implementation Plan:
1. Implement a single provider adapter (polling or webhook) and a simple worker that normalizes events.
2. Use SQLite + local worker + a simple websocket server for local dev to validate latency.
3. Switch DB to Supabase Postgres for realtime subscriptions and integrate Supabase Realtime.
4. Add Redis for dedupe and queueing when scaling to >1 worker.
5. Harden: logging, retries, monitoring, and infra automation.

Notes & Trade-offs:
- Serverless (Vercel) is easy for APIs but unsuitable for continuous polling and sub-10s latency requirements.
- Supabase provides an excellent path from prototype to production because it combines Postgres persistence with Realtime channels.
- Starting with SQLite keeps costs down for early prototyping but plan to migrate to Postgres for scale and realtime.

End of design notes.
