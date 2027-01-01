# Aldergrove Ape — APEGRV Ecosystem

A dark, purple-and-neon starter hub for the Aldergrove Ape community, inspired by the supplied Edmonton / Aldergrove Ape campaign artwork.

## What's included

- Responsive project landing page
- Ecosystem overview cards
- Project-grounded local APE AI guide (no external AI/API connection or API key required)
- Read-only live market snapshot using the public DexScreener token-pairs endpoint
- Liquidity-ranked Solana pair selection, 24h change/volume, price and FDV display
- Manual refresh and provider/source link; clear unavailable-data and risk states
- Token transparency panel with an explicit unverified-mint placeholder
- Mobile navigation and prompt chips
- No wallet connection, transaction signing, trading, or custody functionality

## Hosted APE AI backend

The browser chat supports a real hosted AI endpoint. The Cloudflare Worker in `worker/` proxies requests to the OpenAI Responses API so the provider key is never shipped to the browser.

1. Create a Cloudflare Workers project and install Wrangler (`npm install -g wrangler`).
2. From the `worker/` directory, run `wrangler login`.
3. Set `OPENAI_API_KEY` as a Worker secret: `wrangler secret put OPENAI_API_KEY` (paste the key only into the secure Wrangler prompt; never commit it).
4. Edit `worker/wrangler.toml` and set `ALLOWED_ORIGIN` to the exact deployed website origin (for example, your `https://<owner>.github.io` origin). Do not leave the example value.
5. Deploy with `wrangler deploy` and copy the Worker URL.
6. In `index.html`, set the `apegrv-ai-endpoint` meta tag content to `https://YOUR-WORKER.workers.dev/` and commit the change.
7. Reload the site. The chat will use hosted AI; if no endpoint is configured it stays in local fallback mode.

The Worker validates request shape and size, limits conversation history, uses a fixed project safety prompt, returns no-store responses, and does not expose wallet or transaction tools. Configure provider billing/usage limits in your OpenAI account. This initial Worker does not implement persistent per-user rate limiting; add Cloudflare rate limiting before public promotion.

## Art, payments and supervised automation

See [`docs/AUTONOMOUS-ECOSYSTEM.md`](docs/AUTONOMOUS-ECOSYSTEM.md) for the capability model, safety boundaries, Solana Pay checkout plan, Metaplex Core NFT launch plan and required owner decisions. The Art Vault page is a roadmap only; there is no active payment checkout or NFT mint yet.

## Run locally

Open `index.html` in a browser, or serve the folder with any static web server.

## Deploy

This is a static site and can be published with GitHub Pages:
1. Open the repository's **Settings → Pages**.
2. Choose **Deploy from a branch**.
3. Select `main` and `/ (root)`, then save.

## Token address supplied by project owner

Solana mint address provided in the project chat:

`EEdmpR5928RziGhdbnp9r5sKBqke1L4gkY9UuHempump`

Explorer: https://solscan.io/token/EEdmpR5928RziGhdbnp9r5sKBqke1L4gkY9UuHempump

This address is recorded as **project-supplied, not independently verified**. Confirm it through trusted official project channels and inspect the on-chain token metadata before treating it as canonical.

Before adding live token data, buy links, wallet features, or price charts:
- Confirm the exact mint address from the project owner.
- Verify it independently on Solana explorers and the official launch venue.
- Add official social/community links and a clear source-of-truth page.
- Use read-only market data first; never request seed phrases or private keys.
- Clearly label estimates, timestamps, liquidity and data sources.

## Roadmap

1. Confirm token mint and official project links.
2. Connect read-only Solana token metadata and market data.
3. Connect a hosted AI service with project-grounded knowledge and abuse controls.
4. Add community submissions, moderation and transparent participation features.
5. Add automated tests, monitoring and deployment checks.

## Disclaimer

This repository is a community-site prototype, not a promise of token performance or returns. Crypto assets are volatile and users should do their own research.