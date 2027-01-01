import { Link, useParams } from 'wouter';
import { useGetPublicMemberProfile, getGetPublicMemberProfileQueryKey } from '@workspace/api-client-react';
import { ArrowLeft, ExternalLink, ShieldCheck, Snowflake, WalletCards } from 'lucide-react';
import { AppShell } from '@/components/app-shell';

const CHAIN_LABEL: Record<string, string> = {
  solana: 'Solana', ethereum: 'Ethereum', base: 'Base', polygon: 'Polygon',
};

export default function PublicMemberPage() {
  const params = useParams<{ handle: string }>();
  const handle = params.handle ?? '';
  const profileQuery = useGetPublicMemberProfile(handle, {
    query: { queryKey: getGetPublicMemberProfileQueryKey(handle), enabled: Boolean(handle) },
  });
  const profile = profileQuery.data;

  return (
    <AppShell>
      <main className="public-member-page">
        <div className="public-profile-backdrop">
          <div className="public-profile-banner">
            <div className="profile-banner-copy">
              <p className="eyebrow"><Snowflake size={14} /> PUBLIC MEMBER / ALDERGROVE APE</p>
              <h1>A place in<br /><em>the winter troop.</em></h1>
              <p>Community names are chosen by members. Wallet visibility stays in their hands.</p>
            </div>
            <div className="profile-banner-art"><img src={`${import.meta.env.BASE_URL}assets/aldergrove-snowy-community.webp`} alt="Snowy Edmonton community artwork" /></div>
          </div>
        </div>
        <section className="public-profile-content">
          <Link href="/membership" className="profile-back-link" data-testid="link-profile-back"><ArrowLeft size={14} /> Member space</Link>
          {profileQuery.isLoading ? (
            <div className="public-profile-skeleton" data-testid="state-public-profile-loading"><span /><span /><span /></div>
          ) : profileQuery.isError || !profile ? (
            <div className="public-profile-state" role="alert" data-testid="state-public-profile-error">
              <span className="profile-state-icon"><ShieldCheck size={21} /></span>
              <p className="eyebrow">PROFILE NOT FOUND</p>
              <h2>This trail ends here.</h2>
              <p>That member profile could not be loaded. Handles are public, but a member may change their alias at any time.</p>
              <button type="button" onClick={() => void profileQuery.refetch()} data-testid="button-retry-public-profile">Try again</button>
            </div>
          ) : (
            <article className="public-profile-card" data-testid="card-public-member-profile">
              <div className="public-profile-topline"><span>APEGRV / MEMBER PROFILE</span><span>YEG · AB</span></div>
              <div className="public-profile-identity">
                <div className="public-profile-avatar" aria-hidden="true">{profile.displayName.slice(0, 1).toUpperCase()}</div>
                <div><p className="eyebrow">COMMUNITY MEMBER</p><h2 data-testid="text-public-member-name">{profile.displayName}</h2><p className="public-handle" data-testid="text-public-member-handle">@{profile.handle}</p></div>
              </div>
              <div className="public-wallets">
                <div className="public-wallets-heading"><div><p className="eyebrow">OPTED-IN ADDRESSES</p><h3>Wallets shared publicly</h3></div><WalletCards size={19} /></div>
                {profile.wallets.length ? profile.wallets.map((wallet, index) => (
                  <div className="public-wallet-row" key={`${wallet.chain}-${wallet.address}`} data-testid={`public-wallet-${wallet.chain}-${index}`}>
                    <span className={`public-chain-mark chain-${wallet.chain}`}>{wallet.chain.slice(0, 1).toUpperCase()}</span>
                    <div><strong>{CHAIN_LABEL[wallet.chain] ?? wallet.chain}</strong><code data-testid={`text-public-wallet-address-${wallet.chain}`}>{wallet.address}</code></div>
                    <a href={`${wallet.chain === 'solana' ? 'https://solscan.io/account/' : wallet.chain === 'base' ? 'https://basescan.org/address/' : wallet.chain === 'polygon' ? 'https://polygonscan.com/address/' : 'https://etherscan.io/address/'}${encodeURIComponent(wallet.address)}`} target="_blank" rel="noopener noreferrer" aria-label={`View ${CHAIN_LABEL[wallet.chain] ?? wallet.chain} address in explorer`} data-testid={`link-public-wallet-explorer-${wallet.chain}`}><ExternalLink size={14} /></a>
                  </div>
                )) : (
                  <div className="public-wallet-empty" data-testid="state-public-wallets-empty"><span className="empty-wallet-symbol"><ShieldCheck size={18} /></span><p>No wallet addresses have been shared publicly.</p><small>Only addresses the member opted in to display appear here.</small></div>
                )}
              </div>
              <div className="public-profile-foot"><ShieldCheck size={15} /><span>Wallet addresses are displayed only when the member has made them public.</span></div>
            </article>
          )}
          <Link href="/community" className="public-profile-community-link" data-testid="link-profile-community">Visit the community room <ExternalLink size={14} /></Link>
        </section>
      </main>
    </AppShell>
  );
}
