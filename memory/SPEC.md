# APEGRV — Aldergrove Ape (static PWA)
Pure static HTML/CSS/JS site in repo root (index.html, styles.css, app.js, pwa.js, sw.js, manifest.webmanifest). No backend, no login.
Preview: supervisor "frontend" runs `yarn dev` in /app/frontend → python http.server serving /app on :3000.
## Features
- Sticky nav + mobile drawer (closes on link tap / Esc / outside click)
- Offline "Ask the Ape" FAQ chat (regex FAQ in app.js), prompt chips, clear chat, typewriter effect
- Token panel: project-supplied mint, copy button + toast, Solscan link
- Read-only DexScreener snapshot (client fetch, highest-liquidity Solana pair), refresh button
- Art Vault roadmap (no sale/mint active), GitHub CTA
- PWA: manifest, network-first service worker (cache apegrv-shell-v2), install button via beforeinstallprompt
## Notes
- Previous breakage: styles.css had been wiped in last commit; no preview server existed.
- worker/ (Cloudflare OpenAI proxy) is kept but not used; user chose offline FAQ only.
