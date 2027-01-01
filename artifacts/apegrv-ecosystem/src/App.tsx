import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Bot,
  ChevronRight,
  CircleHelp,
  Copy,
  ExternalLink,
  Menu,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  UsersRound,
  X,
} from 'lucide-react';
import { Link } from 'wouter';

const MINT = 'EEdmpR5928RziGhdbnp9r5sKBqke1L4gkY9UuHempump';
const MINT_URL = `https://solscan.io/token/${MINT}`;
const DEX_URL = `https://dexscreener.com/solana/${MINT}`;
type Role = 'user' | 'assistant';
type ChatMessage = { role: Role; content: string };
type Pair = {
  chainId?: string;
  baseToken?: { address?: string };
  priceUsd?: string;
  priceChange?: { m5?: number; h1?: number; h6?: number; h24?: number };
  liquidity?: { usd?: number };
  volume?: { h24?: number };
  fdv?: number;
  marketCap?: number;
  dexId?: string;
  url?: string;
};
type MarketStatus = 'loading' | 'success' | 'error';
const MARKET_WINDOWS = [
  { key: 'm5', label: '5 MIN' },
  { key: 'h1', label: '1 HOUR' },
  { key: 'h6', label: '6 HOURS' },
  { key: 'h24', label: '24 HOURS' },
] as const;
type MarketWindowKey = (typeof MARKET_WINDOWS)[number]['key'];
type MarketSnapshot = {
  price: string;
  change: string;
  liquidity: string;
  volume: string;
  fdv: string;
  pair: string;
  url?: string;
  changeNumber?: number;
  windows: Record<MarketWindowKey, number | null>;
  updatedAt: string;
} | null;

const FAQ: [RegExp, string][] = [
  [
    /what is apegrv|what is aldergrove|who are you/i,
    'APEGRV is the Aldergrove Ape community project, inspired by Edmonton pride, winter grit and meme culture. This site is an early ecosystem prototype.',
  ],
  [
    /build|ecosystem|what.*building|project/i,
    'The ecosystem includes this project hub, an AI guide, project-supplied token information and planned community tools. The Art Vault is a roadmap placeholder only.',
  ],
  [
    /token|mint|address|pump|solscan/i,
    `The project-supplied Solana mint is ${MINT}. It has not been independently verified here. Compare it with trusted project information and an explorer before relying on it.`,
  ],
  [
    /buy|price|market cap|investment|trade|trading/i,
    'I can’t provide a verified trading signal or investment advice. The market panel is read-only public data and can be delayed or incomplete. Crypto assets are volatile.',
  ],
  [
    /community|join|troop|github|source/i,
    'The troop grows through memes, useful contributions, transparent updates and welcoming newcomers. The project source is available from the GitHub link on this page; official social and chat links have not been verified.',
  ],
  [
    /art vault|nft|sale|minting|drop/i,
    'The Art Vault is a roadmap placeholder. No sale or mint is active, and no prices, supply or member benefits are defined here.',
  ],
  [
    /seed phrase|private key|wallet/i,
    'Never share a seed phrase or private key. The member space can verify an address with one ownership-message signature. A member-initiated SOL payment is optional and shown with its network, receiver, exact amount and estimated fee before you approve it in your wallet.',
  ],
];

function localAnswer(question: string) {
  const found = FAQ.find(([pattern]) => pattern.test(question));
  return (
    found?.[1] ??
    'I’m the local APEGRV project guide. Ask what the project is, what is being built, how to check the project-supplied mint, or what the Art Vault roadmap means.'
  );
}

function compactUsd(value: unknown) {
  const number = Number(value);
  return Number.isFinite(number)
    ? `$${number.toLocaleString('en-US', { notation: 'compact', maximumFractionDigits: 2 })}`
    : '—';
}

function preciseUsd(value: unknown) {
  const number = Number(value);
  if (!Number.isFinite(number)) return '—';
  if (number === 0) return '$0';
  if (number < 0.0001) return `$${number.toFixed(10)}`;
  if (number < 1) return `$${number.toFixed(6)}`;
  return `$${number.toLocaleString('en-US', { maximumFractionDigits: 4 })}`;
}

function HomePage() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      content:
        'Welcome to the APEGRV project guide. Ask about the community, what is being built, or how to check the project-supplied mint.',
    },
  ]);
  const [chatInput, setChatInput] = useState('');
  const [chatBusy, setChatBusy] = useState(false);
  const [toast, setToast] = useState('');
  const [marketStatus, setMarketStatus] = useState<MarketStatus>('loading');
  const [marketSnapshot, setMarketSnapshot] = useState<MarketSnapshot>(null);
  const [selectedMarketWindow, setSelectedMarketWindow] = useState<MarketWindowKey>('h24');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const isLocalPreview =
      window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1';
    if (
      import.meta.env.DEV ||
      !('serviceWorker' in navigator) ||
      (window.location.protocol !== 'https:' && !isLocalPreview)
    ) {
      return;
    }

    void navigator.serviceWorker
      .register(new URL('sw.js', import.meta.env.BASE_URL))
      .catch((error: unknown) => {
        console.warn('APEGRV offline support could not start.', error);
      });
  }, []);

  useEffect(() => {
    const messageList = messagesEndRef.current;
    if (messageList) {
      messageList.scrollTo({ top: messageList.scrollHeight, behavior: 'smooth' });
    }
  }, [messages]);

  useEffect(() => {
    if (!toast) return;
    const timeout = window.setTimeout(() => setToast(''), 2300);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  async function refreshMarket() {
    setMarketStatus('loading');
    setMarketSnapshot(null);
    try {
      const response = await fetch(`https://api.dexscreener.com/latest/dex/tokens/${MINT}`, {
        method: 'GET',
        headers: { accept: 'application/json' },
      });
      if (!response.ok) throw new Error(`DexScreener returned HTTP ${response.status}.`);
      const payload: { pairs?: Pair[] | null } = await response.json();
      const matches = (payload.pairs ?? []).filter(
        (pair) => pair.chainId === 'solana' && pair.baseToken?.address === MINT,
      );
      if (!matches.length) {
        throw new Error('No Solana pair matching this exact base-token mint was returned.');
      }
      matches.sort(
        (left, right) =>
          (Number(right.liquidity?.usd) || 0) - (Number(left.liquidity?.usd) || 0),
      );
      const pair = matches[0];
      const change = Number(pair.priceChange?.h24);
      setMarketSnapshot({
        price: preciseUsd(pair.priceUsd),
        change: Number.isFinite(change)
          ? `${change > 0 ? '+' : ''}${change.toFixed(2)}%`
          : '—',
        liquidity: compactUsd(pair.liquidity?.usd),
        volume: compactUsd(pair.volume?.h24),
        fdv: compactUsd(pair.fdv ?? pair.marketCap),
        pair: pair.dexId || 'Solana',
        url: typeof pair.url === 'string' && pair.url.startsWith('https://') ? pair.url : undefined,
        changeNumber: Number.isFinite(change) ? change : undefined,
        windows: {
          m5: Number.isFinite(Number(pair.priceChange?.m5)) ? Number(pair.priceChange?.m5) : null,
          h1: Number.isFinite(Number(pair.priceChange?.h1)) ? Number(pair.priceChange?.h1) : null,
          h6: Number.isFinite(Number(pair.priceChange?.h6)) ? Number(pair.priceChange?.h6) : null,
          h24: Number.isFinite(Number(pair.priceChange?.h24)) ? Number(pair.priceChange?.h24) : null,
        },
        updatedAt: new Date().toISOString(),
      });
      setMarketStatus('success');
    } catch (error) {
      setMarketStatus('error');
      setMarketSnapshot(null);
      // The market failure is rendered in the dedicated live-data status line.
      console.warn('APEGRV public market snapshot unavailable', error);
    }
  }

  useEffect(() => {
    void refreshMarket();
  }, []);

  async function submitChat(event?: FormEvent<HTMLFormElement>, prompt?: string) {
    event?.preventDefault();
    const question = (prompt ?? chatInput).trim();
    if (!question || chatBusy) return;
    const userMessage: ChatMessage = { role: 'user', content: question };
    setMessages((current) => [...current, userMessage]);
    setChatInput('');
    setChatBusy(true);
    window.setTimeout(() => {
      setMessages((current) => [...current, { role: 'assistant', content: localAnswer(question) }]);
      setChatBusy(false);
    }, 180);
  }

  async function copyMint() {
    try {
      await navigator.clipboard.writeText(MINT);
      setToast('Project-supplied mint copied');
    } catch {
      setToast('Copy unavailable — select the mint address to copy it');
    }
  }

  const statusLabel = 'LOCAL GUIDE';
  const selectedTrend = marketSnapshot?.windows[selectedMarketWindow] ?? null;
  const selectedTrendLabel =
    selectedTrend === null
      ? '—'
      : `${selectedTrend > 0 ? '+' : ''}${selectedTrend.toFixed(2)}%`;

  return (
    <div className="site-shell">
      <header className="topbar">
        <a className="brand" href="#top" aria-label="APEGRV home" data-testid="link-home">
          <img src="/assets/apegrv-icon.svg" alt="" />
          <span><strong>APEGRV</strong><small>ALDERGROVE APE · YEG</small></span>
        </a>
        <button
          className="menu-toggle"
          type="button"
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((open) => !open)}
          data-testid="button-toggle-navigation"
        >
          {menuOpen ? <X size={21} /> : <Menu size={21} />}
        </button>
        <nav className={`nav-links${menuOpen ? ' open' : ''}`} aria-label="Main navigation">
          {[
            ['Ecosystem', '#ecosystem'],
            ['APE AI guide', '#terminal'],
            ['Token data', '#token'],
            ['Market desk', '/market'],
            ['Art Vault', '#studio'],
            ['Community room', '/community'],
            ['Membership', '/membership'],
            ['Owner & builder', '/owner'],
            ['Commander', '/commander'],
          ].map(([label, href]) => (
            <Link key={href} href={href} onClick={() => setMenuOpen(false)} data-testid={`link-nav-${href.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}`}>
              {label}
            </Link>
          ))}
        </nav>
        <Link className="nav-cta" href="/community" data-testid="link-community-cta">
          COMMUNITY ROOM <ArrowUpRight size={14} />
        </Link>
      </header>

      <main id="top">
        <section className="hero">
          <div className="wrap hero-grid">
            <div className="hero-copy">
              <p className="eyebrow">EDMONTON, ALBERTA · BUILT BY THE TROOP</p>
              <h1>LOCAL ROOTS.<br /><span>APE ENERGY.</span></h1>
              <p className="lead">
                A community-powered home for Aldergrove Ape. Memes, useful AI tools, and a growing
                ecosystem — all swinging together.
              </p>
              <div className="actions">
                <a className="button button-primary" href="#ecosystem" data-testid="link-explore-ecosystem">
                  EXPLORE THE ECOSYSTEM <ArrowRight size={15} />
                </a>
                <a className="button button-outline" href="#token" data-testid="link-token-details">
                  TOKEN DETAILS <ArrowDown size={14} />
                </a>
              </div>
              <p className="fine">Community project. Crypto assets are volatile. Nothing here is investment advice.</p>
            </div>
            <div className="hero-visual" aria-label="Aldergrove Ape supplied project mark">
              <div className="hero-disc">
                <img
                  src="/assets/aldergrove-ape-winter-coin.webp"
                  alt="Aldergrove Ape winter coin artwork"
                  decoding="async"
                  fetchPriority="high"
                />
              </div>
              <div className="orbit-label top">EDMONTON<br />BUILT</div>
              <div className="orbit-label bottom">COMMUNITY<br />FIRST</div>
              <div className="visual-caption">APEGRV · ALBERTA, CANADA</div>
            </div>
          </div>
        </section>

        <div className="ticker" aria-label="Community, Edmonton built, and Aldergrove Ape">
          <div className="ticker-track">
            <span>ALDERGROVE APE</span><span>COMMUNITY FIRST</span><span>EDMONTON BUILT</span><span>APE TOGETHER</span>
          </div>
        </div>

        <section className="section" id="ecosystem">
          <div className="wrap">
            <div className="section-head">
              <p className="eyebrow">THE NEXT CHAPTER</p>
              <h2>MORE THAN A <span>MEME.</span></h2>
              <p>Start with the community. Build useful things. Let the ecosystem earn its place.</p>
            </div>
            <div className="feature-grid">
              <article className="feature-card" data-testid="card-ecosystem-ai">
                <div className="feature-icon"><Sparkles size={19} /></div>
                <p className="tag">01 / INTELLIGENCE</p>
                <h3>APE AI</h3>
                <p>A friendly ecosystem guide for project information, onboarding, community FAQs and ideas.</p>
                <span className="status">PROTOTYPE READY</span>
              </article>
              <article className="feature-card" data-testid="card-ecosystem-deck">
                <div className="feature-icon"><ShieldCheck size={19} /></div>
                <p className="tag">02 / TRANSPARENCY</p>
                <h3>THE DECK</h3>
                <p>A home base for project-supplied token details, public market data and community resources.</p>
                <span className="status">FOUNDATION</span>
              </article>
              <article className="feature-card" data-testid="card-ecosystem-troop">
                <div className="feature-icon"><UsersRound size={19} /></div>
                <p className="tag">03 / COMMUNITY</p>
                <h3>THE TROOP</h3>
                <p>Memes, creative missions, community spotlights and transparent participation.</p>
                <span className="status">IN DEVELOPMENT</span>
              </article>
            </div>
          </div>
        </section>

        <section className="section terminal-section" id="terminal">
          <div className="wrap terminal-grid">
            <div className="terminal-copy">
              <p className="eyebrow">YOUR DIGITAL TROOPMATE</p>
              <h2>ASK THE <span>APE.</span></h2>
              <p className="lead">
                A project-grounded FAQ, answered right here in your browser. Your question and transcript stay on this page and are not sent to a provider.
              </p>
              <div className="prompt-list" aria-label="Suggested questions">
                {[
                  'What is APEGRV?',
                  'What is being built?',
                  'Where can I verify token details?',
                ].map((prompt) => (
                  <button
                    className="prompt-button"
                    key={prompt}
                    type="button"
                    onClick={() => void submitChat(undefined, prompt)}
                    disabled={chatBusy}
                    data-testid={`button-prompt-${prompt.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                  >
                    {prompt}<ChevronRight size={15} />
                  </button>
                ))}
              </div>
            </div>
            <div className="chat-card" aria-label="APE AI project guide">
              <div className="chat-header">
                <div className="chat-avatar"><Bot size={19} /></div>
                <span className="chat-title">APE AI <small>PROJECT GUIDE</small></span>
                <span className="chat-state" data-testid="status-chat-mode">
                  <span className="state-dot" />{statusLabel}
                </span>
              </div>
              <div ref={messagesEndRef} className="chat-messages" role="log" aria-live="polite" aria-label="Chat messages" data-testid="chat-messages">
                {messages.map((message, index) => (
                  <div
                    className={`bubble${message.role === 'user' ? ' user' : ''}`}
                    key={`${message.role}-${index}`}
                    data-testid={`message-${message.role}-${index}`}
                  >
                    {message.content}
                  </div>
                ))}
                {chatBusy && <div className="bubble" aria-label="Waiting for Worker response">Connecting to the configured guide…</div>}
              </div>
              <form className="chat-compose" onSubmit={(event) => void submitChat(event)} aria-label="Send a message to the APEGRV guide">
                <input
                  value={chatInput}
                  onChange={(event) => setChatInput(event.target.value)}
                  placeholder="Ask about the project…"
                  aria-label="Message the APEGRV guide"
                  autoComplete="off"
                  data-testid="input-chat-message"
                />
                <button type="submit" aria-label="Send message" disabled={chatBusy || !chatInput.trim()} data-testid="button-send-chat">
                  <Send size={17} />
                </button>
              </form>
            </div>
          </div>
        </section>

        <section className="section token-section" id="token">
          <div className="wrap">
            <div className="section-head">
              <p className="eyebrow">TRANSPARENCY FIRST</p>
              <h2>THE <span>$APEGRV</span> TOKEN</h2>
              <p>Only trust token details that match the project-supplied mint address. Verify independently.</p>
            </div>
            <div className="token-layout">
              <div className="token-intro">
                <div>
                  <p className="tag">NETWORK</p>
                  <h3>Solana</h3>
                  <p>Solana is the intended ecosystem named by the project. This page does not independently verify the mint.</p>
                </div>
                <div className="network-mark"><CircleHelp size={16} /> READ ONLY · NO WALLET CONNECTION</div>
              </div>
              <div className="mint-card">
                <p className="tag">PROJECT-SUPPLIED MINT · NOT INDEPENDENTLY VERIFIED</p>
                <strong className="mint-address" data-testid="text-project-supplied-mint">{MINT}</strong>
                <div className="mint-actions">
                  <button className="copy-button" type="button" onClick={() => void copyMint()} data-testid="button-copy-mint">
                    <Copy size={14} /> COPY ADDRESS
                  </button>
                  <a className="text-link" href={MINT_URL} target="_blank" rel="noopener noreferrer" data-testid="link-solscan">
                    VIEW ON SOLSCAN <ExternalLink size={14} />
                  </a>
                </div>
                <p className="fine">Supplied by the project owner; not independently confirmed as the official token. Never share a seed phrase or private key.</p>
              </div>
            </div>

            <div className="market-panel" aria-live="polite">
              <div className="market-head">
                <div><p className="tag">READ-ONLY MARKET SNAPSHOT</p><h3>THE DECK / LIVE DATA</h3></div>
                <button className="refresh-button" type="button" onClick={() => void refreshMarket()} disabled={marketStatus === 'loading'} data-testid="button-refresh-market">
                  <RefreshCw size={14} /> {marketStatus === 'loading' ? 'LOADING' : 'REFRESH'}
                </button>
              </div>
              <div className="market-grid">
                {[
                  ['USD PRICE', marketSnapshot?.price ?? '—'],
                  ['24H CHANGE', marketSnapshot?.change ?? '—'],
                  ['LIQUIDITY', marketSnapshot?.liquidity ?? '—'],
                  ['24H VOLUME', marketSnapshot?.volume ?? '—'],
                  ['FDV', marketSnapshot?.fdv ?? '—'],
                  ['PAIR', marketSnapshot?.pair ?? '—'],
                ].map(([label, value]) => (
                  <div className="market-metric" key={label} data-testid={`metric-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}>
                    <span>{label}</span>
                    <strong className={label === '24H CHANGE' && marketSnapshot?.changeNumber !== undefined ? marketSnapshot.changeNumber >= 0 ? 'positive' : 'negative' : ''}>
                      {value}
                    </strong>
                  </div>
                ))}
              </div>
              <div className="market-trend" aria-label="Historical market trend">
                <div className="market-trend-reading">
                  <p className="tag">HISTORICAL CHANGE · NOT A FORECAST</p>
                  <strong
                    className={selectedTrend === null ? '' : selectedTrend >= 0 ? 'positive' : 'negative'}
                    data-testid="text-selected-market-trend"
                  >
                    {selectedTrendLabel}
                  </strong>
                  <span>{MARKET_WINDOWS.find((window) => window.key === selectedMarketWindow)?.label}</span>
                </div>
                <div className="market-window-picker" role="group" aria-label="Choose a market time window">
                  {MARKET_WINDOWS.map((window) => {
                    const value = marketSnapshot?.windows[window.key] ?? null;
                    return (
                      <button
                        className={selectedMarketWindow === window.key ? 'selected' : ''}
                        key={window.key}
                        type="button"
                        aria-pressed={selectedMarketWindow === window.key}
                        onClick={() => setSelectedMarketWindow(window.key)}
                        data-testid={`button-market-window-${window.key}`}
                      >
                        <span>{window.label}</span>
                        <strong className={value === null ? '' : value >= 0 ? 'positive' : 'negative'}>
                          {value === null ? '—' : `${value > 0 ? '+' : ''}${value.toFixed(2)}%`}
                        </strong>
                      </button>
                    );
                  })}
                </div>
              </div>
              <p className={`market-status ${marketStatus === 'success' ? 'success' : marketStatus === 'error' ? 'error' : ''}`} role="status" data-testid="status-market-data">
                {marketStatus === 'loading'
                  ? 'Fetching public market data from DexScreener…'
                  : marketStatus === 'success'
                    ? `DexScreener · matching Solana pair with highest reported liquidity · updated ${marketSnapshot ? new Date(marketSnapshot.updatedAt).toLocaleString() : 'timestamp unavailable'}`
                    : 'Live data unavailable. No matching pair or provider error; check the mint independently.'}
              </p>
              <a
                className="market-source"
                href={marketSnapshot?.url ?? DEX_URL}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="link-dexscreener-source"
              >
                OPEN DEXSCREENER PAIRS <ExternalLink size={14} />
              </a>
              <p className="fine">
                Price changes are provider-reported historical windows, not predictions. Public third-party data can be delayed, incomplete or spoofed. This is not investment advice or a trading signal; confirm the mint and pair independently.
              </p>
            </div>
          </div>
        </section>

        <section className="section roadmap-section" id="studio">
          <div className="wrap">
            <div className="section-head">
              <p className="eyebrow">THE ALDERGROVE CREATIVE VAULT</p>
              <h2>ART VAULT <span>ROADMAP.</span></h2>
              <p>A future creative concept for Aldergrove visual art and community participation. Details remain to be defined.</p>
            </div>
            <div className="roadmap-panel">
              <div>
                <p className="tag">ROADMAP PLACEHOLDER</p>
                <h3>Make room for the art.</h3>
                <p>
                  The project source describes a creative vault as a future idea. Any scope, creator credits,
                  access, benefits and terms would need to be clearly defined before anything is offered.
                  No sale or mint is active.
                </p>
              </div>
              <div className="roadmap-stamp" aria-label="Roadmap only, no active sale or mint">ROADMAP<br />ONLY<br />NOT ACTIVE</div>
            </div>
          </div>
        </section>

        <section className="community" id="community">
          <div className="wrap community-grid">
            <div className="community-artwork">
              <img
                src="/assets/aldergrove-snowy-community.webp"
                alt="Winter illustration of Aldergrove Ape with an Edmonton city skyline"
                loading="eager"
                decoding="async"
              />
            </div>
            <div className="community-copy">
              <p className="eyebrow">APES TOGETHER STRONG</p>
              <h2>HELP BUILD THE <span>TROOP.</span></h2>
              <p>Bring ideas, make something funny, help newcomers, and keep project information transparent.</p>
              <a
                className="button button-primary"
                href="https://github.com/earl96chalifoux-png/Aldergroveape"
                target="_blank"
                rel="noopener noreferrer"
                data-testid="link-github-source"
              >
                VIEW THE SOURCE ON GITHUB <ArrowUpRight size={15} />
              </a>
              <p className="fine">Official social, chat and trading links will be added after they are verified by the project owner.</p>
            </div>
          </div>
        </section>
      </main>

      <footer className="footer">
        <span className="footer-brand"><img src="/assets/apegrv-icon.svg" alt="" /> APEGRV</span>
        <span>MADE FOR THE TROOP · EDMONTON, AB</span>
        <span>© {new Date().getFullYear()} ALDERGROVE APE</span>
      </footer>
      {toast && <div className="toast-note" role="status">{toast}</div>}
    </div>
  );
}

export default HomePage;
