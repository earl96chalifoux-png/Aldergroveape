# APEGRV · Aldergrove Ape

A mobile-installable community hub and owner cockpit for the Aldergrove Ape (APEGRV) project.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string
- `APEGRV_CHAT_PASSWORD` — owner-only chat and Commander access; configure through Replit Secrets, never in source or chat
- `SESSION_SECRET` — signs short-lived owner session cookies; keep in Replit Secrets
- Replit-managed Clerk keys are provisioned through the workspace Auth setup; do not copy keys into source files

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `artifacts/apegrv-ecosystem/` — public landing page, community room, Commander PWA, privacy notes, artwork, manifest, and service worker
- `artifacts/api-server/src/routes/` — public messages, aggregate usage, owner session, moderation, and local owner guide
- `lib/api-spec/openapi.yaml` — source API contract; regenerate clients with the codegen command above
- `lib/db/src/schema/` — community message, daily aggregate, and short-lived owner login attempt tables
- `imports/aldergrove-ape-repo/` — preserved GitHub source snapshot and original project documentation
- `artifacts/apegrv-ecosystem/src/index.css` — existing brand styles and mobile Commander/community presentation

## Architecture decisions

- Community messages are public, require a Clerk sign-in to post, and keep a private Clerk account ID only to support author deletion and per-account throttling.
- Usage analytics store daily event totals only; they do not create unique visitor profiles or store IP addresses, device IDs, page paths, wallet data, or message content.
- The private owner guide is a local FAQ endpoint with an in-memory browser transcript. It does not call an external AI provider or save message text.
- Commander access requires both Clerk sign-in and `APEGRV_CHAT_PASSWORD`; the API signs an eight-hour, HttpOnly, SameSite=Strict session cookie with `SESSION_SECRET`. Expired passphrase attempt counters are cleared on later Commander access checks.
- The PWA service worker caches public app-shell assets only and leaves API responses network-only.

## Product

- APEGRV project landing page with supplied winter artwork, a read-only market snapshot for the project-supplied Solana mint, a local FAQ, and an Art Vault roadmap placeholder.
- Public community room: anyone can read; signed-in members can post under a chosen public alias and remove their own posts.
- Owner Commander: aggregate daily usage, owner-only local guide, and manual removal of public posts.
- The PWA manifest includes Community and Commander shortcuts for phone home screens after the app is published.

## User preferences

- Keep wallet operations read-only. Never request or expose seed phrases or private keys.
- Do not enable token purchases, NFT minting, treasury custody, profit-sharing, or autonomous financial transactions.
- Keep human approval for deployments, payments, minting, treasury changes, access-control changes, and public announcements.
- Protect community privacy and keep the project owner in control of decisions.

## Gotchas

- Owner tools stay disabled until a new unique `APEGRV_CHAT_PASSWORD` is saved in Replit Secrets. Never reuse a passphrase shared in chat.
- The preview uses Clerk development credentials. Do not describe production authentication or deployment as verified until production setup and sign-in are tested.
- The owner guide is local-only. A hosted AI provider would use Replit credits and needs explicit approval first.
- Phone installation requires a published HTTPS URL. Publishing remains a user-approved action.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
