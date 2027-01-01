const year=document.querySelector('#year');if(year)year.textContent=new Date().getFullYear();
const menu=document.querySelector('.menu');menu?.addEventListener('click',()=>document.querySelector('.topbar nav')?.classList.toggle('open'));
const form=document.querySelector('#chat-form'),input=document.querySelector('#chat-input'),messages=document.querySelector('#messages');
const AI_ENDPOINT=document.querySelector('meta[name="apegrv-ai-endpoint"]')?.content.trim();
const chatHistory=[];
const replies=[
[/what is apegrv|what is aldergrove/i,"APEGRV is the Aldergrove Ape community project, inspired by Edmonton pride, winter grit and meme culture. This site is an early ecosystem prototype."],
[/build|ecosystem|what.*building/i,"The ecosystem includes this project hub, an AI guide, verified token information and planned community tools."],
[/token|mint|address|pump/i,"The project owner supplied this Solana mint: EEdmpR5928RziGhdbnp9r5sKBqke1L4gkY9UuHempump. It is not independently verified here. Confirm it through trusted project channels and an explorer before trading."],
[/buy|price|market cap|investment/i,"I can't provide a verified trading signal. Crypto assets are volatile; check independent on-chain sources and never invest money you cannot afford to lose."],
[/community|join|troop/i,"The troop grows through memes, useful contributions, transparent updates and welcoming newcomers. Official community links will be added after verification."]
];
function localAnswer(q){const match=replies.find(([pattern])=>pattern.test(q));return match?match[1]:"I'm running in local fallback mode. Ask what APEGRV is, what's being built, or how to verify token details. The hosted AI endpoint is not configured yet.";}
function addBubble(text,kind='ape'){const node=document.createElement('div');node.className='bubble '+kind;node.textContent=text;messages.append(node);messages.scrollTop=messages.scrollHeight;return node;}
async function send(q){
 q=q.trim();if(!q)return;
 addBubble(q,'user');chatHistory.push({role:'user',content:q});
 const pending=addBubble('Thinking…');
 const submit=form?.querySelector('button');if(submit)submit.disabled=true;if(input)input.disabled=true;
 try{
  if(!AI_ENDPOINT){pending.textContent=localAnswer(q);return;}
  const response=await fetch(AI_ENDPOINT,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({messages:chatHistory.slice(-12)}),signal:AbortSignal.timeout(30000)});
  const data=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(data.error||'AI service returned HTTP '+response.status);
  if(typeof data.reply!=='string'||!data.reply.trim())throw new Error('AI service returned an empty response');
  pending.textContent=data.reply;chatHistory.push({role:'assistant',content:data.reply});
 }catch(error){pending.textContent='APE AI connection issue: '+error.message+' — local project guide: '+localAnswer(q);}
 finally{if(submit)submit.disabled=false;if(input)input.disabled=false;if(input)input.focus();messages.scrollTop=messages.scrollHeight;}
}
form?.addEventListener('submit',e=>{e.preventDefault();send(input.value);input.value='';});
document.querySelectorAll('[data-prompt]').forEach(b=>b.addEventListener('click',()=>send(b.dataset.prompt)));
const chatState=document.querySelector('.chat-head small');if(chatState)chatState.textContent=AI_ENDPOINT?'HOSTED AI · CONNECTING':'LOCAL FALLBACK · AI NOT CONFIGURED';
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
