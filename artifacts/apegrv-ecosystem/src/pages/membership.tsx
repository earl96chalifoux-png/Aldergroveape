import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useAuth } from '@clerk/react';
import { useQueryClient } from '@tanstack/react-query';
import { Link } from 'wouter';
import type { Transaction } from '@solana/web3.js';
import {
  Check, ChevronRight, Clock3, Copy, ExternalLink, Eye, EyeOff, KeyRound, LoaderCircle,
  LockKeyhole, ShieldCheck, Trash2, WalletCards, Snowflake,
} from 'lucide-react';
import {
  getGetMyMemberProfileQueryKey, getGetMyMembershipQueryKey, getGetSolPaymentStatusQueryKey,
  useCreateSolPaymentQuote, useCreateWalletChallenge, useDeleteMemberWallet,
  useGetMyMemberProfile, useGetMyMembership, useGetSolPaymentConfig, useGetSolPaymentStatus,
  useSubmitSolPayment, useUpdateMemberWallet, useUpsertMyMemberProfile, useVerifyWalletChallenge,
} from '@workspace/api-client-react';
import type { MemberWallet, SolPaymentQuote, WalletChain } from '@workspace/api-client-react';
import { AppShell } from '@/components/app-shell';

type Eip1193 = {
  request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
};
type SolanaWallet = {
  publicKey?: { toBase58: () => string };
  connect: () => Promise<{ publicKey?: { toBase58: () => string } }>;
  signMessage?: (message: Uint8Array) => Promise<{ signature: Uint8Array }>;
  signTransaction?: (transaction: Transaction) => Promise<Transaction>;
};
declare global {
  interface Window {
    solana?: SolanaWallet;
    solflare?: SolanaWallet;
    phantom?: { solana?: SolanaWallet };
    ethereum?: Eip1193;
  }
}

const CHAINS: { id: WalletChain; label: string; network: string }[] = [
  { id: 'solana', label: 'Solana', network: 'SOLANA' },
  { id: 'ethereum', label: 'Ethereum', network: 'ETHEREUM' },
  { id: 'base', label: 'Base', network: 'BASE' },
  { id: 'polygon', label: 'Polygon', network: 'POLYGON' },
];
const CHAIN_IDS: Record<'ethereum' | 'base' | 'polygon', string> = {
  ethereum: '0x1', base: '0x2105', polygon: '0x89',
};

function encodeBase64(bytes: Uint8Array) {
  let binary = '';
  bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
  return btoa(binary);
}
function shortAddress(value: string) {
  return value.length > 18 ? `${value.slice(0, 8)}…${value.slice(-7)}` : value;
}
function formatDate(value?: string | null) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : new Intl.DateTimeFormat('en-CA', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

export default function MembershipPage() {
  const { isLoaded, isSignedIn } = useAuth();
  const client = useQueryClient();
  const profileQuery = useGetMyMemberProfile({ query: { queryKey: getGetMyMemberProfileQueryKey(), enabled: isLoaded && !!isSignedIn } });
  const memberQuery = useGetMyMembership({ query: { queryKey: getGetMyMembershipQueryKey(), enabled: isLoaded && !!isSignedIn } });
  const configQuery = useGetSolPaymentConfig();
  const saveProfile = useUpsertMyMemberProfile();
  const createChallenge = useCreateWalletChallenge();
  const verifyChallenge = useVerifyWalletChallenge();
  const updateWallet = useUpdateMemberWallet();
  const deleteWallet = useDeleteMemberWallet();
  const createQuote = useCreateSolPaymentQuote();
  const submitPayment = useSubmitSolPayment();
  const profile = profileQuery.data?.profile;
  const wallets = profileQuery.data?.wallets ?? [];
  const [handle, setHandle] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [formNotice, setFormNotice] = useState('');
  const [walletError, setWalletError] = useState('');
  const [walletBusy, setWalletBusy] = useState<WalletChain | null>(null);
  const [quote, setQuote] = useState<SolPaymentQuote | null>(null);
  const [paymentId, setPaymentId] = useState('');
  const [paymentNotice, setPaymentNotice] = useState('');
  const [copied, setCopied] = useState(false);
  const [clockNow, setClockNow] = useState(Date.now());
  const paymentStatusQuery = useGetSolPaymentStatus(paymentId, {
    query: {
      queryKey: getGetSolPaymentStatusQueryKey(paymentId),
      enabled: Boolean(paymentId),
      refetchInterval: (query) => query.state.data?.status === 'pending' ? 2200 : false,
    },
  });

  useEffect(() => {
    if (!profile) return;
    setHandle(profile.handle);
    setDisplayName(profile.displayName);
  }, [profile?.handle, profile?.displayName]);

  useEffect(() => {
    if (paymentStatusQuery.data?.status === 'confirmed') {
      void client.invalidateQueries({ queryKey: getGetMyMembershipQueryKey() });
      void client.invalidateQueries({ queryKey: getGetMyMemberProfileQueryKey() });
    }
  }, [paymentStatusQuery.data?.status, client]);

  useEffect(() => {
    const interval = window.setInterval(() => setClockNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, []);

  const solWallet = useMemo(() => wallets.find((wallet) => wallet.chain === 'solana'), [wallets]);
  const membership = memberQuery.data ?? profileQuery.data?.membership;
  const config = configQuery.data;
  const quoteExpired = Boolean(quote && new Date(quote.expiresAt).getTime() <= clockNow);
  const status = paymentStatusQuery.data;

  async function saveAlias(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormNotice('');
    saveProfile.mutate({ data: { handle: handle.trim().toLowerCase(), displayName: displayName.trim() } }, {
      onSuccess: async () => {
        setFormNotice('Your public alias is saved.');
        await client.invalidateQueries({ queryKey: getGetMyMemberProfileQueryKey() });
      },
      onError: () => setFormNotice('Could not save this alias. Check the handle format and try again.'),
    });
  }

  async function linkWallet(chain: WalletChain) {
    setWalletError('');
    setWalletBusy(chain);
    try {
      let address = '';
      let signMessage: (message: string) => Promise<string>;
      if (chain === 'solana') {
        const provider = window.phantom?.solana ?? window.solflare ?? window.solana;
        if (!provider) throw new Error('No compatible Solana wallet was found in this browser.');
        const connected = await provider.connect();
        address = connected.publicKey?.toBase58() || provider.publicKey?.toBase58() || '';
        if (!address || !provider.signMessage) throw new Error('This Solana wallet cannot sign an ownership message.');
        signMessage = async (message) => encodeBase64((await provider.signMessage!(new TextEncoder().encode(message))).signature);
      } else {
        const provider = window.ethereum;
        if (!provider) throw new Error('No compatible EVM wallet was found in this browser.');
        const accounts = await provider.request({ method: 'eth_requestAccounts' }) as string[];
        address = accounts?.[0] ?? '';
        if (!address) throw new Error('The wallet did not return an address.');
        const chainId = await provider.request({ method: 'eth_chainId' }) as string;
        if (chainId?.toLowerCase() !== CHAIN_IDS[chain]) throw new Error(`Switch your wallet to ${chain === 'base' ? 'Base' : chain === 'polygon' ? 'Polygon' : 'Ethereum'} before linking. The app will not switch networks for you.`);
        signMessage = async (message) => {
          const messageHex = `0x${Array.from(new TextEncoder().encode(message), (byte) => byte.toString(16).padStart(2, '0')).join('')}`;
          return await provider.request({ method: 'personal_sign', params: [messageHex, address] }) as string;
        };
      }
      const challenge = await createChallenge.mutateAsync({ data: { chain, address } });
      const signature = await signMessage(challenge.message);
      await verifyChallenge.mutateAsync({ challengeId: challenge.id, data: { signature } });
      await client.invalidateQueries({ queryKey: getGetMyMemberProfileQueryKey() });
    } catch (error) {
      setWalletError(error instanceof Error ? error.message : 'Wallet verification did not complete. No wallet access was granted.');
    } finally {
      setWalletBusy(null);
    }
  }

  function toggleVisibility(wallet: MemberWallet) {
    updateWallet.mutate({ walletId: wallet.id, data: { publicVisible: !wallet.publicVisible } }, {
      onSuccess: () => void client.invalidateQueries({ queryKey: getGetMyMemberProfileQueryKey() }),
      onError: () => setWalletError('Visibility could not be updated. Try again.'),
    });
  }
  function removeWallet(wallet: MemberWallet) {
    if (!window.confirm(`Unlink the ${wallet.chain} wallet ${shortAddress(wallet.address)}?`)) return;
    deleteWallet.mutate({ walletId: wallet.id }, {
      onSuccess: () => void client.invalidateQueries({ queryKey: getGetMyMemberProfileQueryKey() }),
      onError: () => setWalletError('This wallet could not be unlinked. Try again.'),
    });
  }

  function prepareQuote() {
    setPaymentNotice('');
    if (!solWallet) { setPaymentNotice('Link and verify a Solana wallet before requesting a quote.'); return; }
    if (!config?.enabled) { setPaymentNotice('SOL membership payments are currently unavailable.'); return; }
    if (import.meta.env.DEV && config.network !== 'devnet') { setPaymentNotice('This preview is restricted to Solana devnet. No mainnet payment will be sent.'); return; }
    createQuote.mutate({ data: { payerAddress: solWallet.address } }, {
      onSuccess: (result) => { setQuote(result); setPaymentId(''); },
      onError: () => setPaymentNotice('Could not prepare a quote. No payment was sent. Please retry.'),
    });
  }

  async function payQuote() {
    const provider = window.phantom?.solana ?? window.solflare ?? window.solana;
    if (!quote || quoteExpired || !config || !provider?.signTransaction) {
      setPaymentNotice('The quote expired or this Solana wallet cannot send transactions. Prepare a fresh quote.');
      return;
    }
    if (config.network !== quote.network || (import.meta.env.DEV && config.network !== 'devnet')) {
      setPaymentNotice('This preview is restricted to Solana devnet. Nothing was sent.');
      return;
    }
    setPaymentNotice('');
    try {
      const [{ Connection, PublicKey, SystemProgram, Transaction, TransactionInstruction, clusterApiUrl }, { Buffer }] = await Promise.all([
        import('@solana/web3.js'),
        import('buffer'),
      ]);
      const activeAddress =
        provider.publicKey?.toBase58() ??
        (await provider.connect()).publicKey?.toBase58();
      if (activeAddress !== quote.payerAddress) {
        throw new Error('The connected wallet does not match the wallet on this quote.');
      }
      const transaction = new Transaction();
      transaction.feePayer = new PublicKey(quote.payerAddress);
      transaction.recentBlockhash = quote.blockhash;
      transaction.add(
        SystemProgram.transfer({
          fromPubkey: new PublicKey(quote.payerAddress),
          toPubkey: new PublicKey(quote.receiverAddress),
          lamports: Number(BigInt(quote.amountLamports)),
        }),
        new TransactionInstruction({
          keys: [],
          programId: new PublicKey('MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr'),
          data: Buffer.from(quote.memo, 'utf8'),
        }),
      );
      const signedTransaction = await provider.signTransaction(transaction);
      const connection = new Connection(clusterApiUrl(config.network), 'confirmed');
      const sentSignature = await connection.sendRawTransaction(signedTransaction.serialize(), { preflightCommitment: 'confirmed', maxRetries: 2 });
      const submitted = await submitPayment.mutateAsync({ data: { quoteId: quote.id, signature: sentSignature } });
      setPaymentId(submitted.id);
      setPaymentNotice('Signature submitted. Waiting for the network and server confirmation.');
      await client.invalidateQueries({ queryKey: getGetSolPaymentStatusQueryKey(submitted.id) });
    } catch (error) {
      setPaymentNotice(error instanceof Error ? `Payment not submitted: ${error.message}` : 'Payment did not complete. Check wallet activity before retrying.');
    }
  }

  async function copyProfileLink() {
    if (!profile) return;
    try {
      const basePath = import.meta.env.BASE_URL.replace(/\/$/, '');
      await navigator.clipboard.writeText(`${window.location.origin}${basePath}/members/${profile.handle}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch { setCopied(false); }
  }

  if (!isLoaded) return <AppShell><main className="member-page"><div className="member-loading" data-testid="state-membership-loading"><span /><span /><span /></div></main></AppShell>;
  if (!isSignedIn) return (
    <AppShell><main className="member-page">
      <section className="member-signin" data-testid="state-membership-sign-in">
        <div className="member-art-stamp"><img src={`${import.meta.env.BASE_URL}assets/aldergrove-ape-winter-coin.webp`} alt="Aldergrove Ape winter artwork" /></div>
        <p className="eyebrow">THE MEMBER SPACE · EDMONTON, AB</p><h1>Your alias.<br /><em>Your keys.</em></h1>
        <p>Sign in to set up a public name, prove wallet ownership with a single message signature, and view your membership state.</p>
        <Link href="/sign-in" className="gold-button" data-testid="link-membership-sign-in">Sign in to continue <ChevronRight size={15} /></Link>
      </section>
    </main></AppShell>
  );

  return (
    <AppShell>
      <main className="member-page">
        <section className="member-hero">
          <div className="member-hero-copy">
            <p className="eyebrow"><Snowflake size={14} /> MEMBER SPACE / YEG</p>
            <h1>Find your<br /><em>place in the troop.</em></h1>
            <p>Choose how you show up. Wallet proof is one ownership message, never custody.</p>
          </div>
          <div className="member-hero-art"><img src={`${import.meta.env.BASE_URL}assets/aldergrove-ape-winter-coin.webp`} alt="Aldergrove Ape winter coin artwork" /></div>
          <div className="member-hero-index">APEGRV<br />ALBERTA / CA</div>
        </section>

        <div className="member-content">
          <section className="membership-status-panel" data-testid="panel-membership-state">
            <div className="membership-status-mark"><ShieldCheck size={22} /></div>
            <div className="membership-status-copy">
              <p className="eyebrow">30-DAY MEMBERSHIP STATE</p>
              {memberQuery.isLoading ? <div className="status-skeleton" aria-label="Loading membership state" data-testid="state-membership-status-loading"><span /></div> :
                memberQuery.isError ? <p className="member-state-error" role="alert" data-testid="state-membership-status-error">Membership status is unavailable. <button type="button" onClick={() => void memberQuery.refetch()} data-testid="button-retry-membership">Retry</button></p> :
                  <><h2 data-testid="status-membership-active">{membership?.active ? 'Active' : 'Not active'}</h2><p>{membership?.active ? `Current through ${formatDate(membership.expiresAt)}` : 'No active 30-day membership is recorded.'}</p></>}
            </div>
            <div className={`membership-status-pill${membership?.active ? ' active' : ''}`} data-testid="badge-membership-state">
              <span />{membership?.active ? 'IN SEASON' : 'OPEN'}
            </div>
          </section>

          <div className="member-columns">
            <div className="member-main-column">
              <section className="member-card alias-card">
                <div className="member-card-heading"><span className="member-card-number">01</span><div><p className="eyebrow">PUBLIC IDENTITY</p><h2>Set your alias</h2></div></div>
                <p className="member-card-intro">Your handle powers your profile link. Keep it recognizable, keep it yours.</p>
                {profileQuery.isLoading ? <div className="member-form-skeleton" data-testid="state-profile-loading"><span /><span /></div> : profileQuery.isError ? (
                  <div className="member-inline-error" role="alert" data-testid="state-profile-error">We could not load your profile. <button type="button" onClick={() => void profileQuery.refetch()} data-testid="button-retry-member-profile">Try again</button></div>
                ) : (
                  <form onSubmit={(event) => void saveAlias(event)} className="alias-form">
                    <label htmlFor="member-handle">Public handle</label>
                    <div className="handle-input-wrap"><span>@</span><input id="member-handle" value={handle} onChange={(event) => setHandle(event.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, ''))} minLength={3} maxLength={24} pattern="[a-z0-9][a-z0-9_-]*[a-z0-9]" required placeholder="winterape" data-testid="input-member-handle" /></div>
                    <small>3–24 characters · lowercase letters, numbers, underscore or hyphen</small>
                    <label htmlFor="member-display-name">Display name</label>
                    <input id="member-display-name" value={displayName} onChange={(event) => setDisplayName(event.target.value)} minLength={2} maxLength={32} required placeholder="Name the troop knows you by" data-testid="input-member-display-name" />
                    <div className="alias-form-foot">
                      <span>{profile ? 'Changes update your public member profile.' : 'Your profile is not public until you save it.'}</span>
                      <button type="submit" className="gold-button" disabled={saveProfile.isPending || handle.length < 3 || displayName.trim().length < 2} data-testid="button-save-member-profile">{saveProfile.isPending ? 'Saving…' : profile ? 'Save changes' : 'Create profile'} <Check size={14} /></button>
                    </div>
                    {formNotice && <p className={`member-inline-status${formNotice.startsWith('Could') ? ' error' : ''}`} role="status" data-testid="status-member-profile-save">{formNotice}</p>}
                    {profile && <div className="profile-link-row"><Link href={`/members/${profile.handle}`} data-testid="link-public-member-profile">View public profile <ExternalLink size={13} /></Link><button type="button" onClick={() => void copyProfileLink()} data-testid="button-copy-member-profile"><Copy size={13} />{copied ? 'Copied' : 'Copy link'}</button></div>}
                  </form>
                )}
              </section>

              <section className="member-card wallet-card">
                <div className="member-card-heading"><span className="member-card-number">02</span><div><p className="eyebrow">OWNERSHIP PROOF</p><h2>Link a wallet</h2></div></div>
                <p className="member-card-intro">One verified address per network. Signing proves you control the address; it does not grant APEGRV control.</p>
                <div className="wallet-safety-note"><LockKeyhole size={16} /><span>Only one ownership-message signature. Never enter a seed phrase or private key here.</span></div>
                <div className="wallet-list">
                  {CHAINS.map((chain) => {
                    const wallet = wallets.find((item) => item.chain === chain.id);
                    return <article className="wallet-row" key={chain.id} data-testid={`wallet-row-${chain.id}`}>
                      <div className="wallet-network-mark">{chain.id === 'solana' ? 'S' : chain.id.slice(0, 1).toUpperCase()}</div>
                      <div className="wallet-info"><strong>{chain.label}</strong>{wallet ? <><code data-testid={`text-wallet-address-${chain.id}`}>{shortAddress(wallet.address)}</code><small>Verified {formatDate(wallet.verifiedAt)}</small></> : <small>Not linked</small>}</div>
                      {wallet ? <div className="wallet-controls">
                        <button type="button" className={`visibility-toggle${wallet.publicVisible ? ' visible' : ''}`} onClick={() => toggleVisibility(wallet)} disabled={updateWallet.isPending} aria-label={`${wallet.publicVisible ? 'Hide' : 'Show'} ${chain.label} address publicly`} data-testid={`button-wallet-visibility-${chain.id}`}>
                          {wallet.publicVisible ? <><Eye size={14} /> Public</> : <><EyeOff size={14} /> Hidden</>}
                        </button>
                        <button type="button" className="wallet-remove" onClick={() => removeWallet(wallet)} disabled={deleteWallet.isPending} aria-label={`Unlink ${chain.label} wallet`} data-testid={`button-wallet-remove-${chain.id}`}><Trash2 size={15} /></button>
                      </div> : <button type="button" className="wallet-link-button" onClick={() => void linkWallet(chain.id)} disabled={walletBusy !== null} data-testid={`button-wallet-link-${chain.id}`}>{walletBusy === chain.id ? <LoaderCircle size={14} className="spin-icon" /> : <WalletCards size={14} />}{walletBusy === chain.id ? 'Verifying…' : 'Link wallet'}</button>}
                    </article>;
                  })}
                </div>
                {walletError && <p className="member-inline-status error" role="alert" data-testid="status-wallet-action">{walletError}</p>}
                <p className="wallet-visibility-foot">Addresses start hidden. Only addresses you mark public appear on your member profile.</p>
              </section>
            </div>

            <aside className="member-side-column">
              <section className="member-card payment-card">
                <div className="member-card-heading"><span className="member-card-number">03</span><div><p className="eyebrow">SOL MEMBERSHIP</p><h2>30 days, plainly.</h2></div></div>
                <div className="price-line"><span>$9.99</span><small>USD equivalent<br />one-time payment</small></div>
                <p className="payment-description">A 30-day membership state, priced in USD and paid in SOL. Membership becomes active only after server verification and finalization.</p>
                {configQuery.isLoading ? <div className="payment-config-skeleton" data-testid="state-payment-config-loading"><span /></div> : configQuery.isError ? <div className="member-inline-error" role="alert" data-testid="state-payment-config-error">Payment configuration is unavailable. <button type="button" onClick={() => void configQuery.refetch()} data-testid="button-retry-payment-config">Retry</button></div> :
                  <div className={`payment-config-note${!config?.enabled ? ' disabled' : ''}`} data-testid="status-payment-config">
                    <span className="config-dot" /><span>{config?.enabled ? `Payments enabled · ${config.network === 'devnet' ? 'Solana devnet' : 'Mainnet configuration'}` : 'Payments currently disabled'}</span>
                  </div>}
                {!config?.enabled && <p className="payment-disabled-note">Payment is unavailable while the service is disabled. No funds can be sent.</p>}
                {config?.network === 'devnet' && config.enabled && <p className="payment-disabled-note" data-testid="status-devnet-test-only">Devnet preview only. Devnet SOL has no monetary value; this does not charge real funds.</p>}
                {config?.network === 'mainnet-beta' && config.enabled && <p className="payment-disabled-note" data-testid={import.meta.env.DEV ? 'status-mainnet-blocked' : 'status-mainnet-warning'}>{import.meta.env.DEV ? 'This preview is restricted to devnet. Mainnet payment is blocked here.' : 'Mainnet sends actual SOL. Verify the recipient and exact amount; on-chain transfers cannot be reversed.'}</p>}
                <button type="button" className="gold-button payment-quote-button" onClick={prepareQuote} disabled={!config?.enabled || (import.meta.env.DEV && config.network !== 'devnet') || !solWallet || createQuote.isPending} data-testid="button-prepare-sol-quote">
                  {createQuote.isPending ? 'Preparing quote…' : 'Request payment quote'} <ChevronRight size={15} />
                </button>
                {!solWallet && <p className="payment-prerequisite">Link a verified Solana wallet first.</p>}
                {quote && <div className="payment-quote" data-testid="panel-payment-quote">
                  <div className="quote-topline"><span>QUOTE / {quote.network}</span><span className={quoteExpired ? 'quote-expired' : ''}><Clock3 size={12} />{quoteExpired ? 'Expired' : '5 min max'}</span></div>
                  <dl>
                    <div><dt>Network</dt><dd>{quote.network === 'devnet' ? 'Solana devnet' : 'Solana mainnet'}</dd></div>
                    <div><dt>Receiver</dt><dd className="quote-address" data-testid="text-quote-receiver">{quote.receiverAddress}</dd></div>
                    <div><dt>Exact amount</dt><dd data-testid="text-quote-amount">{quote.amountSol} SOL</dd></div>
                    <div><dt>Estimated network fee</dt><dd>{(Number(quote.feeLamports) / 1_000_000_000).toFixed(6)} SOL</dd></div>
                    <div><dt>Quoted SOL price</dt><dd>{quote.solUsd} USD / SOL</dd></div>
                    <div><dt>Price source</dt><dd>{quote.priceSource}</dd></div>
                    <div><dt>Quote expires</dt><dd>{formatDate(quote.expiresAt)}</dd></div>
                  </dl>
                  <div className="quote-total"><span>Membership</span><strong>$9.99 USD equivalent</strong></div>
                  <p className="quote-caution">Review the network, receiver, amount and fee before continuing. Your wallet will ask once to sign a transfer with this quote memo. The app cannot move funds otherwise.</p>
                   <button type="button" className="gold-button payment-sign-button" onClick={() => void payQuote()} disabled={quoteExpired || submitPayment.isPending || !config?.enabled || config.network !== quote.network || (import.meta.env.DEV && quote.network !== 'devnet')} data-testid="button-sign-sol-payment">{submitPayment.isPending ? 'Waiting for wallet…' : quote.network === 'devnet' ? 'Sign and send devnet test transfer' : 'Sign and send this payment'} <ChevronRight size={14} /></button>
                </div>}
                {paymentNotice && <p className="member-inline-status" role="status" data-testid="status-payment-submit">{paymentNotice}</p>}
                {paymentId && <div className={`payment-result payment-${status?.status ?? 'pending'}`} role="status" data-testid="status-payment-result">
                  <span className="payment-result-mark">{status?.status === 'confirmed' ? <Check size={16} /> : <Clock3 size={16} />}</span>
                  <div><strong>{status?.status === 'confirmed' ? 'Payment finalized' : status?.status === 'failed' ? 'Payment failed' : status?.status === 'expired' ? 'Quote expired' : 'Confirmation pending'}</strong><p>{status?.message || (status?.status === 'confirmed' ? `Confirmed ${formatDate(status.confirmedAt)}. Membership status is refreshing.` : 'The server is checking the signed transaction. You can leave this page safely.')}</p></div>
                  {(status?.status === 'failed' || status?.status === 'expired') && <button type="button" onClick={prepareQuote} data-testid="button-retry-payment">New quote</button>}
                </div>}
                {paymentStatusQuery.isError && paymentId && <p className="member-inline-status error" role="alert" data-testid="status-payment-poll-error">Could not refresh the payment status. <button type="button" onClick={() => void paymentStatusQuery.refetch()} data-testid="button-refresh-payment-status">Retry check</button></p>}
              </section>
              <div className="member-privacy-card"><ShieldCheck size={17} /><p><strong>Visibility is yours.</strong><br />Wallets stay hidden unless you opt in. Membership state is reusable across the public areas; public access is not gated.</p></div>
              <div className="member-side-note"><span>APEGRV /  Edmonton</span><span>01—30 DAYS</span></div>
            </aside>
          </div>
        </div>
      </main>
    </AppShell>
  );
}
