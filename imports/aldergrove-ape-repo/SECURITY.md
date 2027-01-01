# Security policy

## Reporting a vulnerability
Do not publish exploit details, credentials, wallet secrets, or personal data in an issue.
Report suspected vulnerabilities privately through GitHub's private vulnerability reporting
feature when enabled for this repository. Include affected paths, impact, and safe
reproduction steps. Do not test against systems you do not own or have permission to test.

## Security controls
- GitHub Actions runs CodeQL, secret scanning, and Trivy filesystem/configuration scans
  on pushes, pull requests, and a daily schedule.
- Keep dependencies and GitHub Actions updated. Review all scan findings before release.
- Store API credentials only in the hosting provider's encrypted secret store.
- Never commit .env files, API keys, seed phrases, private keys, or wallet recovery material.
- Use least-privilege tokens and read-only credentials wherever possible.
- Require human review for production deployments and all changes affecting payments,
  wallet integrations, NFT minting, treasury policy, access control, or authentication.
- Verify payment transactions server-side against the expected network, recipient,
  asset mint, amount, reference, and finalized/confirmed status before fulfillment.

## AI operating boundary
APE AI may monitor public/read-only project data, summarize alerts, draft content, and
prepare proposed code changes. It must not hold signing keys, sign transactions, move
funds, change mint supply/pricing, issue refunds, alter access controls, or deploy
sensitive production changes autonomously. Those actions require explicit human approval.
