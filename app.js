'use strict';
const $ = s => document.querySelector(s);
const APEGRV_MINT = 'EEdmpR5928RziGhdbnp9r5sKBqke1L4gkY9UuHempump';

/* footer year */
const year = $('#year'); if (year) year.textContent = new Date().getFullYear();

/* toast */
let toastTimer;
function toast(text, kind = '') {
  const el = $('#toast'); if (!el) return;
  el.textContent = text; el.className = 'toast show ' + kind;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.className = 'toast'; }, 2200);
}

/* mobile nav */
const menu = $('.menu'), nav = $('#site-nav');
function setMenu(open) { nav?.classList.toggle('open', open); menu?.setAttribute('aria-expanded', String(open)); }
menu?.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
nav?.querySelectorAll('a').forEach(a => a.addEventListener('click', () => setMenu(false)));
document.addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });
document.addEventListener('click', e => { if (nav?.classList.contains('open') && !e.target.closest('.topbar')) setMenu(false); });

/* offline project guide */
const form = $('#chat-form'), input = $('#chat-input'), messages = $('#messages');
const GREETING = "Yo, troop! 🦍 I'm the APEGRV project guide. Ask me about the project, the ecosystem, token verification, the Art Vault or how to join.";
const FAQ = [
  [/seed|private key|recovery phrase|wallet connect|connect.*wallet/i, 'Never share a seed phrase or private key with APE AI or anyone else. This site has no wallet connection, signing, trading or custody features.'],
  [/what is apegrv|what is aldergrove|about|who are you|what.*project/i, 'APEGRV is the Aldergrove Ape community project, inspired by Edmonton pride, winter grit and meme culture. This site is an early ecosystem prototype.'],
  [/edmonton|yeg|alberta|where.*(from|based|created)/i, 'Aldergrove Ape is Edmonton-born — built by the troop in Edmonton, Alberta.'],
  [/build|ecosystem|roadmap|deck|plan/i, 'The ecosystem includes this project hub, the APE AI guide, The Deck (verified token links, updates and metrics) and planned community tools for The Troop.'],
  [/token|mint|address|contract|pump|verify|solscan|solana/i, 'The project owner supplied this Solana mint: ' + APEGRV_MINT + '. It is not independently verified here. Confirm it through trusted project channels and an explorer like Solscan before trading.'],
  [/buy|price|market cap|invest|moon|pump it|trade|chart/i, "I can't give trading signals. The read-only market snapshot above pulls public DexScreener data. Crypto assets are volatile — check independent on-chain sources and never risk money you can't afford to lose."],
  [/nft|art|vault|mint.*drop|drop|collect|perk/i, 'The Art Vault is a roadmap only: planned community art drops with possible holder perks. No sale or mint is active — prices, supply and terms must be published before launch.'],
  [/community|join|troop|discord|telegram|twitter|social|help/i, 'The troop grows through memes, useful contributions, transparent updates and welcoming newcomers. Official social links will be added after verification — for now, check the source on GitHub.'],
  [/github|source|code|open source/i, 'The source lives at github.com/earl96chalifoux-png/Aldergroveape.'],
  [/^(hi|hey|yo|hello|sup)\b/i, 'Yo! 🦍 Ask me what APEGRV is, what is being built, or how to verify the token.']
];
const localAnswer = q => (FAQ.find(([p]) => p.test(q)) || [, "I'm the offline project guide, so I only know project basics. Try asking what APEGRV is, what's being built, how to verify the token, or about the Art Vault."])[1];

function addBubble(text, kind = 'ape') {
  const node = document.createElement('div');
  node.className = 'bubble ' + kind; node.textContent = text;
  node.dataset.testid = kind === 'user' ? 'faq-chat-user-message' : 'faq-chat-ape-message';
  messages.append(node); messages.scrollTop = messages.scrollHeight; return node;
}
function setBusy(busy) {
  form?.querySelector('button').toggleAttribute('disabled', busy);
  document.querySelectorAll('[data-prompt]').forEach(b => b.toggleAttribute('disabled', busy));
}
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
function typeOut(node, text) {
  return new Promise(resolve => {
    if (reduceMotion) { node.textContent = text; return resolve(); }
    node.classList.add('typing'); node.textContent = '';
    const step = Math.max(1, Math.ceil(text.length / 40)); let i = 0;
    const t = setInterval(() => {
      i += step; node.textContent = text.slice(0, i); messages.scrollTop = messages.scrollHeight;
      if (i >= text.length) { clearInterval(t); node.classList.remove('typing'); resolve(); }
    }, 12);
  });
}
let busy = false;
async function send(q) {
  q = (q || '').trim(); if (!q || busy || !messages) return;
  busy = true; setBusy(true);
  addBubble(q, 'user');
  await typeOut(addBubble(''), localAnswer(q));
  busy = false; setBusy(false);
}
form?.addEventListener('submit', e => { e.preventDefault(); const v = input.value; input.value = ''; send(v); input.focus(); });
document.querySelectorAll('[data-prompt]').forEach(b => b.addEventListener('click', () => send(b.dataset.prompt)));
function resetChat() { if (!messages) return; messages.innerHTML = ''; addBubble(GREETING); }
$('#chat-clear')?.addEventListener('click', () => { if (!busy) resetChat(); });
resetChat();

/* copy mint */
$('#copy-mint')?.addEventListener('click', async e => {
  const btn = e.currentTarget, label = btn.querySelector('span');
  try {
    if (navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(APEGRV_MINT);
    else {
      const ta = Object.assign(document.createElement('textarea'), { value: APEGRV_MINT });
      ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.append(ta); ta.select();
      const ok = document.execCommand('copy'); ta.remove(); if (!ok) throw new Error('copy blocked');
    }
    btn.classList.add('copied'); if (label) label.textContent = 'Copied';
    toast('Mint address copied');
    setTimeout(() => { btn.classList.remove('copied'); if (label) label.textContent = 'Copy'; }, 2000);
  } catch { toast('Copy failed — select the address manually', 'error'); }
});

/* read-only market snapshot */
const fmtUsd = v => { const n = Number(v); if (!Number.isFinite(n)) return '—'; if (n === 0) return '$0'; return n < 0.0001 ? '$' + n.toFixed(10).replace(/0+$/, '') : n < 1 ? '$' + n.toFixed(6) : '$' + n.toLocaleString('en-US', { maximumFractionDigits: 4 }); };
const fmtCompact = v => { const n = Number(v); return Number.isFinite(n) ? '$' + n.toLocaleString('en-US', { notation: 'compact', maximumFractionDigits: 2 }) : '—'; };
let marketLoading = false;
async function refreshMarket() {
  const status = $('#market-status'), button = $('#refresh-market');
  if (!status || marketLoading) return;
  marketLoading = true;
  status.className = 'market-status'; status.textContent = 'Fetching public market data from DexScreener…';
  if (button) { button.disabled = true; button.classList.add('loading'); }
  try {
    const response = await fetch('https://api.dexscreener.com/latest/dex/tokens/' + APEGRV_MINT, { headers: { accept: 'application/json' }, cache: 'no-store', signal: AbortSignal.timeout ? AbortSignal.timeout(15000) : undefined });
    if (!response.ok) throw new Error('Market-data provider returned HTTP ' + response.status + '.');
    const payload = await response.json();
    const pairs = (payload.pairs || []).filter(p => p.chainId === 'solana' && p.baseToken?.address === APEGRV_MINT);
    if (!pairs.length) throw new Error('No Solana pair was returned for this mint.');
    pairs.sort((a, b) => (Number(b.liquidity?.usd) || 0) - (Number(a.liquidity?.usd) || 0));
    const pair = pairs[0], change = Number(pair.priceChange?.h24);
    const values = {
      'market-price': fmtUsd(pair.priceUsd),
      'market-change': Number.isFinite(change) ? (change > 0 ? '+' : '') + change.toFixed(2) + '%' : '—',
      'market-liquidity': fmtCompact(pair.liquidity?.usd),
      'market-volume': fmtCompact(pair.volume?.h24),
      'market-fdv': fmtCompact(pair.fdv ?? pair.marketCap),
      'market-pair': (pair.baseToken?.symbol || 'APEGRV') + '/' + (pair.quoteToken?.symbol || 'SOL') + ' · ' + (pair.dexId || 'Solana')
    };
    Object.entries(values).forEach(([id, value]) => { const el = document.getElementById(id); if (el) el.textContent = value; });
    const changeEl = document.getElementById('market-change');
    changeEl?.classList.remove('positive', 'negative');
    if (Number.isFinite(change) && change !== 0) changeEl?.classList.add(change > 0 ? 'positive' : 'negative');
    const link = document.getElementById('market-source'); if (link && pair.url) link.href = pair.url;
    status.className = 'market-status ok';
    status.textContent = 'Updated ' + new Date().toLocaleTimeString() + ' · ' + pairs.length + ' Solana pair(s) · source: DexScreener';
  } catch (error) {
    const price = document.getElementById('market-price'); if (price && price.textContent === 'Loading…') price.textContent = '—';
    status.className = 'market-status error';
    status.textContent = 'Live data unavailable: ' + (navigator.onLine ? error.message : 'you appear to be offline.') + ' Use the explorer link to inspect the mint manually.';
  } finally {
    marketLoading = false;
    if (button) { button.disabled = false; button.classList.remove('loading'); }
  }
}
$('#refresh-market')?.addEventListener('click', refreshMarket);
refreshMarket();
