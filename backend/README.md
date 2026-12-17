# BeeSync backend API

Node.js, Express, and MongoDB API for the offline-first Android field app and the React operations portal.

## Code layout

    src/
      config/       MongoDB connection
      controllers/  HTTP request orchestration and response formatting
      middleware/   Shared Express error handling
      models/       Mongoose schemas
      routes/       Domain endpoint declarations
      services/     Sync rules, seeding, and domain work
      app.js        Express composition root
      server.js     Process startup and database connection

The mobile app is split into the app shell, four screens, reusable form controls, theme styles, and data/media/sync modules.

## Local setup

1. Use Node.js 22 or newer.
2. Copy `.env.example` to `.env` and set `MONGO_URI` to a MongoDB database. A replica set is recommended for deployment.
3. Keep `SEED_DEMO_DATA=true` for the included North Meadow/River Orchard sample apiaries and hives; set it to `false` outside local demos.
4. Install and start:

```sh
npm install
npm run dev
```

The API listens on port 4000 by default. Uploaded compressed photos are kept in `uploads/` and served from `/uploads/<media-id>.<ext>`.

## Mobile sync contract

- `POST /api/media` accepts multipart `media_id` and `photo`; JPEG, PNG, and WebP are accepted up to 8 MB. The stable media ID makes retrying the same photo safe.
- `POST /api/sync/batch` accepts up to 25 mixed items and returns one result per `client_tx_id`. Hive updates compare field versions, auto-merge disjoint edits, and create a conflict for same-field edits.
- `GET /api/sync/pull?since=<ISO timestamp>` returns apiaries, hives, inspections, movements, and open conflicts.

## Admin and geospatial API

- `GET /api/dashboard`, `/api/apiaries`, `/api/hives`, and `/api/inspections` provide map and register data.
- `GET /api/conflicts` and `POST /api/conflicts/:id/resolve` support Keep Server, Accept Incoming, and Custom Merge.
- `GET /api/audit` and `GET /api/harvest` return anomaly records and harvest totals.
- `POST /api/geospatial/observations` ingests Sentinel-1/Sentinel-2 GeoJSON observations; `GET /api/geospatial/nearby` queries observations by radius.
- `POST /api/drone/flights` intersects a drone mission footprint with apiary boundaries and crop observations.
- `POST /api/briefs/generate` returns cited bilingual claims and an explicit `data_gaps` warning when Sentinel observations are missing or older than 10 days.

Briefs use a deterministic grounded summary by default. To enable the optional OpenAI Responses API provider, set both `OPENAI_API_KEY` and `OPENAI_MODEL`; only cited database records are supplied as evidence. The Responses API URL can be overridden with `OPENAI_API_URL`.

## Integration suite

The Jest/Supertest suite in `tests/sync.integration.test.js` covers transaction replay, disjoint-field merge versus same-field conflict, per-item batch failure isolation, capture-time travel-speed flags, and the missing-Sentinel data-gap guardrail. Run it with:

```sh
npm test
```