# APEGRV architecture notes

## Current MVP
- Responsive static frontend.
- Project-grounded local FAQ assistant; it does not call an LLM.
- Read-only DexScreener market data with exact Solana base-token mint matching and highest-liquidity pair selection.
- Solscan and DexScreener outbound links.
- No wallet adapter, signing, private-key handling, swaps, custody, or token deployment.

## Planned services
1. Market adapter: add a cached server endpoint if rate limits or CORS require it; preserve provider, fetched-at timestamp, pair address and source URL.
2. AI service: add a server-side model endpoint. Store credentials only in deployment secrets; never in frontend files. Add prompt-injection defenses, request limits and moderation.
3. Community service: authenticated submissions and moderation queue; do not automate token-holder rewards until eligibility, privacy, legal and anti-abuse rules are designed.
4. Observability: health checks, structured logs with no wallet secrets, dependency updates and CI.

## Security boundaries
- Treat the mint as owner-supplied until independently verified.
- Never ask for seed phrases or private keys.
- Never let an LLM sign or submit transactions.
- Use read-only RPC/data calls for analytics.
- Label market values as third-party snapshots, not investment advice.