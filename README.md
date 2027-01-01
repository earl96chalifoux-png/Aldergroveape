# Aldergrove Ape — APEGRV Ecosystem

A responsive, installable Progressive Web App (PWA) for the Aldergrove Ape community.

## What's included

- Responsive project landing page and mobile navigation
- Installable PWA manifest, branded app icon and standalone display mode
- Service worker with an offline-cached app shell and offline page fallback
- Project-grounded offline APE AI guide (built-in FAQ, no AI service or keys)
- One-click copy of the mint address and an in-app install button where supported
- Read-only live market snapshot using the public DexScreener token-pairs endpoint
- Liquidity-ranked Solana pair selection, 24h change/volume, price and FDV display
- Token transparency panel, Art Vault roadmap and community links
- No wallet connection, transaction signing, trading, or custody functionality

## Install APEGRV on a device

The app must be served from HTTPS (GitHub Pages provides HTTPS) or localhost.

- **Android:** Open the deployed site in Chrome or another supported browser, open the browser menu, and choose **Install app** or **Add to Home screen**.
- **iPhone/iPad:** Open the deployed site in Safari, tap **Share**, then **Add to Home Screen**.
- **Desktop:** Open the deployed site in a supported Chromium browser and use the install icon in the address bar or browser menu.

After installation, APEGRV opens in its own app window. The service worker caches the core interface for basic offline access; live market data and hosted AI require an internet connection.

## Hosted APE AI backend

The site's chat runs fully offline from a built-in project FAQ. The optional Cloudflare Worker in `worker/` proxies requests to the OpenAI Responses API so the provider key is never shipped to the browser.

1. Create a Cloudflare Workers project and install Wrangler (`npm install -g wrangler`).
2. From the `worker/` directory, run `wrangler login`.
3. Set `OPENAI_API_KEY` as a Worker secret: `wrangler secret put OPENAI_API_KEY`. Paste the key only into the secure Wrangler prompt; never commit it.
4. Set `ALLOWED_ORIGIN` in `worker/wrangler.toml` to the exact deployed website origin.
5. Deploy with `wrangler deploy` and copy the Worker URL.
6. The Worker is not wired into the site; connecting it would require adding a fetch call in `app.js`.

The Worker does not expose wallet or transaction tools. Configure provider billing and usage limits. Add Cloudflare rate limiting before public promotion.

## Deploy with GitHub Pages

A workflow at `.github/workflows/pages.yml` publishes the repository root on pushes to `main`.

1. Open repository **Settings → Pages**.
2. Set the source to **GitHub Actions**.
3. Confirm the Pages environment/deployment permissions if GitHub prompts.
4. Wait for the **Deploy APEGRV static site** workflow to complete, then open the Pages URL shown in the workflow deployment.

## Art, payments and supervised automation

See [`docs/AUTONOMOUS-ECOSYSTEM.md`](docs/AUTONOMOUS-ECOSYSTEM.md) for the capability model, safety boundaries, Solana Pay checkout plan, Metaplex Core NFT launch plan and required owner decisions. The Art Vault is a roadmap only; no payment checkout or NFT mint is active.

## Token address supplied by project owner

`EEdmpR5928RziGhdbnp9r5sKBqke1L4gkY9UuHempump`

Explorer: https://solscan.io/token/EEdmpR5928RziGhdbnp9r5sKBqke1L4gkY9UuHempump

This address is recorded as project-supplied, not independently verified. Confirm it through trusted official project channels and inspect the on-chain token metadata before treating it as canonical.

Never share a seed phrase or private key with APE AI or anyone else.

## Local preview

`cd frontend && yarn dev` serves the repository root on port 3000 (static server only; GitHub Pages does not need it).
