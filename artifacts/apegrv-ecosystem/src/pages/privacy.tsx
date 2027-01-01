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
            <p>The Commander view counts app opens, community-room opens, public posts, and owner-guide requests by day. Those rows contain totals only: no unique-visitor IDs, IP addresses, device IDs, page paths, wallet data, or message text. Aggregates currently have no automatic expiry.</p>
          </section>

          <section className="privacy-section">
            <p className="eyebrow">04 / SIGN-IN & OPERATIONS</p>
            <h2>Authentication has its own provider.</h2>
            <p>Clerk handles account sign-in and may process account information needed for authentication. The app does not store email addresses in its project database. It stores the Clerk account ID with a public post and uses the account ID for temporary owner-passphrase rate limits; expired counters are cleared when Commander access is checked.</p>
            <p>Replit and Clerk may process connection or authentication data under their own service policies. The app's request logs include method, path, and response status, not request bodies. Clerk's development SDK may collect telemetry in development.</p>
          </section>

          <section className="privacy-section">
            <p className="eyebrow">05 / CONTROLS & LIMITS</p>
            <h2>Human control stays with the owner.</h2>
            <p>Authors can remove their own public messages, and the owner can moderate any post. The owner guide cannot publish announcements, deploy changes, change access, connect a wallet, make purchases, mint tokens or NFTs, or move funds.</p>
            <p>This prototype does not provide account export or account deletion controls. Review the project's actual legal and privacy obligations before public launch; this page does not guarantee compliance.</p>
          </section>
        </div>
      </main>
    </AppShell>
  );
}
