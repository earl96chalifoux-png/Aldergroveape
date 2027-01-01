import { useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '@clerk/react';
import { Link, Redirect } from 'wouter';
import {
  ArrowDownUp,
  ArrowRight,
  ExternalLink,
  Info,
  RefreshCw,
  ShieldCheck,
  Snowflake,
  Timer,
  WalletCards,
} from 'lucide-react';
import { useCreateMarketQuote, useRecordUsageEvent } from '@workspace/api-client-react';
import type { MarketQuote, MarketQuoteInput } from '@workspace/api-client-react';
import { AppShell } from '@/components/app-shell';

const PROJECT_MINT = 'EEdmpR5928RziGhdbnp9r5sKBqke1L4gkY9UuHempump';
const DEX_URL = `https://dexscreener.com/solana/${PROJECT_MINT}`;
const MINT_URL = `https://solscan.io/token/${PROJECT_MINT}`;
const QUOTE_LIMITS = { SOL: 10, USDC: 10_000 } as const;
type Asset = 'SOL' | 'USDC';
type ChangeWindow = 'm5' | 'h1' | 'h6' | 'h24';
type DexPair = {
  chainId?: string;
  baseToken?: { address?: string; symbol?: string };
  quoteToken?: { symbol?: string };
  priceUsd?: string;
  priceChange?: Partial<Record<ChangeWindow, number>>;
  liquidity?: { usd?: number };
  volume?: { h24?: number };
  dexId?: string;
  url?: string;
};
type Snapshot = {
  pair: string;
  price: string;
  changes: Record<ChangeWindow, number | null>;
  liquidity: number | null;
  volume: number | null;
  sourceUrl: string;
  fetchedAt: string;
};
type SnapshotState = 'loading' | 'ready' | 'unavailable';
type SimulationState = { status: 'complete'; quoteAt: string; minimumOutput: string; slippageBps: number } | null;
const WINDOWS: { key: ChangeWindow; label: string }[] = [
  { key: 'm5', label: '5 min' },
  { key: 'h1', label: '1 hour' },
  { key: 'h6', label: '6 hours' },
  { key: 'h24', label: '24 hours' },
];

function formatUsd(value: number | null, compact = false) {
  if (value === null || !Number.isFinite(value)) return '—';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    notation: compact ? 'compact' : 'standard',
    maximumFractionDigits: compact ? 2 : value < 0.01 ? 8 : 4,
  }).format(value);
}

function formatPercent(value: number | null) {
  return value === null ? '—' : `${value > 0 ? '+' : ''}${value.toFixed(2)}%`;
}

function readableDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Timestamp unavailable'
    : new Intl.DateTimeFormat('en-CA', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

function normalizeDecimal(value: string) {
  const clean = value.trim();
  if (clean.startsWith('.')) return `0${clean}`;
  if (clean.endsWith('.')) return clean.slice(0, -1);
  return clean;
}

function isValidDecimal(value: string, asset: Asset) {
  const decimals = asset === 'SOL' ? 9 : 6;
  const normalized = normalizeDecimal(value);
  const pattern = new RegExp(`^(?:0|[1-9]\\d*)(?:\\.\\d{1,${decimals}})?$`);
  return pattern.test(normalized) && Number.isFinite(Number(normalized)) && Number(normalized) > 0;
}

function minimumOutputAtSlippage(amount: string, asset: Asset, slippageBps: number) {
  const decimals = asset === 'SOL' ? 9 : 6;
  const [whole, fraction = ''] = amount.split('.');
  const scale = 10n ** BigInt(decimals);
  const fractionUnits = BigInt((fraction + '0'.repeat(decimals)).slice(0, decimals) || '0');
  const quotedUnits = BigInt(whole) * scale + fractionUnits;
  const minimumUnits = quotedUnits * BigInt(10_000 - slippageBps) / 10_000n;
  const wholeUnits = (minimumUnits / scale).toString();
  const remainder = (minimumUnits % scale).toString().padStart(decimals, '0').replace(/0+$/, '');
  return remainder ? `${wholeUnits}.${remainder}` : wholeUnits;
}

function shortMint(value: string) {
  return `${value.slice(0, 6)}…${value.slice(-5)}`;
}

export default function MarketPage() {
  const { isLoaded, isSignedIn } = useAuth();
  const quoteRequest = useCreateMarketQuote();
  const recordUsage = useRecordUsageEvent();
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [snapshotState, setSnapshotState] = useState<SnapshotState>('loading');
  const [inputAsset, setInputAsset] = useState<Asset>('SOL');
  const [amount, setAmount] = useState('0.25');
  const [slippageBps, setSlippageBps] = useState(50);
  const [quote, setQuote] = useState<MarketQuote | null>(null);
  const [quoteError, setQuoteError] = useState('');
  const [simulation, setSimulation] = useState<SimulationState>(null);
  const [simulationNotice, setSimulationNotice] = useState('');
  const [clock, setClock] = useState(Date.now());

  const outputAsset: Asset = inputAsset === 'SOL' ? 'USDC' : 'SOL';
  const quoteExpired = !!quote && (Number.isNaN(Date.parse(quote.expiresAt)) || clock >= Date.parse(quote.expiresAt));
  const numericAmount = Number(amount);
  const amountIsValid = isValidDecimal(amount, inputAsset) && numericAmount <= QUOTE_LIMITS[inputAsset];

  useEffect(() => {
    const timer = window.setInterval(() => setClock(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  async function refreshSnapshot() {
    setSnapshotState('loading');
    setSnapshot(null);
    try {
      const response = await fetch(`https://api.dexscreener.com/latest/dex/tokens/${PROJECT_MINT}`, {
        method: 'GET',
        headers: { accept: 'application/json' },
      });
      if (!response.ok) throw new Error(`DexScreener returned HTTP ${response.status}.`);
      const payload: { pairs?: DexPair[] | null } = await response.json();
      const matchingPairs = (payload.pairs ?? []).filter(
        (pair) => pair.chainId === 'solana' && pair.baseToken?.address === PROJECT_MINT,
      );
      if (!matchingPairs.length) throw new Error('No exact project-mint Solana pair was returned.');
      matchingPairs.sort((left, right) => (Number(right.liquidity?.usd) || 0) - (Number(left.liquidity?.usd) || 0));
      const pair = matchingPairs[0];
      const price = Number(pair.priceUsd);
      const change = (key: ChangeWindow) => {
        const value = Number(pair.priceChange?.[key]);
        return Number.isFinite(value) ? value : null;
      };
      setSnapshot({
        pair: `${pair.dexId || 'Solana'} · ${pair.baseToken?.symbol || 'project mint'}/${pair.quoteToken?.symbol || 'pair'}`,
        price: Number.isFinite(price) ? formatUsd(price) : '—',
        changes: { m5: change('m5'), h1: change('h1'), h6: change('h6'), h24: change('h24') },
        liquidity: Number.isFinite(Number(pair.liquidity?.usd)) ? Number(pair.liquidity?.usd) : null,
        volume: Number.isFinite(Number(pair.volume?.h24)) ? Number(pair.volume?.h24) : null,
        sourceUrl: typeof pair.url === 'string' && pair.url.startsWith('https://') ? pair.url : DEX_URL,
        fetchedAt: new Date().toISOString(),
      });
      setSnapshotState('ready');
    } catch (error) {
      console.warn('APEGRV market snapshot unavailable', error);
      setSnapshotState('unavailable');
      setSnapshot(null);
    }
  }

  useEffect(() => {
    void refreshSnapshot();
  }, []);

  function requestQuote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setQuoteError('');
    setSimulation(null);
    setSimulationNotice('');
    if (!amountIsValid) {
      setQuoteError(`Enter an amount above zero, up to ${QUOTE_LIMITS[inputAsset].toLocaleString()} ${inputAsset}.`);
      return;
    }
    const data: MarketQuoteInput = {
      inputAsset,
      outputAsset,
      amount: normalizeDecimal(amount),
      slippageBps,
    };
    quoteRequest.mutate({ data }, {
      onSuccess: (result) => {
        setQuote(result);
        setClock(Date.now());
      },
      onError: () => {
        setQuote(null);
        setQuoteError('Quote unavailable. Check the amount and try again. No quote details are saved by APEGRV.');
      },
    });
  }

  function runSimulation() {
    if (!quote || quoteExpired || quote.executable !== false) return;
    setSimulation({
      status: 'complete',
      quoteAt: quote.quoteAt,
      minimumOutput: minimumOutputAtSlippage(quote.outputAmount, quote.outputAsset, quote.slippageBps),
      slippageBps: quote.slippageBps,
    });
    setSimulationNotice('');
    recordUsage.mutate({ data: { event: 'market_simulation' } }, {
      onSuccess: () => setSimulationNotice('The daily aggregate count was updated.'),
      onError: () => setSimulationNotice('The local simulation completed, but its daily count could not be saved.'),
    });
  }

  const secondsRemaining = quote && !quoteExpired
    ? Math.max(0, Math.ceil((Date.parse(quote.expiresAt) - clock) / 1_000))
    : 0;

  if (!isLoaded) {
    return <AppShell><main className="market-page"><div className="market-load-shell" aria-label="Checking member access"><span /><span /><span /></div></main></AppShell>;
  }
  if (!isSignedIn) return <Redirect to="/sign-in" />;

  return (
    <AppShell>
      <main className="market-page">
        <header className="market-hero">
          <div className="market-hero-backdrop" aria-hidden="true" />
          <div className="market-hero-image">
            <img src={`${import.meta.env.BASE_URL}assets/aldergrove-snowy-community.webp`} alt="Aldergrove Ape in an Edmonton winter scene" />
            <span className="image-coordinate">53°32′N / 113°30′W</span>
          </div>
          <div className="market-hero-copy">
            <p className="eyebrow"><Snowflake size={13} /> MEMBER FIELD DESK · EDMONTON, AB</p>
            <h1>Read the<br /><em>conditions.</em></h1>
            <p>Public market context and a quote-only practice preview. No wallet connection. No transaction path.</p>
            <div className="market-hero-badges">
              <span><ShieldCheck size={14} /> READ ONLY</span>
              <span><WalletCards size={14} /> NO WALLET SENT</span>
            </div>
          </div>
          <div className="market-edition">FIELD NOTE<br /><b>01 / SOLANA</b></div>
        </header>

        <div className="market-content">
          <section className="market-intro-row">
            <div>
              <p className="eyebrow">THE DECK / MARKET DESK</p>
              <h2>Observe first.<br /><span>Nothing executes here.</span></h2>
            </div>
            <p>APEGRV Market Desk is a private workspace for signed-in Aldergrove Ape members. Quotes are read-only references, not trading instructions, forecasts, or guarantees of an executable fill.</p>
          </section>

          <section className="market-snapshot-card" aria-live="polite" data-testid="card-market-snapshot">
            <div className="market-card-topline">
              <div>
                <p className="market-overline">01 / PROJECT MINT · SOLANA</p>
                <h2>Market snapshot</h2>
              </div>
              <button className="market-refresh" type="button" onClick={() => void refreshSnapshot()} disabled={snapshotState === 'loading'} data-testid="button-market-refresh">
                <RefreshCw size={14} className={snapshotState === 'loading' ? 'is-spinning' : ''} /> {snapshotState === 'loading' ? 'CHECKING' : 'REFRESH'}
              </button>
            </div>

            <div className="market-snapshot-main">
              <div className="snapshot-price">
                <span>USD / SELECTED PAIR</span>
                {snapshotState === 'loading' ? <i className="market-skeleton-price" /> : <strong data-testid="text-market-price">{snapshot?.price ?? '—'}</strong>}
                <small>{snapshot ? `${snapshot.pair} · exact base-mint match · ${shortMint(PROJECT_MINT)}` : 'Pair selected by highest reported liquidity'}</small>
              </div>
              <div className="snapshot-measures">
                <div><span>LIQUIDITY</span><strong>{snapshot ? formatUsd(snapshot.liquidity, true) : '—'}</strong></div>
                <div><span>24H VOLUME</span><strong>{snapshot ? formatUsd(snapshot.volume, true) : '—'}</strong></div>
              </div>
            </div>

            <div className="snapshot-windows" aria-label="Provider-reported historical price changes">
              {WINDOWS.map(({ key, label }) => {
                const value = snapshot?.changes[key] ?? null;
                return <div className="snapshot-window" key={key} data-testid={`market-change-${key}`}><span>{label}</span><strong className={value === null ? '' : value >= 0 ? 'up' : 'down'}>{formatPercent(value)}</strong></div>;
              })}
            </div>

            {snapshotState === 'loading' ? (
              <div className="snapshot-status"><span className="market-status-dot" /> Checking exact project-supplied mint against DexScreener pairs…</div>
            ) : snapshotState === 'unavailable' ? (
              <div className="snapshot-unavailable" role="alert" data-testid="status-market-unavailable">
                <div><strong>Market data is unavailable.</strong><p>No matching Solana pair was returned, or the provider could not be reached.</p></div>
                <button type="button" onClick={() => void refreshSnapshot()} data-testid="button-market-retry">Try again <ArrowRight size={14} /></button>
              </div>
            ) : (
              <div className="snapshot-status ready"><span className="market-status-dot" /> DexScreener · fetched {readableDate(snapshot?.fetchedAt ?? '')}</div>
            )}
            <div className="snapshot-links">
              <a href={snapshot?.sourceUrl ?? DEX_URL} target="_blank" rel="noopener noreferrer" data-testid="link-market-provider">View selected pair at DexScreener <ExternalLink size={13} /></a>
              <a href={MINT_URL} target="_blank" rel="noopener noreferrer" data-testid="link-market-mint">Check mint on Solscan <ExternalLink size={13} /></a>
            </div>
            <p className="market-caution"><Info size={14} /> Mint is project-supplied and unverified, not endorsed. Provider data may be delayed, incomplete, or spoofed. Changes are historical, not predictions.</p>
          </section>

          <section className="quote-layout">
            <div className="quote-form-panel">
              <div className="quote-section-heading">
                <span className="quote-number">02</span>
                <div><p className="market-overline">JUPITER · QUOTE ONLY</p><h2>Practice the numbers.</h2></div>
              </div>
              <p className="quote-intro">Request a time-limited SOL/USDC reference, then run a local, non-persistent simulation. APEGRV charges no fee in this preview.</p>

              <form className="quote-form" onSubmit={requestQuote} noValidate>
                <div className="asset-amount-row">
                  <label className="quote-field">
                    <span>You enter</span>
                    <div className="asset-amount-control">
                      <input aria-label={`Amount in ${inputAsset}`} inputMode="decimal" value={amount} onChange={(event) => { setAmount(event.target.value); setQuote(null); setSimulation(null); setSimulationNotice(''); }} data-testid="input-market-amount" />
                      <select aria-label="Input asset" value={inputAsset} onChange={(event) => { setInputAsset(event.target.value as Asset); setQuote(null); setSimulation(null); setSimulationNotice(''); }} data-testid="select-market-input-asset">
                        <option value="SOL">SOL</option><option value="USDC">USDC</option>
                      </select>
                    </div>
                    <small>Limit: {QUOTE_LIMITS[inputAsset].toLocaleString()} {inputAsset} per request</small>
                  </label>
                  <div className="pair-direction" aria-hidden="true"><ArrowDownUp size={17} /><span>READ ONLY</span></div>
                  <div className="quote-receive">
                    <span>Quote in</span>
                    <strong>{outputAsset}</strong>
                    <small>Output shown after quote</small>
                  </div>
                </div>
                <label className="quote-field slippage-control">
                  <span>Simulation slippage assumption · {(slippageBps / 100).toFixed(2)}%</span>
                  <input type="range" min="10" max="100" step="5" value={slippageBps} onChange={(event) => { setSlippageBps(Number(event.target.value)); setQuote(null); setSimulation(null); setSimulationNotice(''); }} aria-label="Simulation slippage assumption in basis points" data-testid="input-market-slippage" />
                  <small>Requested with Jupiter and used as a local estimate; no transaction enforces it.</small>
                </label>
                <div className="quote-form-footer">
                  <span><ShieldCheck size={14} /> No wallet address, approval, or transaction</span>
                  <button className="quote-request-button" type="submit" disabled={quoteRequest.isPending || !amountIsValid} data-testid="button-request-market-quote">
                    {quoteRequest.isPending ? 'Requesting…' : 'Request read-only quote'} <ArrowRight size={15} />
                  </button>
                </div>
                {quoteError && <p className="quote-error" role="alert" data-testid="status-market-quote-error">{quoteError}</p>}
                <p className="quote-disclosure">Only the selected SOL/USDC pair, amount, and slippage are sent to Jupiter. APEGRV does not store individual quote inputs or results.</p>
              </form>
            </div>

            <aside className="quote-side-note">
              <div className="winter-mark"><img src={`${import.meta.env.BASE_URL}assets/aldergrove-ape-winter-coin.webp`} alt="" /></div>
              <p className="market-overline">FIELD RULE / 03</p>
              <h3>A quote is not a fill.</h3>
              <p>Rates can move between the quote and any separate market action. This desk cannot submit a trade and makes no prediction about price or returns.</p>
              <span className="side-note-stamp">NO EXECUTION<br />NO WALLET PATH</span>
            </aside>
          </section>

          {quote && (
            <section className={`quote-result-card${quoteExpired ? ' is-expired' : ''}`} aria-live="polite" data-testid="card-market-quote-result">
              <div className="result-heading">
                <div><p className="market-overline">QUOTE PREVIEW · SIMULATION ONLY</p><h2>{quoteExpired ? 'Quote expired' : 'Reference received'}</h2></div>
                <span className={`quote-freshness${quoteExpired ? ' expired' : ''}`}><Timer size={14} /> {quoteExpired ? 'STALE' : secondsRemaining >= 60 ? `EXPIRES IN ~${Math.ceil(secondsRemaining / 60)} MIN` : `EXPIRES IN ~${secondsRemaining} SEC`}</span>
              </div>
              <div className="result-amounts">
                <div><span>INPUT · {quote.inputAsset}</span><strong>{quote.inputAmount}</strong></div>
                <ArrowRight size={18} />
                <div><span>ESTIMATED OUTPUT · {quote.outputAsset}</span><strong>{quote.outputAmount}</strong></div>
              </div>
              <div className="quote-detail-grid">
                <div><span>PROVIDER SOURCE</span><strong>{quote.provider}</strong></div>
                <div><span>QUOTE TIMESTAMP</span><strong>{readableDate(quote.quoteAt)}</strong></div>
                <div><span>REFERENCE EXPIRES</span><strong>{readableDate(quote.expiresAt)}</strong></div>
                <div><span>ROUTE</span><strong>{quote.route}</strong></div>
                <div><span>SIMULATION SLIPPAGE ASSUMPTION</span><strong>{(quote.slippageBps / 100).toFixed(2)}% · {quote.slippageBps} bps</strong></div>
                <div><span>PRICE IMPACT</span><strong>{quote.priceImpactPct === null ? 'Not provided' : `${quote.priceImpactPct}%`}</strong></div>
                <div><span>PROVIDER FEE RATE</span><strong>{quote.providerFeeBps === null ? 'Not provided' : `${quote.providerFeeBps} bps`}</strong></div>
                <div><span>PROVIDER FEE AMOUNT</span><strong>{quote.providerFeeAmount ?? 'Not provided'}</strong></div>
                {quote.providerFeeMint && <div><span>PROVIDER FEE MINT</span><strong>{quote.providerFeeMint}</strong></div>}
                <div><span>APEGRV PREVIEW FEE</span><strong>None</strong></div>
                <div><span>NETWORK FEE</span><strong>{quote.networkFeeLamports === null ? 'Not estimated — no transaction exists' : `${quote.networkFeeLamports} lamports`}</strong></div>
              </div>
              {quoteExpired ? (
                <div className="simulation-state expired" role="status"><Timer size={16} /><span>This reference is stale. Request a new quote before simulating.</span></div>
              ) : simulation ? (
                <div className="simulation-state" role="status" data-testid="status-market-simulation">
                  <ShieldCheck size={17} /><span><strong>Local simulation complete</strong><small>At the {(simulation.slippageBps / 100).toFixed(2)}% assumption, the illustrative minimum output is {simulation.minimumOutput} {quote.outputAsset}. Quote timestamp: {readableDate(simulation.quoteAt)}. No transaction was built, signed, or sent. {simulationNotice}</small></span>
                </div>
              ) : (
                <div className="result-action-row">
                  <p><strong>Simulation only.</strong> This preview is not a guarantee of an executable fill.</p>
                  <button type="button" className="simulate-button" onClick={runSimulation} disabled={quoteExpired} data-testid="button-run-market-simulation">Run local simulation <ArrowRight size={14} /></button>
                </div>
              )}
              <p className="quote-bottom-disclaimer">No transaction was built, signed, or sent. This result is held in this page only and is not saved by APEGRV.</p>
            </section>
          )}
        </div>
      </main>
    </AppShell>
  );
}
