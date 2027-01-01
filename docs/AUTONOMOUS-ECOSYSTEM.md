# APEGRV supervised autonomous ecosystem

## Mission and limits
APE AI should reduce operator workload and improve project transparency, community service and creative output. It must not promise or attempt to manipulate token price, manufacture volume, wash trade, coordinate pumps, mislead buyers, fabricate partnerships, or guarantee returns.

## Agent capability tiers

### Tier 0 — autonomous, read-only
- Read public market/on-chain sources and record source URLs and timestamps.
- Produce daily/weekly market and ecosystem health reports.
- Monitor official configured channels and classify FAQs, spam, abuse and urgent issues.
- Maintain a project knowledge base with source and last-reviewed date.
- Draft social posts, art briefs, release notes, FAQ updates and community responses.
- Detect suspicious links and warn moderators; never accuse a wallet/user without evidence.

### Tier 1 — autonomous drafts, human publication
- Queue campaign content and moderation actions for operator review.
- Prepare community event schedules, art-drop descriptions and support replies.
- Propose treasury allocation reports and expense summaries; cannot move funds.
- Suggest experiments based on real engagement, never fake engagement or trading activity.

### Tier 2 — explicit human approval and wallet signature
- Treasury transfers, refunds, token swaps, liquidity operations, token burns.
- NFT collection creation, mint price/supply changes, allowlist changes.
- Payment fulfillment, reward distribution, account bans and public announcements.
- Any action that spends funds, changes ownership, or has legal/financial consequences.

No model may possess a seed phrase, private key, or signing authority. Use wallet-connected user signatures or a separately secured multisig. Require simulation, clear transaction previews, allowlisted destinations, spending caps and audit logs.

## Sustainable ecosystem growth
Focus on real utility and community retention: original art, transparent product updates, events, creator collaborations, support, documentation and measurable engagement. Do not use bots, wash trading, coordinated buying, misleading scarcity, undisclosed paid promotion or guaranteed-price claims to influence market value.

## Payments
Use Solana Pay transfer requests for simple wallet-signed SOL/SPL transfers or transaction requests for complex checkout. Before activation:
1. Confirm a treasury receiving wallet controlled by the project (prefer a multisig for treasury).
2. Decide accepted assets (e.g. SOL and/or canonical USDC mint), amounts, refunds and fees.
3. Define what each payment buys: art, event access, merchandise, voluntary support, etc.
4. Generate a unique reference/order ID for each checkout.
5. Verify confirmed on-chain transaction, recipient, mint, amount, reference and confirmation status server-side before fulfillment.
6. Add idempotency, expiry, rate limits, abuse controls, refund process, accounting and Canadian tax/legal review.
7. Never trust a browser success callback or screenshot as proof of payment.

The website currently has no active checkout. Do not publish payment requests until treasury and terms are configured.

## NFT art collection
Use Metaplex Core and Core Candy Machine for a new Solana art collection. Prepare original artwork and metadata, upload assets/metadata to durable decentralized storage, create a collection, configure Candy Guard rules, then publish the verified collection and mint addresses.
- Decide edition size, traits, reveal method, mint phases, price and allowlist.
- Verify creator/update authority and royalties policy.
- Clearly state IP/license rights and whether commercial use is allowed.
- Holder perks can include gated art, community events, behind-the-scenes content and creative voting.
- NFT ownership is not equity, debt, a security entitlement, revenue share, or guaranteed yield. Do not call it a financial stake.
- Any staking/reward or revenue-linked rights require separate legal, tax, securities and smart-contract review before implementation.

## Operational architecture
- Cloudflare Worker: authenticated operator endpoints, AI proxy and scheduled read-only monitoring.
- Durable Object or database: task queue, approvals, idempotency keys, audit trail and rate-limit state.
- Cron: daily health report and alert generation; never execute transfers.
- Public frontend: dashboard, art gallery, support chat, transparent project disclosures.
- Integrations: read-only Solana RPC/indexer, market data provider, configured social APIs, storage provider and monitoring.

## Launch blockers / owner decisions
- Treasury public address and whether it is multisig.
- Accepted payment assets and pricing currency.
- NFT artwork files, edition count, collection name, IP/license terms and benefits.
- Official community/social channels and moderation policy.
- Legal review for Canadian consumer, tax, privacy, payment and crypto obligations.
