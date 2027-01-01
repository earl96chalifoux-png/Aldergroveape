const year=document.querySelector('#year');if(year)year.textContent=new Date().getFullYear();
const menu=document.querySelector('.menu');menu?.addEventListener('click',()=>document.querySelector('.topbar nav')?.classList.toggle('open'));
const form=document.querySelector('#chat-form'),input=document.querySelector('#chat-input'),messages=document.querySelector('#messages');
const replies=[
[/what is apegrv|what is aldergrove/i,"APEGRV is the Aldergrove Ape community project, inspired by Edmonton pride, winter grit and meme culture. This site is an early ecosystem prototype."],
[/build|ecosystem|what.*building/i,"The starter ecosystem includes this project hub, an AI guide prototype, a place for verified token information, and future community tools. The next step is connecting real services safely."],
[/token|mint|address|pump/i,"The project owner supplied this Solana mint address: EEdmpR5928RziGhdbnp9r5sKBqke1L4gkY9UuHempump. It is displayed as project-supplied, not independently verified. Check it on Solscan and confirm through the project's trusted official channels before trading or connecting a wallet."],
[/buy|price|market cap|investment/i,"I can't verify live price, liquidity or market cap from this demo. Crypto is risky and volatile; check independent on-chain sources and never invest money you can't afford to lose."],
[/community|join|troop/i,"The troop grows through memes, useful contributions, transparent updates and welcoming newcomers. Official community links will be added after verification."]
];
function answer(q){const match=replies.find(([pattern])=>pattern.test(q));return match?match[1]:"I'm a local demo, so I only know the starter project notes. Ask what APEGRV is, what's being built, or how to verify token details. A live AI connection has not been configured yet."}
function send(q){if(!q.trim())return;const u=document.createElement('div');u.className='bubble user';u.textContent=q;messages.append(u);const a=document.createElement('div');a.className='bubble ape';a.textContent=answer(q);messages.append(a);messages.scrollTop=messages.scrollHeight;}
form?.addEventListener('submit',e=>{e.preventDefault();send(input.value);input.value='';});
document.querySelectorAll('[data-prompt]').forEach(b=>b.addEventListener('click',()=>send(b.dataset.prompt)));
const APEGRV_MINT='EEdmpR5928RziGhdbnp9r5sKBqke1L4gkY9UuHempump';
const fmtUsd=value=>{const n=Number(value);if(!Number.isFinite(n))return '—';if(n===0)return '$0';return n<0.0001?'$'+n.toFixed(10):n<1?'$'+n.toFixed(6):'$'+n.toLocaleString('en-US',{maximumFractionDigits:4});};
const fmtCompact=value=>{const n=Number(value);return Number.isFinite(n)?'$'+n.toLocaleString('en-US',{notation:'compact',maximumFractionDigits:2}):'—';};
async function refreshMarket(){
 const status=document.querySelector('#market-status'),button=document.querySelector('#refresh-market');
 if(!status)return;status.className='market-status';status.textContent='Fetching public market data from DexScreener…';if(button)button.disabled=true;
 try{
  const response=await fetch('https://api.dexscreener.com/latest/dex/tokens/'+APEGRV_MINT,{headers:{accept:'application/json'}});
  if(!response.ok)throw new Error('Market-data provider returned HTTP '+response.status);
  const payload=await response.json();
  const pairs=(payload.pairs||[]).filter(p=>p.chainId==='solana'&&p.baseToken?.address===APEGRV_MINT);
  if(!pairs.length)throw new Error('No Solana pair was returned for this mint. Check the address and provider availability.');
  pairs.sort((a,b)=>(Number(b.liquidity?.usd)||0)-(Number(a.liquidity?.usd)||0));
  const pair=pairs[0],change=Number(pair.priceChange?.h24);
  const values={'market-price':fmtUsd(pair.priceUsd),'market-change':Number.isFinite(change)?(change>0?'+':'')+change.toFixed(2)+'%':'—','market-liquidity':fmtCompact(pair.liquidity?.usd),'market-volume':fmtCompact(pair.volume?.h24),'market-fdv':fmtCompact(pair.fdv??pair.marketCap),'market-pair':pair.dexId||'Solana'};
  Object.entries(values).forEach(([id,value])=>{const el=document.getElementById(id);if(el)el.textContent=value;});
  const changeEl=document.getElementById('market-change');if(changeEl){changeEl.classList.remove('positive','negative');if(Number.isFinite(change))changeEl.classList.add(change>=0?'positive':'negative');}
  const link=document.getElementById('market-source');if(link&&pair.url)link.href=pair.url;
  status.className='market-status ok';status.textContent='Updated '+new Date().toLocaleTimeString()+' · '+pairs.length+' Solana pair(s) found · source: DexScreener';
 }catch(error){status.className='market-status error';status.textContent='Live data unavailable: '+error.message+' Use the explorer link to inspect the mint manually.';}
 finally{if(button)button.disabled=false;}
}
document.querySelector('#refresh-market')?.addEventListener('click',refreshMarket);
refreshMarket();
