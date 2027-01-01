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