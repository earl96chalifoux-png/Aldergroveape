# APEGRV · Aldergrove Ape

A mobile-installable community hub and owner cockpit for the Aldergrove Ape (APEGRV) project.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-server run test` — run wallet, quote, payment-ledger, and development-database tests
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

- `artifacts/apegrv-ecosystem/` — public landing page, community room, membership/profile pages, Commander PWA, privacy notes, artwork, manifest, and service worker
- `artifacts/api-server/src/routes/` — profiles, wallet proofs, SOL membership payments, read-only market quotes, public messages, aggregate usage, owner session, moderation, and local owner guide
- `lib/api-spec/openapi.yaml` — source API contract; regenerate clients with the codegen command above
- `lib/db/src/schema/` — community messages, daily aggregates, wallet challenges/links, memberships, payment quotes/receipts, and short-lived owner login attempts
- `imports/aldergrove-ape-repo/` — preserved GitHub source snapshot and original project documentation
- `artifacts/apegrv-ecosystem/src/index.css` — existing brand styles and mobile Commander/community presentation

## Architecture decisions

- Community messages are public, require a Clerk sign-in to post, and keep a private Clerk account ID only to support author deletion and per-account throttling.
- Usage analytics store daily event totals only, including membership payment confirmations/failures and market quote/simulation counts; they do not store IP addresses, device IDs, page paths, wallet addresses, individual payment activity, quote inputs/results, or message content.
- Member profiles store a public alias and display name. Wallet addresses are proven with a single-use, five-minute message challenge and hidden from public profiles unless the member opts in. The app never stores wallet secrets or delegated authority.
- A member can explicitly approve one direct SOL transfer for a 30-day membership. The API quotes US$9.99 from Coinbase's public SOL/USD spot price, requires a finalized on-chain transfer to the configured regular wallet recipient, checks the exact amount and quote memo, and rejects reused transaction signatures. Quotes last five minutes; every renewal is manual.
- Development checkout is configured for Solana devnet only; devnet SOL has no monetary value. Production payment support stays fail-closed unless the production environment explicitly configures `SOLANA_NETWORK=mainnet-beta`, `SOLANA_PAYMENT_RECEIVER`, `SOLANA_PAYMENTS_ENABLED=true`, and a mainnet `SOLANA_RPC_URL`. If the RPC URL contains credentials, store it in Replit Secrets. No production payment or deployment was performed.
- Wallet signatures are not identity verification. No KYC provider is connected. Existing public areas remain public until the owner defines which services, if any, require membership.
- The private owner guide is a local FAQ endpoint with an in-memory browser transcript. It does not call an external AI provider or save message text.
- Commander access requires both Clerk sign-in and `APEGRV_CHAT_PASSWORD`; the API signs an eight-hour, HttpOnly, SameSite=Strict session cookie with `SESSION_SECRET`. Expired passphrase attempt counters are cleared on later Commander access checks.
- The PWA service worker caches public app-shell assets only and leaves API responses network-only.

## Product

- APEGRV project landing page with supplied winter artwork, a read-only market snapshot for the project-supplied Solana mint, a local FAQ, and an Art Vault roadmap placeholder. Signed-in members can use a Jupiter SOL/USDC quote and simulation-only preview; it does not create or submit transactions.
- Public community room: anyone can read; signed-in members can post under a chosen public alias and remove their own posts.
- Member space: public alias, non-custodial Solana/Ethereum/Base/Polygon wallet proof, hidden-by-default address visibility, public profile, and explicit SOL-only 30-day membership checkout.
- Owner Commander: aggregate daily app usage, payment totals, and market quote/simulation counts, owner-only local guide, and manual removal of public posts. It does not expose wallet addresses, individual quote inputs/results, or unrelated wallet activity.
- The PWA manifest includes Community and Commander shortcuts for phone home screens after the app is published.

## User preferences

- Keep wallets non-custodial. Never request or expose seed phrases or private keys; do not request token approvals or delegated authority.
- Market Desk is limited to read-only SOL/USDC quotes and local simulations. It sends the selected pair, amount, and slippage to Jupiter, stores no individual quote data, and never creates, signs, or submits a transaction.
- The only enabled payment action is a member-initiated, explicitly approved SOL membership transfer. Do not add autonomous financial activity or claim devnet transfers are real payments.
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
