# AraboAir on Cloudflare (no AI Studio / Cloud Run dependency)

- `worker/index.ts` — Cloudflare Worker: serves the built site (`dist/`) and the API
  routes that used to run on Cloud Run (`server.ts`):
  - `/api/travel/search` (Aviasales cached prices, **currency fixed**: param is `currency`, not `cy`)
  - `/api/travel/hotel-directory` (GeoNames hotel list)
  - `/api/travel/hotels` (no live availability provider yet → front end shows directory + partner links)
  - `/api/travel/ai-parse`, `/api/travel-ai` (Gemini REST)
  - `/go/hotel` → Klook via Travelpayouts (hotel IDs in `worker/klook-hotels.ts`)
- `wrangler.jsonc` — Worker config (name `araboaur`, assets from `./dist`).
- Front end: flight search opens live results on `flights.araboair.com` (Travelpayouts White Label);
  hotel cards book via Klook; Klook tours widget; GetTransfer + Kiwitaxi; Airalo web link; marker 777343.

## Deploy (Cloudflare Workers Builds, connected to this GitHub repo)
- Build command: `npm run build` · Deploy command: `npx wrangler deploy`
- Secrets (Cloudflare dashboard → araboaur → Settings → Variables and Secrets):
  `GEMINI_API_KEY`, `TRAVELPAYOUTS_API_TOKEN`

`server.ts` is kept only so the project still runs inside AI Studio.
