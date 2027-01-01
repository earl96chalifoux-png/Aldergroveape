import { Link } from "wouter";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { AppShell } from "@/components/app-shell";

export default function PrivacyPage() {
  return (
    <AppShell>
      <main className="privacy-page" data-testid="page-privacy">
        <Link href="/community" className="privacy-back" data-testid="link-privacy-back">
          <ArrowLeft size={15} /> Back to the community room
        </Link>
        <header className="privacy-heading">
          <span className="privacy-mark"><ShieldCheck size={22} /></span>
          <p className="eyebrow">APEGRV · DATA PRACTICES</p>
          <h1>Privacy,<br /><em>plainly stated.</em></h1>
          <p>This prototype limits the data it stores. This page describes current app behavior; it is not a legal compliance certification.</p>
        </header>

        <div className="privacy-sections">
          <section className="privacy-section">
            <p className="eyebrow">01 / PUBLIC POSTS</p>
            <h2>Community notes are public.</h2>
            <p>Anyone can read community messages. If you post, the app stores your chosen public alias, message, timestamp, and a private Clerk account ID so the app can let you remove your own post. Posts stay stored until you or the project owner removes them.</p>
            <p>Do not post your real name, contact details, precise location, financial information, seed phrase, private key, or anything you would not want publicly visible.</p>
          </section>

          <section className="privacy-section">
            <p className="eyebrow">02 / OWNER GUIDE</p>
            <h2>Private transcript stays temporary.</h2>
            <p>The owner-only room uses a local project FAQ. Messages are sent to this app's API to get a response, the transcript stays in the current page memory, and the app does not save its text. The app records only a daily count of owner-guide requests.</p>
            <p>No hosted AI provider is connected. This guide is not a direct conversation with Replit Agent.</p>
          </section>

          <section className="privacy-section">
            <p className="eyebrow">03 / USAGE COUNTS</p>
            <h2>Daily totals, not visitor profiles.</h2>
            <p>The Commander view counts app opens, community-room opens, public posts, owner-guide requests, payment confirmations, payment failures, market quote requests, and market simulations by day. Those rows contain totals only: no unique-visitor IDs, IP addresses, device IDs, page paths, wallet addresses, individual wallet activity, quote inputs or results, or message text. Aggregates currently have no automatic expiry.</p>
          </section>

          <section className="privacy-section">
            <p className="eyebrow">04 / READ-ONLY MARKET QUOTES</p>
            <h2>Quote fields go to Jupiter.</h2>
            <p>When you request a SOL/USDC quote, the selected token pair, decimal-string amount, and slippage setting are sent through this app to Jupiter. No wallet address is sent. Individual quote inputs and results are not stored by APEGRV; the Commander view shows only daily aggregate quote-request and simulation counters.</p>
            <p>A quote is a time-limited, non-executable reference. APEGRV charges no fee in this preview. A local simulation records only its daily aggregate count and quote timestamp in the current page session; no transaction is built, signed, or sent.</p>
          </section>

          <section className="privacy-section">
            <p className="eyebrow">05 / MEMBER PROFILE & WALLETS</p>
            <h2>You control what your profile reveals.</h2>
            <p>The member space stores your chosen handle and display name, verified wallet address, network, verification time, and visibility preference. Wallet addresses are hidden publicly by default; only an address you opt in to show appears on your public profile. Wallet proof asks for one ownership-message signature and does not provide custody or wallet control.</p>
            <p>A wallet signature proves control of an address, not a person's identity. No KYC provider is connected, and the app never requests a seed phrase, private key, token approval, or delegated wallet authority.</p>
            <p>For membership verification, the app retains the quote, transaction signature, payer and receiver addresses, exact lamport amount, status, and timestamps. These records are used to verify one finalized SOL transfer, prevent replay, and grant 30 days of membership. They currently have no automatic expiry. The app does not monitor unrelated wallet activity; Commander shows daily payment totals only.</p>
            <p>The quoted membership amount is US$9.99 equivalent in SOL. The wallet's estimated network fee is separate and shown before signing. The receiver is a regular wallet address, not a deployed payment contract. This preview uses devnet test SOL, which has no monetary value; mainnet checkout requires explicit production configuration and has not been enabled here.</p>
          </section>

          <section className="privacy-section">
            <p className="eyebrow">06 / SIGN-IN & OPERATIONS</p>
            <h2>Authentication has its own provider.</h2>
            <p>Clerk handles account sign-in and may process account information needed for authentication. The app does not store email addresses in its project database. It stores the Clerk account ID with a public post and uses the account ID for temporary owner-passphrase rate limits; expired counters are cleared when Commander access is checked.</p>
            <p>Replit and Clerk may process connection or authentication data under their own service policies. The app's request logs include method, path, and response status, not request bodies. Clerk's development SDK may collect telemetry in development.</p>
          </section>

          <section className="privacy-section">
            <p className="eyebrow">07 / CONTROLS & LIMITS</p>
            <h2>Human control stays with the owner.</h2>
            <p>Authors can remove their own public messages, and the owner can moderate any post. The owner guide cannot publish announcements, deploy changes, change access, connect a wallet, mint tokens or NFTs, or move funds. A member must approve each SOL transfer in their own wallet; the app does not take temporary control.</p>
            <p>Current public areas are not gated by membership, and no paid-service benefits are defined here. This prototype does not provide account export or account deletion controls. Review the project's actual legal, privacy, and payment obligations before public launch; this page does not guarantee compliance.</p>
          </section>
        </div>
      </main>
    </AppShell>
  );
}
