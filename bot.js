if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(()=>{});
let deferredPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault(); deferredPrompt = e;
  el('btnInstallApp')?.classList.remove('hidden');
});

const el = (id) => document.getElementById(id);
let currentBotPage = localStorage.getItem('eric_active_bot_page') || 'endgame';

function getSastHour() {
  try {
    const p = new Intl.DateTimeFormat('en-GB', { timeZone:'Africa/Johannesburg', hour:'2-digit', hour12:false }).formatToParts(new Date());
    return parseInt(p.find(x => x.type === 'hour')?.value || '12', 10);
  } catch(e) { return new Date().getHours(); }
}
function getTimeWord() { const h = getSastHour(); return (h>=5&&h<12)?'Good morning':(h<17?'Good afternoon':'Good evening'); }

function doEricLogin() {
  const ov = el('loginOverlay');
  const savedPin = localStorage.getItem('eg_pin') || '';
  if (savedPin && el('loginPinInp').value.trim() !== savedPin) {
    el('loginErr').textContent = 'Incorrect PIN!';
    el('loginErr').classList.remove('hidden');
    return;
  }
  const name = el('loginNameInp').value.trim() || 'Eric';
  if (el('inpUserName')) el('inpUserName').value = name;
  if (el('eg_userName')) el('eg_userName').value = name;
  ov.style.display = 'none';
  ov.classList.add('hidden');
  try { saveAllSettings(); } catch(e) {}
  try { currentBotPage === 'endgame' ? egSpeakGreeting(true) : speakGreeting(true); } catch(e) {}
  try { if (el('eg_metaToken').value.trim() && !metaRpcConn) connectMt5(true); } catch(e) {}
}

function lockApp() {
  const pin = localStorage.getItem('eg_pin') || '';
  el('loginPinWrap').classList.toggle('hidden', !pin);
  el('loginPinInp').value = '';
  el('loginErr').classList.add('hidden');
  el('loginTitle').textContent = `${getTimeWord()}, ${el('inpUserName').value || 'Eric'}`;
  el('loginOverlay').style.display = 'flex';
  el('loginOverlay').classList.remove('hidden');
}

function switchBotPage(page) {
  currentBotPage = page; localStorage.setItem('eric_active_bot_page', page);
  el('page-endgame').classList.toggle('hidden', page !== 'endgame');
  el('page-villain').classList.toggle('hidden', page !== 'villain');
  if (page === 'endgame') {
    el('btnSwitchEndgame').className = 'py-1.5 rounded-lg bg-emerald-500 text-black';
    el('btnSwitchVillain').className = 'py-1.5 rounded-lg text-slate-400';
    el('hdrDot').className = 'w-2.5 h-2.5 rounded-full bg-emerald-400';
    el('hdrBrandLabel').textContent = 'ENDGAME V2.0';
    el('metaThemeColor').setAttribute('content', '#10b981');
    egUpdateGreetingText();
  } else {
    el('btnSwitchVillain').className = 'py-1.5 rounded-lg pv-bg text-white';
    el('btnSwitchEndgame').className = 'py-1.5 rounded-lg text-slate-400';
    el('hdrDot').className = 'w-2.5 h-2.5 rounded-full pv-bg';
    el('hdrBrandLabel').textContent = el('inpBrandName')?.value || 'VILLAIN PRO';
    el('metaThemeColor').setAttribute('content', localStorage.getItem('pv_hex') || '#ef4444');
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
function openActiveAiModal() { currentBotPage === 'endgame' ? el('eg_aiModal').classList.remove('hidden') : el('aiModal').classList.remove('hidden'); }

// ==================== SHARED BROKER & MARKET DATA ====================
const SA_BROKERS = { exness:{servers:['Exness-MT5Real9','Exness-MT5Trial9','Exness-MT5Real','Exness-MT5Trial'],suffix:'m'}, deriv:{servers:['Deriv-Server','Deriv-Demo'],suffix:''}, weltrade:{servers:['Weltrade-Live','Weltrade-Demo'],suffix:''}, hfm:{servers:['HFMarketsSA-Live','HFMarketsSA-Demo'],suffix:''}, xm:{servers:['XMGlobal-MT5'],suffix:''}, tickmill:{servers:['Tickmill-Live'],suffix:''}, pepperstone:{servers:['Pepperstone-MT5-Live01'],suffix:''}, vantage:{servers:['VantageInternational-Live'],suffix:''}, fbs:{servers:['FBS-Real'],suffix:''}, justmarkets:{servers:['JustMarkets-Live'],suffix:''}, octa:{servers:['OctaFX-Real'],suffix:''}, custom:{servers:[],suffix:''} };
const DERIV_MAP = { V75:'R_75', 'V75(1S)':'1HZ75V', V100:'R_100', STEP:'STPUSD' };
const TF_SECONDS = { '5m':300,'15m':900,'30m':1800,'1h':3600,'4h':14400,'1d':86400 };
const SYMBOL_ALIASES = { USTEC:['USTECm','USTEC','NAS100m','NAS100'], US30:['US30m','US30'], DE30:['DE30m','DE30','GER40m'], XAUUSD:['XAUUSDm','XAUUSD','GOLDm'], BTCUSD:['BTCUSDm','BTCUSD'], V75:['Volatility 75 Index','R_75'], 'V75(1S)':['Volatility 75 (1s) Index','1HZ75V'], V100:['Volatility 100 Index','R_100'], STEP:['Step Index','STPUSD'] };
const FEED_ALIASES = { USTEC:['USTEC','US100','NAS100'], DE30:['DE30','GER40'], US30:['US30','DJ30'] };
const ASSETS_META = {
  EURUSD:{pip:0.0001,dec:5,start:1.085}, GBPUSD:{pip:0.0001,dec:5,start:1.265}, GBPJPY:{pip:0.01,dec:3,start:192.5},
  XAUUSD:{pip:0.1,dec:2,start:2650}, US30:{pip:1,dec:1,start:43800}, USTEC:{pip:1,dec:1,start:20800},
  DE30:{pip:1,dec:1,start:19500}, BTCUSD:{pip:1,dec:2,start:95000}, V75:{pip:1,dec:2,start:185000},
  'V75(1s)':{pip:1,dec:2,start:185000}, V100:{pip:1,dec:2,start:2500}, STEP:{pip:0.1,dec:1,start:8500}
};

let metaRpcConn = null, metaAccountObj = null, brokerSymbols = [], mt5Platform = localStorage.getItem('gv_plat') || 'mt5';

function setPlatform(p) {
  mt5Platform = p; localStorage.setItem('gv_plat', p);
  el('eg_platMt4').className = p==='mt4' ? 'py-1.5 rounded-lg font-bold bg-emerald-500 text-black' : 'py-1.5 rounded-lg font-bold text-slate-400';
  el('eg_platMt5').className = p==='mt5' ? 'py-1.5 rounded-lg font-bold bg-emerald-500 text-black' : 'py-1.5 rounded-lg font-bold text-slate-400';
  el('btnPlatMt4').className = p==='mt4' ? 'py-1.5 rounded-lg font-bold pv-bg text-white' : 'py-1.5 rounded-lg font-bold text-slate-400';
  el('btnPlatMt5').className = p==='mt5' ? 'py-1.5 rounded-lg font-bold pv-bg text-white' : 'py-1.5 rounded-lg font-bold text-slate-400';
}

function syncBrokerInputs(src, updateServer = false) {
  const pairs = [['eg_brokerPreset','mt5BrokerPreset'], ['eg_mt5Login','mt5Login'], ['eg_mt5Pass','mt5Password'], ['eg_mt5Server','mt5Server'], ['eg_metaToken','inpMetaToken'], ['eg_metaAccId','inpMetaAccountId']];
  pairs.forEach(([a, b]) => { if (src === 'eg') el(b).value = el(a).value; else el(a).value = el(b).value; });
  if (updateServer) {
    const brk = el('eg_brokerPreset').value, b = SA_BROKERS[brk];
    if (b?.servers.length) {
      el('eg_mt5Server').value = b.servers[0]; el('mt5Server').value = b.servers[0];
      el('saServerList').innerHTML = b.servers.map(s=>`<option value="${s}"></option>`).join('');
    }
  }
  saveAllSettings();
}

async function waitForMetaApiSdk(maxMs = 12000) {
  const start = Date.now();
  while (typeof MetaApi === 'undefined' && Date.now() - start < maxMs) await new Promise(r => setTimeout(r, 400));
  return typeof MetaApi !== 'undefined';
}

async function connectMt5(silent = false) {
  const login = el('eg_mt5Login').value.trim(), pass = el('eg_mt5Pass').value, server = el('eg_mt5Server').value.trim();
  const accId = el('eg_metaAccId').value.trim().replace(/\s+/g, ''), token = el('eg_metaToken').value.trim().replace(/\s+/g, '');
  if (!token) { el('hdrConnPill').textContent = '● OFFLINE'; if (!silent) alert('Paste Host Robot Key (MetaApi Token) first.'); return; }
  el('hdrConnPill').textContent = '● CONNECTING';
  if (!silent) { el('eg_btnConnect').textContent = 'CONNECTING...'; el('btnConnectMt5').textContent = 'CONNECTING...'; }
  if (!(await waitForMetaApiSdk(12000))) { el('hdrConnPill').textContent = '● OFFLINE'; if (!silent) alert('MetaApi SDK still loading. Try again.'); return; }
  try {
    const Sdk = MetaApi.default || MetaApi, api = new Sdk(token);
    let acc = accId ? await api.metatraderAccountApi.getAccount(accId) : null;
    if (!acc && login) {
      const list = await api.metatraderAccountApi.getAccountsWithInfiniteScrollPagination();
      acc = (list || []).find(a => String(a.login) === String(login));
    }
    if (!acc) {
      if (silent) { el('hdrConnPill').textContent = '● OFFLINE'; return; }
      if (!login || !pass || !server) throw new Error('Enter Login, Password & Server.');
      acc = await api.metatraderAccountApi.createAccount({ login, password:pass, name:`${server}-${login}`, server, platform:mt5Platform, magic:123456, type:'cloud-g2' });
    }
    metaAccountObj = acc;
    el('eg_metaAccId').value = acc.id; syncBrokerInputs('eg');
    if (acc.state !== 'DEPLOYED') await acc.deploy();
    await acc.waitConnected();
    metaRpcConn = acc.getRPCConnection();
    await metaRpcConn.connect(); await metaRpcConn.waitSynchronized();
    try { brokerSymbols = (await metaRpcConn.getSymbols()) || []; el('brokerSymbolsList').innerHTML = brokerSymbols.map(s=>`<option value="${s}"></option>`).join(''); } catch(e){}

    ['hdrConnPill','eg_mt5Badge','mt5ConnBadge'].forEach(id => {
      el(id).textContent = '● CONNECTED';
      el(id).className = 'px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30';
    });
    el('eg_connectedBox').classList.remove('hidden'); el('mt5ConnectedBox').classList.remove('hidden');
    const msg = `Connected: ${acc.server} (${acc.login}) • ${brokerSymbols.length} symbols ✓`;
    el('eg_connNotice').textContent = msg; el('mt5LiveNotice').textContent = msg;
    await syncMt5Account();
    showToast('MetaTrader Connected', `${acc.server} (${acc.login})`);
  } catch(e) {
    el('hdrConnPill').textContent = '● OFFLINE';
    if (!silent) alert('Broker Error: ' + (e.message || e));
  } finally {
    el('eg_btnConnect').textContent = 'CONNECT TO METATRADER'; el('btnConnectMt5').textContent = 'CONNECT TO BROKER';
  }
}

async function syncMt5Account() {
  if (!metaRpcConn) return;
  try {
    const [a, pos] = await Promise.all([metaRpcConn.getAccountInformation(), metaRpcConn.getPositions()]);
    el('eg_accBal').textContent = `$${Number(a.balance).toFixed(2)}`; el('mt5Bal').textContent = el('eg_accBal').textContent;
    el('eg_accEq').textContent  = `$${Number(a.equity).toFixed(2)}`;  el('mt5Eq').textContent  = el('eg_accEq').textContent;
    el('eg_accFree').textContent = `$${Number(a.freeMargin).toFixed(2)}`; el('mt5Free').textContent = el('eg_accFree').textContent;
    const pList = Array.isArray(pos) ? pos : [];
    const html = pList.length ? pList.map(p => {
      const isBuy = (p.type||'').includes('BUY'), pr = Number(p.profit||0);
      return `<div class="p-2.5 rounded-xl bg-black/60 border border-white/10 flex justify-between items-center">
        <div><div class="mono font-bold text-white">${p.symbol} <span class="${isBuy?'text-emerald-400':'text-rose-400'}">${isBuy?'BUY':'SELL'} ${p.volume}</span></div>
        <div class="text-[10px] text-slate-400 mono">Open:${p.openPrice} SL:${p.stopLoss||'—'} TP:${p.takeProfit||'—'}</div></div>
        <div class="text-right space-y-1"><div class="mono font-bold ${pr>=0?'text-emerald-300':'text-rose-300'}">${pr>=0?'+':''}$${pr.toFixed(2)}</div>
        <div class="flex gap-1"><button onclick="movePosBE('${p.id}',${p.openPrice},${p.takeProfit||0})" class="px-2 py-0.5 rounded bg-white/10 text-emerald-300 text-[10px]">BE</button>
        <button onclick="closePos('${p.id}')" class="px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 text-[10px]">Close</button></div></div></div>`;
    }).join('') : '<div class="text-slate-500">No open MT4/MT5 positions.</div>';
    el('eg_mt5Positions').innerHTML = html; el('mt5PositionsList').innerHTML = html;
  } catch(e){}
}
async function movePosBE(id, openP, tp) { if(!metaRpcConn)return; try{await metaRpcConn.modifyPosition(id,Number(openP),tp?Number(tp):undefined);showToast('Breakeven','SL moved to entry');syncMt5Account();}catch(e){alert(e.message);} }
async function closePos(id) { if(metaRpcConn&&confirm('Close trade?')){await metaRpcConn.closePosition(id);showToast('Closed','Trade closed');syncMt5Account();} }
function logoutMt5() { metaRpcConn=null; metaAccountObj=null; brokerSymbols=[]; ['hdrConnPill','eg_mt5Badge','mt5ConnBadge'].forEach(id=>el(id).textContent='● OFFLINE'); el('eg_connectedBox').classList.add('hidden'); el('mt5ConnectedBox').classList.add('hidden'); }

function resolveBrokerSymbol(s) {
  const c = (s||'XAUUSD').replace(/[^A-Za-z0-9()]/g,'').toUpperCase();
  if (!brokerSymbols.length) return { symbol: c + (SA_BROKERS[el('eg_brokerPreset').value]?.suffix||''), verified:false };
  for (const a of (SYMBOL_ALIASES[c]||[c+'m',c+'c',c])) { const m = brokerSymbols.find(x=>x.toUpperCase()===a.toUpperCase()); if (m) return {symbol:m,verified:true}; }
  const part = brokerSymbols.find(x=>x.toUpperCase().startsWith(c));
  return part ? {symbol:part,verified:true} : {symbol:c,verified:false};
}

function fetchDerivCandles(ds,tf,lim=180){return new Promise((res,rej)=>{const ws=new WebSocket('wss://ws.derivws.com/websockets/v3?app_id=1089');const t=setTimeout(()=>{ws.close();rej(new Error('Deriv timeout'));},7000);ws.onopen=()=>ws.send(JSON.stringify({ticks_history:ds,adjust_start_time:1,count:lim,end:'latest',granularity:TF_SECONDS[tf]||900,style:'candles'}));ws.onmessage=(e)=>{clearTimeout(t);const d=JSON.parse(e.data);ws.close();if(d.error)return rej(new Error(d.error.message));res((d.candles||[]).map(c=>({time:Number(c.epoch),open:Number(c.open),high:Number(c.high),low:Number(c.low),close:Number(c.close)})).sort((a,b)=>a.time-b.time));};});}
async function fetchOhlcBars(sym,tf,lim=180){
  const cl=sym.trim().toUpperCase();
  if(DERIV_MAP[cl])return await fetchDerivCandles(DERIV_MAP[cl],tf,lim);
  for(const c of (FEED_ALIASES[cl]||[cl])){try{const r=await fetch(`https://biquote.io/api/${encodeURIComponent(c)}/ohlc?interval=${tf}&limit=${lim}`);if(r.ok){const d=await r.json(),arr=(d.bars||[]).map(b=>({time:Math.floor(Date.parse(b.openTime)/1000),open:Number(b.open),high:Number(b.high),low:Number(b.low),close:Number(b.close)})).filter(x=>!isNaN(x.time)).sort((a,b)=>a.time-b.time);if(arr.length)return arr;}}catch(e){}}
  if(cl==='BTCUSD'){const r=await fetch(`https://api.binance.com/api/v3/klines?symbol=BTCUSDT&interval=${tf}&limit=${lim}`);if(r.ok)return(await r.json()).map(x=>({time:Math.floor(x[0]/1000),open:Number(x[1]),high:Number(x[2]),low:Number(x[3]),close:Number(x[4])}));}
  if(metaAccountObj){try{const rs=resolveBrokerSymbol(sym).symbol;const c=await metaAccountObj.getHistoricalCandles(rs,tf,new Date(Date.now()-lim*(TF_SECONDS[tf]||900)*1000),lim);if(Array.isArray(c)&&c.length)return c.map(x=>({time:Math.floor(Date.parse(x.time)/1000),open:Number(x.open),high:Number(x.high),low:Number(x.low),close:Number(x.close)}));}catch(e){}}
  throw new Error(`Feed unavailable for ${cl}`);
}

// ==================== ENDGAME V2.0 ENGINE ====================
function egSwitchTab(tab) {
  ['robot','scanner','broker','setup'].forEach(t => {
    el(`eg-tab-${t}`).classList.toggle('hidden', t !== tab);
    el(`eg_nav_${t}`).className = t === tab ? 'py-1.5 rounded-xl text-emerald-400 bg-emerald-500/15' : 'py-1.5 rounded-xl text-slate-400';
  });
  if (tab === 'scanner') setTimeout(() => { if (!egScanChart) egInitScanChart(); if (!egScanBars.length) egLoadScanChart(); }, 60);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

const egState = { running:false, viewSymbol:'EURUSD', timer:null, balance:1000, equity:1000, trades:[], nextId:1, hourlyTs:[], rivers:{} };
class ShadowRiverState {
  constructor(sym) {
    const c = ASSETS_META[sym] || ASSETS_META.EURUSD;
    this.sym = sym; this.pip = c.pip; this.dec = c.dec; this.price = c.start;
    this.drift = 0.7; this.zone = 1; this.anchor = c.start; this.extreme = c.start;
    this.macroZone = 1; this.macroExtreme = c.start; this.bricks = [];
    this.layers = { BoS:false, OB:false, FVG:false, LIQ:false, MTF:false };
    for (let i = 0; i < 24; i++) this.onTick(this.nextSimPrice());
  }
  nextSimPrice() {
    if (Math.random() < 0.07) this.drift = (Math.random() < 0.5 ? -1 : 1) * (0.8 + Math.random() * 1.4);
    this.price = Number((this.price + (this.drift + (Math.random() - 0.5) * 3.2) * (this.pip * 2.5)).toFixed(this.dec));
    return this.price;
  }
  onTick(mid) {
    this.price = Number(mid.toFixed(this.dec));
    const pipStep = Math.max(2, parseFloat(el('eg_pipStepInp')?.value || '8')) * this.pip;
    const revDist = Math.max(5, parseFloat(el('eg_revPipsInp')?.value || '20')) * this.pip;
    const macroRev = revDist * 2.5;
    if (this.macroZone === 1) { if (this.price > this.macroExtreme) this.macroExtreme = this.price; if (this.price <= this.macroExtreme - macroRev) { this.macroZone = -1; this.macroExtreme = this.price; } }
    else { if (this.price < this.macroExtreme) this.macroExtreme = this.price; if (this.price >= this.macroExtreme + macroRev) { this.macroZone = 1; this.macroExtreme = this.price; } }
    let moved = Math.abs(this.price - this.anchor) >= pipStep * 0.45, yPct = 85;
    if (this.zone === 1) {
      if (this.price > this.extreme) this.extreme = this.price;
      const pull = this.extreme - this.price;
      if (pull >= revDist) { this.zone = -1; this.extreme = this.price; this.anchor = this.price; yPct = 14; moved = true; }
      else yPct = 95 - Math.min(1, pull / revDist) * 21;
    } else {
      if (this.price < this.extreme) this.extreme = this.price;
      const bounce = this.price - this.extreme;
      if (bounce >= revDist) { this.zone = 1; this.extreme = this.price; this.anchor = this.price; yPct = 86; moved = true; }
      else yPct = 5 + Math.min(1, bounce / revDist) * 21;
    }
    if (moved || this.bricks.length < 3) {
      this.anchor = this.price;
      this.bricks.push({ price: this.price, yPct: Number(yPct.toFixed(1)), dir: this.zone });
      if (this.bricks.length > 34) this.bricks.shift();
    }
    const rec = this.bricks.slice(-14);
    if (rec.length >= 8) {
      const last = rec[rec.length - 1], prevP = rec.slice(0, -2).map(b => b.price);
      this.layers = {
        BoS: this.zone === 1 ? last.price >= Math.max(...prevP) - pipStep * 0.5 : last.price <= Math.min(...prevP) + pipStep * 0.5,
        OB:  rec.some(b => b.dir !== this.zone),
        FVG: rec.slice(-3).every(b => b.dir === this.zone),
        LIQ: this.zone === 1 ? rec.slice(-4).some(b => b.yPct < 82 && last.yPct > 84) : rec.slice(-4).some(b => b.yPct > 18 && last.yPct < 16),
        MTF: this.zone === this.macroZone,
      };
    }
  }
}
Object.keys(ASSETS_META).forEach(s => { egState.rivers[s] = new ShadowRiverState(s); });

function egUpdateGreetingText() { el('eg_greetingBanner').textContent = `👋 ${getTimeWord()}, ${(el('inpUserName')?.value||'Eric').trim()}! I am EndGame V2.0.`; }
function egSpeakGreeting(force=false) {
  const msg = `${getTimeWord()}, ${(el('inpUserName')?.value||'Eric').trim()}! Welcome back, my creator. I am EndGame V2.0, online and ready.`;
  egUpdateGreetingText(); if (force) { const p=voiceEnabled; voiceEnabled=true; speakText(msg); voiceEnabled=p; } else speakText(msg);
}
function egLog(m) { el('eg_logBox').innerHTML = `<div><span class="text-emerald-400">[${new Date().toLocaleTimeString()}]</span> ${m}</div>` + el('eg_logBox').innerHTML; }
function egSelectView(sym) { if (ASSETS_META[sym]) { egState.viewSymbol = sym; egRenderDashboard(); } }
function egDrawRiverSvg(river) {
  const svg = el('eg_riverSvg'), W = 340, H = 140, px = 14, py = 12;
  let html = `<rect x="0" y="0" width="${W}" height="${H*0.32}" fill="rgba(16,185,129,0.13)"/><rect x="0" y="${H*0.68}" width="${W}" height="${H*0.32}" fill="rgba(239,68,68,0.13)"/><line x1="0" y1="${H*0.5}" x2="${W}" y2="${H*0.5}" stroke="rgba(255,255,255,0.12)" stroke-dasharray="4 4"/>`;
  const pts = river.bricks;
  if (pts.length >= 2) {
    const c = pts.map((b, i) => ({ x: px + (i/(pts.length-1))*(W-px*2), y: H-py-(b.yPct/100)*(H-py*2), dir: b.dir }));
    for (let i = 1; i < c.length; i++) {
      const p1 = c[i-1], p2 = c[i], col = p2.dir === 1 ? '#22c55e' : '#ef4444';
      html += `<path d="M ${p1.x} ${p1.y} Q ${(p1.x+p2.x)/2} ${p1.y}, ${p2.x} ${p2.y}" fill="none" stroke="${col}" stroke-width="2.5"/><circle cx="${p2.x}" cy="${p2.y}" r="2.6" fill="${col}"/>`;
    }
  }
  svg.innerHTML = html;
}
function egRenderDashboard() {
  const sym = egState.viewSymbol, r = egState.rivers[sym];
  el('eg_chartTitle').textContent = `${sym} · Pure Pip Shadow River`;
  el('eg_livePrice').textContent = r.price.toFixed(r.dec);
  el('eg_livePrice').className = `mono text-lg font-black ${r.zone===1?'text-emerald-400':'text-rose-400'}`;
  el('eg_zoneBadge').textContent = r.zone === 1 ? 'TOP GREEN' : 'BOTTOM RED';
  el('eg_zoneBadge').className = `px-3 py-1 rounded-full text-[10px] font-extrabold border ${r.zone===1?'bg-emerald-500/15 border-emerald-500/40 text-emerald-300':'bg-rose-500/15 border-rose-500/40 text-rose-300'}`;
  el('eg_riverAdvice').textContent = r.zone === 1 ? `🟢 Holding BUY in TOP Green Area on ${sym}` : `🔴 Holding SELL in BOTTOM Red Area on ${sym}`;
  egDrawRiverSvg(r);
  const ids = { BoS:'eg_L1', OB:'eg_L2', FVG:'eg_L3', LIQ:'eg_L4', MTF:'eg_L5' }; let ok = 0;
  Object.entries(ids).forEach(([k, id]) => { const p = r.layers[k]; if (p) ok++; el(id).className = p ? 'p-2 rounded-xl bg-emerald-500/20 border border-emerald-500/60' : 'p-2 rounded-xl bg-black/60 border border-white/10'; el(id).firstElementChild.className = `text-[11px] font-black ${p?'text-emerald-300':'text-slate-400'}`; });
  el('eg_layerCount').textContent = `${ok} / 5`;
  egState.hourlyTs = egState.hourlyTs.filter(ts => Date.now() - ts < 3600000);
  el('eg_hrVal').textContent = `${egState.hourlyTs.length} / 10`;
  el('eg_balVal').textContent = `$${egState.balance.toFixed(2)}`;
  el('eg_eqVal').textContent = `$${egState.equity.toFixed(2)}`;
  el('eg_tradesBox').innerHTML = egState.trades.length ? egState.trades.slice(0, 5).map(t => `<div class="p-2 rounded-xl bg-black/60 border border-white/10 flex justify-between"><div><b class="text-white">${t.symbol}</b> <span class="${t.side==='BUY'?'text-emerald-400':'text-rose-400'}">${t.side}</span> ${t.lots}</div><div class="mono ${t.pnl>=0?'text-emerald-400':'text-rose-400'}">${t.pnl>=0?'+':''}$${t.pnl.toFixed(2)} (${t.status})</div></div>`).join('') : '<div class="text-slate-500">No EndGame trades yet.</div>';
}
async function egFetchTick(sym) {
  if (el('eg_modeSel').value === 'LIVE_MT5' && metaRpcConn) {
    const res = resolveBrokerSymbol(sym);
    if (res.verified) { try { const p = await metaRpcConn.getSymbolPrice(res.symbol); if (p?.bid && p?.ask) return (Number(p.bid)+Number(p.ask))/2; } catch(e){} }
  }
  return egState.rivers[sym].nextSimPrice();
}
async function egCycle() {
  if (!egState.running) return;
  const pairs = [...new Set([el('eg_pair1').value, el('eg_pair2').value].filter(p => p && p !== 'NONE'))].slice(0, 2);
  const lots = Math.max(0.01, Math.min(10, parseFloat(el('eg_lotInp').value || '0.05')));
  let flt = 0;
  for (const sym of pairs) {
    const r = egState.rivers[sym], mid = await egFetchTick(sym); r.onTick(mid);
    const open = egState.trades.filter(t => t.symbol === sym && t.status === 'OPEN'), target = r.zone === 1 ? 'BUY' : 'SELL';
    for (const t of open) {
      t.pnl = Number((((t.side==='BUY'?(mid-t.entry):(t.entry-mid))/r.pip)*lots*10).toFixed(2)); flt += t.pnl;
      if (t.side !== target) { t.status = 'CLOSED'; egState.balance = Number((egState.balance + t.pnl).toFixed(2)); egLog(`Closed ${t.side} ${sym} (${t.pnl>=0?'+':''}$${t.pnl})`); }
    }
    const hasSame = egState.trades.some(t => t.symbol === sym && t.status === 'OPEN' && t.side === target);
    const pass = el('eg_ruleSel').value === 'STRICT_5' ? Object.values(r.layers).every(Boolean) : (r.layers.MTF && (r.layers.BoS || r.layers.OB));
    if (!hasSame && pass && egState.hourlyTs.length < 10) {
      const rev = parseFloat(el('eg_revPipsInp').value || '20') * r.pip;
      const sl = Number((target==='BUY'?mid-rev:mid+rev).toFixed(r.dec)), tp = Number((target==='BUY'?mid+rev*2.5:mid-rev*2.5).toFixed(r.dec));
      let ok = true;
      if (el('eg_modeSel').value === 'LIVE_MT5') {
        if (!metaRpcConn) { ok = false; egLog(`Skip ${sym}: Connect Broker first.`); }
        else { try { const rs = resolveBrokerSymbol(sym).symbol; target==='BUY' ? await metaRpcConn.createMarketBuyOrder(rs,lots,sl,tp,{comment:'EndGameV2'}) : await metaRpcConn.createMarketSellOrder(rs,lots,sl,tp,{comment:'EndGameV2'}); } catch(e){ ok=false; egLog(e.message); } }
      }
      if (ok) { egState.trades.unshift({ id:egState.nextId++, symbol:sym, side:target, entry:mid, lots, status:'OPEN', pnl:0 }); egState.hourlyTs.push(Date.now()); egLog(`⚡ ${target} ${lots} ${sym} @ ${mid}`); speakText(`Eric, EndGame V2 opened ${target} on ${sym}.`); }
    }
  }
  egState.equity = Number((egState.balance + flt).toFixed(2)); egRenderDashboard();
}
function egStartBot() { if (egState.running) return; egState.running = true; el('eg_statusBadge').textContent = '● RUNNING'; el('eg_statusBadge').className = 'px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-emerald-500/20 text-emerald-300 animate-pulse'; egLog('Started by Eric.'); speakText('EndGame V2.0 activated, Eric.'); egCycle(); egState.timer = setInterval(egCycle, 1200); }
function egStopBot() { egState.running = false; clearInterval(egState.timer); egState.timer = null; el('eg_statusBadge').textContent = '● PAUSED'; el('eg_statusBadge').className = 'px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-white/5 text-slate-400'; egLog('Paused.'); }

// ENDGAME SHADOW RIVER SCANNER
let egScanChart = null, egScanCandles = null, egScanRiverLine = null, egScanBars = [], egScanLines = [], egScanDir = 'WAIT';
function egInitScanChart() {
  if (egScanChart || typeof LightweightCharts === 'undefined') return;
  egScanChart = LightweightCharts.createChart(el('eg_scanChartBox'), { width:el('eg_scanChartBox').clientWidth||330, height:250, layout:{background:{color:'#050806'},textColor:'#94a3b8'}, grid:{vertLines:{color:'rgba(255,255,255,0.04)'},horzLines:{color:'rgba(255,255,255,0.04)'}}, timeScale:{timeVisible:true,secondsVisible:false} });
  egScanCandles = egScanChart.addCandlestickSeries({ upColor:'#10b981', downColor:'#f43f5e', borderUpColor:'#10b981', borderDownColor:'#f43f5e', wickUpColor:'#10b981', wickDownColor:'#f43f5e' });
  egScanRiverLine = egScanChart.addLineSeries({ lineWidth:2.5, priceLineVisible:false });
}
function computeShadowRiverOverlay(bars, sym) {
  let trSum = 0;
  for (let i = 1; i < Math.min(bars.length, 15); i++) trSum += Math.max(bars[i].high-bars[i].low, Math.abs(bars[i].high-bars[i-1].close), Math.abs(bars[i].low-bars[i-1].close));
  const atr = (trSum / Math.max(1, Math.min(bars.length - 1, 14))) || (bars[0].close * 0.002);
  const revDist = Math.max(atr * 1.6, (parseFloat(el('eg_revPipsInp').value||'20') * (ASSETS_META[sym]?.pip || 0.0001)));
  let zone = 1, extreme = bars[0].high, level = bars[0].high - revDist;
  const points = [];
  for (const b of bars) {
    if (zone === 1) { if (b.high > extreme) extreme = b.high; level = Math.max(level, extreme - revDist); if (b.close <= level) { zone = -1; extreme = b.low; level = extreme + revDist; } }
    else { if (b.low < extreme) extreme = b.low; level = Math.min(level, extreme + revDist); if (b.close >= level) { zone = 1; extreme = b.high; level = extreme - revDist; } }
    points.push({ time: b.time, value: level, color: zone === 1 ? '#22c55e' : '#ef4444' });
  }
  return { points, zone, level, revDist };
}
async function egLoadScanChart() {
  const sym = el('eg_scanPair').value, tf = el('eg_scanTf').value;
  el('eg_scanErr').classList.add('hidden'); el('eg_scanLiveBadge').textContent = 'Loading...';
  try {
    egScanBars = await fetchOhlcBars(sym, tf, 180);
    if (!egScanChart) egInitScanChart();
    egScanCandles.setData(egScanBars);
    egScanRiverLine.setData(computeShadowRiverOverlay(egScanBars, sym).points);
    egScanChart.timeScale().fitContent();
    el('eg_scanLiveBadge').textContent = egScanBars.at(-1).close;
    const m = resolveBrokerSymbol(sym);
    el('eg_execSymbol').value = m.symbol;
    el('eg_symMatchNote').textContent = brokerSymbols.length ? (m.verified ? `✓ Matched MT4/MT5 symbol: ${m.symbol}` : `⚠ Check symbol (${m.symbol})`) : 'Connect MT4/MT5 in Broker tab to execute live.';
  } catch(e) { el('eg_scanErr').textContent = e.message; el('eg_scanErr').classList.remove('hidden'); el('eg_scanLiveBadge').textContent = 'Offline'; }
}
el('eg_scanPair').addEventListener('change', egLoadScanChart);
el('eg_scanTf').addEventListener('change', egLoadScanChart);
async function egRunScanner() {
  const sym = el('eg_scanPair').value, tf = el('eg_scanTf').value;
  el('eg_scanOverlay').classList.remove('hidden');
  try {
    if (!egScanBars.length) await egLoadScanChart();
    const htf = (tf==='5m'||tf==='15m')?'1h':(tf==='30m'||tf==='1h')?'4h':'1d';
    const ltfRes = computeShadowRiverOverlay(egScanBars, sym);
    let htfZone = ltfRes.zone;
    try { htfZone = computeShadowRiverOverlay(await fetchOhlcBars(sym, htf, 120), sym).zone; } catch(e){}
    const b = egScanBars.slice(-30), last = b.at(-1), dir = ltfRes.zone, prior = b.slice(0, -3);
    const bos = dir===1 ? last.close > Math.max(...prior.map(x=>x.high))*0.9995 : last.close < Math.min(...prior.map(x=>x.low))*1.0005;
    const ob  = dir===1 ? b.slice(-10,-1).some(x=>x.close<x.open) : b.slice(-10,-1).some(x=>x.close>x.open);
    let fvg = false, liq = false;
    for (let i=2; i<b.length; i++) {
      if (dir===1 && b[i-2].high<b[i].low) fvg=true;
      if (dir===-1 && b[i-2].low>b[i].high) fvg=true;
      if (dir===1 && b[i].low<b[i-1].low && b[i].close>b[i-1].low) liq=true;
      if (dir===-1 && b[i].high>b[i-1].high && b[i].close<b[i-1].high) liq=true;
    }
    const mtf = (dir === htfZone), layers = [bos, ob, fvg, liq, mtf], names = ['BoS','OB','FVG','LIQ','MTF'];
    layers.forEach((ok, idx) => { const box = el(`eg_sL${idx+1}`); box.className = ok ? 'p-1.5 rounded-lg bg-emerald-500/20 border border-emerald-500/60 text-[10px] font-extrabold text-emerald-300' : 'p-1.5 rounded-lg bg-black/60 border border-white/10 text-[10px] font-bold text-slate-500'; box.textContent = names[idx]; });
    const score = layers.filter(Boolean).length, dec = ASSETS_META[sym]?.dec || 2;
    const sig = (score >= 3 && mtf) ? (dir === 1 ? 'BUY' : 'SELL') : 'WAIT'; egScanDir = sig;
    const entry = last.close, sl = Number((dir===1?Math.min(ltfRes.level,entry-ltfRes.revDist):Math.max(ltfRes.level,entry+ltfRes.revDist)).toFixed(dec));
    const tp = Number((dir===1?entry+Math.abs(entry-sl)*2.5:entry-Math.abs(entry-sl)*2.5).toFixed(dec));
    el('eg_resPairTf').textContent = `${sym} · ${tf.toUpperCase()} (${score}/5 Layers)`;
    el('eg_resSummary').textContent = `${dir===1?'TOP Green':'BOTTOM Red'} River • HTF(${htf.toUpperCase()})=${htfZone===1?'BULL':'BEAR'}`;
    el('eg_resBadge').textContent = sig;
    el('eg_resBadge').className = 'px-3 py-1 rounded-full text-xs font-black ' + (sig==='BUY'?'bg-emerald-500 text-black':sig==='SELL'?'bg-rose-500 text-white':'bg-amber-500/20 text-amber-300');
    el('eg_outEntry').value = entry; el('eg_outSL').value = sl; el('eg_outTP').value = tp;
    egScanLines.forEach(l => egScanCandles.removePriceLine(l)); egScanLines = [];
    egScanLines.push(egScanCandles.createPriceLine({ price:entry, color:'#fff', lineWidth:1, lineStyle:2, title:'ENTRY' }));
    egScanLines.push(egScanCandles.createPriceLine({ price:sl, color:'#f43f5e', lineWidth:2, title:'SL' }));
    egScanLines.push(egScanCandles.createPriceLine({ price:tp, color:'#10b981', lineWidth:2, title:'TP' }));
    speakText(`Eric, ${sym} on ${tf} scanned. ${score} of 5 layers passed. Signal ${sig}.`);
  } catch(e) { alert(e.message); }
  finally { el('eg_scanOverlay').classList.add('hidden'); }
}
async function egExecuteFromScanner() {
  const sym = el('eg_execSymbol').value.trim(), lot = parseFloat(el('eg_execLot').value)||0.01, count = Math.max(1, parseInt(el('eg_execCount').value||'1',10));
  const sl = parseFloat(el('eg_outSL').value), tp = parseFloat(el('eg_outTP').value);
  const side = egScanDir === 'WAIT' ? (sl < parseFloat(el('eg_outEntry').value) ? 'BUY' : 'SELL') : egScanDir;
  if (isNaN(sl) || isNaN(tp)) return alert('Scan a chart first to lock SL & TP.');
  if (!metaRpcConn) return alert('Connect your MT4/MT5 account in the Broker tab first.');
  if (!confirm(`Execute ${count}× ${side} ${lot} ${sym} on MetaTrader?`)) return;
  try {
    el('eg_btnExecTrade').textContent = 'SENDING ORDERS...';
    await Promise.all(Array.from({length:count}, () => side==='BUY' ? metaRpcConn.createMarketBuyOrder(sym,lot,sl,tp,{comment:'EndGameScanner'}) : metaRpcConn.createMarketSellOrder(sym,lot,sl,tp,{comment:'EndGameScanner'})));
    showToast('Executed on MT4/MT5', `${count}× ${side} ${sym}`);
    speakText(`Eric, ${count} ${side} orders executed on ${sym}.`);
    syncMt5Account();
  } catch(e) { alert('Order Error: ' + e.message); }
  finally { el('eg_btnExecTrade').textContent = '⚡ Execute Signal on MT4/MT5'; }
}

// ==================== VILLAIN PRO & SHARED AI ====================
let egChatHist = [], imgs = {1:null}, activeRobotConfig = JSON.parse(localStorage.getItem('gv_cfg2')||'null') || {symbol:'XAUUSD',lot:0.01,maxTrades:2,execType:'BOTH',tradeMode:'SWING',autoBe:true};
let currentSignalDir = 'WAIT', voiceEnabled = localStorage.getItem('pv_voice') !== '0', lwChart=null, candleSeries=null, liveBarsCache=[], autoBotTimer=null;
const DEFAULT_SCRIPT = `ICT + SMC + CRT:\n1. Follow HTF EMA 50/200.\n2. Sweep Liquidity + FVG/OB + CRT.\n3. Target 50% TP1 & full TP2.`;
const JSON_SCHEMA = `Return ONLY JSON: {"symbol":"","timeframe":"","signal":"BUY"|"SELL"|"WAIT","win_probability":0,"summary":"","entry_price":null,"stop_loss":null,"take_profit":null}`;

async function callGemini(model,key,sys,contents,json=true){
  const cfg={temperature:0.2};if(json)cfg.responseMimeType='application/json';
  const r=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({systemInstruction:{parts:[{text:sys}]},contents,generationConfig:cfg})});
  const d=await r.json();if(d.error)throw new Error(d.error.message);return d.candidates[0].content.parts[0].text;
}
async function egSendChat(q) {
  const txt=(q||el('eg_inpChat').value).trim(), key=el('inpApiKey').value.trim();
  if(!txt)return; if(!key)return alert('Add Gemini API Key in Setup tab first.');
  el('eg_inpChat').value=''; el('eg_chatMessages').innerHTML+=`<div class="ml-8 p-3 rounded-2xl bg-emerald-500 text-black font-semibold">${txt}</div>`;
  egChatHist.push({role:'user',parts:[{text:txt}]});
  const r=egState.rivers[egState.viewSymbol], u=(el('inpUserName').value||'Eric').trim();
  const sys=`You are EndGame V2.0, created by ${u}. You trade Shadow River + 5 SMC Layers. ${egState.viewSymbol}=${r.price}, Zone=${r.zone===1?'TOP GREEN':'BOTTOM RED'}, Layers=${JSON.stringify(r.layers)}. Reply concisely.`;
  try{const rep=await callGemini(el('inpModel').value.trim(),key,sys,egChatHist.slice(-6),false);egChatHist.push({role:'model',parts:[{text:rep}]});el('eg_chatMessages').innerHTML+=`<div class="mr-4 p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/25"><strong class="text-emerald-400 block">EndGame V2.0</strong>${rep}</div>`;el('eg_chatMessages').scrollTop=99999;speakText(rep);}catch(e){alert(e.message);}
}
el('eg_btnSendChat').addEventListener('click',()=>egSendChat());
el('eg_inpChat').addEventListener('keydown',(e)=>{if(e.key==='Enter')egSendChat();});
el('eg_btnMic').addEventListener('click',()=>{const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR)return alert('Use Chrome.');const r=new SR();r.onresult=(e)=>egSendChat(e.results[0][0].transcript);r.start();});

function speakGreeting(f=false){const m=`${getTimeWord()} ${(el('inpUserName').value||'Eric').trim()}! Villain is online.`;el('lblGreetingBanner').textContent=`👋 ${m}`;if(f){const p=voiceEnabled;voiceEnabled=true;speakText(m);voiceEnabled=p;}else speakText(m);}
function syncHomeControls(){const c=activeRobotConfig;el('btnModeScalp').className=c.tradeMode==='SCALPING'?'py-2 rounded-xl pv-bg text-white':'py-2 rounded-xl bg-white/5';el('btnModeIntraday').className=c.tradeMode==='INTRADAY'?'py-2 rounded-xl pv-bg text-white':'py-2 rounded-xl bg-white/5';el('btnModeSwing').className=(c.tradeMode==='SWING'||c.tradeMode==='DAILY')?'py-2 rounded-xl pv-bg text-white':'py-2 rounded-xl bg-white/5';el('btnDirBuy').className=c.execType==='BUY_ONLY'?'py-2 rounded-xl pv-bg text-white':'py-2 rounded-xl bg-white/5';el('btnDirBoth').className=c.execType==='BOTH'?'py-2 rounded-xl pv-bg text-white':'py-2 rounded-xl bg-white/5';el('btnDirSell').className=c.execType==='SELL_ONLY'?'py-2 rounded-xl pv-bg text-white':'py-2 rounded-xl bg-white/5';el('inpHomeLot').value=c.lot;el('inpHomeTrades').value=c.maxTrades;el('inpExecCount').value=c.maxTrades;el('selectedSymbolsBar').innerHTML=`<button onclick="openConfigModal('${c.symbol}')" class="px-3.5 py-1.5 rounded-full bg-black/75 border pv-border text-[11px] mono text-white font-bold">${c.symbol} • ${c.tradeMode} • ×${c.maxTrades}</button>`;}
function quickSetMode(m){activeRobotConfig.tradeMode=m;localStorage.setItem('gv_cfg2',JSON.stringify(activeRobotConfig));syncHomeControls();}
function quickSetDir(d){activeRobotConfig.execType=d;localStorage.setItem('gv_cfg2',JSON.stringify(activeRobotConfig));syncHomeControls();}
function toggleHomeSymbols(w){el('selectedSymbolsBar').classList.toggle('hidden',w!=='selected');el('allowedSymbolsPanel').classList.toggle('hidden',w!=='allowed');}
function openConfigModal(s){el('cfgSymbol').value=s||activeRobotConfig.symbol;el('cfgModalTitle').textContent=el('cfgSymbol').value;el('cfgLot').value=activeRobotConfig.lot;el('cfgMaxTrades').value=activeRobotConfig.maxTrades;el('configModal').classList.remove('hidden');}
function saveSymbolConfig(){activeRobotConfig.symbol=el('cfgSymbol').value;activeRobotConfig.lot=parseFloat(el('cfgLot').value)||0.01;activeRobotConfig.maxTrades=parseInt(el('cfgMaxTrades').value||'2',10);localStorage.setItem('gv_cfg2',JSON.stringify(activeRobotConfig));el('configModal').classList.add('hidden');syncHomeControls();}
function openStrategyModal(){el('strategyModal').classList.remove('hidden');}
function saveBotScript(){localStorage.setItem('gv_script2',el('txtBotScript').value);el('strategyModal').classList.add('hidden');}
function switchTab(name){['home','metatrader','scanner','signals','settings'].forEach(t=>{el(`tab-${t}`).classList.toggle('hidden',t!==name);el(`nav-${t}`).className=t===name?'py-1.5 rounded-xl pv-text bg-white/10':'py-1.5 rounded-xl text-slate-400';});if(name==='scanner')setTimeout(()=>{if(!lwChart&&typeof LightweightCharts!=='undefined'){lwChart=LightweightCharts.createChart(el('liveChartBox'),{width:el('liveChartBox').clientWidth||330,height:240,layout:{background:{color:'#06070a'},textColor:'#94a3b8'}});candleSeries=lwChart.addCandlestickSeries();}if(!liveBarsCache.length)loadLiveChart();},60);}
async function loadLiveChart(){try{liveBarsCache=await fetchOhlcBars(el('livePair').value,el('liveTf').value,160);if(candleSeries){candleSeries.setData(liveBarsCache);lwChart.timeScale().fitContent();}}catch(e){}}
el('livePair').addEventListener('change',loadLiveChart);el('liveTf').addEventListener('change',loadLiveChart);el('btnRefreshLive').addEventListener('click',loadLiveChart);
el('btnAnalyzeLive').addEventListener('click',async()=>{const k=el('inpApiKey').value.trim();if(!k)return alert('Add Gemini Key in Settings.');if(!liveBarsCache.length)await loadLiveChart();try{const raw=await callGemini(el('inpModel').value.trim(),k,`${el('txtBotScript').value}\n${JSON_SCHEMA}`,[{role:'user',parts:[{text:`Analyze ${el('livePair').value}: ${liveBarsCache.slice(-25).map(b=>b.close).join(',')}`}]}],true);const r=JSON.parse(raw.match(/\{[\s\S]*\}/)[0]);currentSignalDir=(r.signal||'WAIT').toUpperCase();el('badgePairTf').textContent=`${r.symbol||''} ${r.timeframe||''}`;el('badgeSignal').textContent=currentSignalDir;el('lblSummary').textContent=r.summary||'';el('outEntry').value=r.entry_price||'';el('outSL').value=r.stop_loss||'';el('outTP').value=r.take_profit||'';el('inpExecSymbol').value=resolveBrokerSymbol(r.symbol).symbol;switchTab('signals');}catch(e){alert(e.message);}});
function setScanSubMode(m){el('liveSection').classList.toggle('hidden',m!=='live');el('photoSection').classList.toggle('hidden',m!=='photo');}
el('dropZone1').addEventListener('click',()=>el('fileInput1').click());
el('fileInput1').addEventListener('change',(e)=>{const f=e.target.files[0];if(!f)return;const r=new FileReader();r.onload=(ev)=>{imgs[1]=ev.target.result.split(',')[1];el('previewFull1').src=ev.target.result;el('dropPlaceholder1').classList.add('hidden');el('previewContainer1').classList.remove('hidden');el('btnScan').disabled=false;};r.readAsDataURL(f);});
el('btnScan').addEventListener('click',async()=>{const k=el('inpApiKey').value.trim();if(!k)return alert('Add Gemini Key.');try{const raw=await callGemini(el('inpModel').value.trim(),k,`${el('txtBotScript').value}\n${JSON_SCHEMA}`,[{role:'user',parts:[{text:'Analyze chart'},{inline_data:{mime_type:'image/png',data:imgs[1]}}]}],true);const r=JSON.parse(raw.match(/\{[\s\S]*\}/)[0]);currentSignalDir=(r.signal||'WAIT').toUpperCase();el('badgePairTf').textContent=r.symbol||'CHART';el('badgeSignal').textContent=currentSignalDir;el('lblSummary').textContent=r.summary||'';el('outEntry').value=r.entry_price||'';el('outSL').value=r.stop_loss||'';el('outTP').value=r.take_profit||'';switchTab('signals');}catch(e){alert(e.message);}});
el('btnExecMt5').addEventListener('click',async()=>{if(!metaRpcConn)return alert('Connect Broker first.');const s=el('inpExecSymbol').value,l=parseFloat(el('inpExecLot').value)||0.01,c=parseInt(el('inpExecCount').value||'1',10),sl=parseFloat(el('outSL').value),tp=parseFloat(el('outTP').value);await Promise.all(Array.from({length:c},()=>currentSignalDir==='BUY'?metaRpcConn.createMarketBuyOrder(s,l,sl,tp):metaRpcConn.createMarketSellOrder(s,l,sl,tp)));showToast('Executed',`${c}× ${currentSignalDir} ${s}`);syncMt5Account();});
function startAutoBot(){el('botConsoleCard').classList.remove('hidden');if(!autoBotTimer)autoBotTimer=setInterval(()=>el('autoBotLog').innerHTML=`<div>[${new Date().toLocaleTimeString()}] Villain scanning ${activeRobotConfig.symbol}...</div>`+el('autoBotLog').innerHTML,30000);}
function stopAutoBot(){clearInterval(autoBotTimer);autoBotTimer=null;el('botConsoleCard').classList.add('hidden');}

el('btnTestApi').addEventListener('click',async()=>{const k=el('inpApiKey').value.trim(),b=el('lblApiTestStatus');b.classList.remove('hidden');b.textContent='Testing...';try{await callGemini(el('inpModel').value.trim(),k,'Reply OK',[{role:'user',parts:[{text:'OK'}]}],false);b.textContent='✅ Connected!';}catch(e){b.textContent='❌ '+e.message;}});
el('btnFetchModels').addEventListener('click',async()=>{const k=el('inpApiKey').value.trim();if(!k)return;const r=await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(k)}`);const d=await r.json();el('modelSuggestions').innerHTML=(d.models||[]).map(m=>`<option value="${m.name.replace('models/','')}"></option>`).join('');showToast('Models Loaded','Ready');});
el('btnSendChat').addEventListener('click',async()=>{const t=el('inpChat').value.trim(),k=el('inpApiKey').value.trim();if(!t||!k)return;el('inpChat').value='';el('chatMessages').innerHTML+=`<div class="ml-8 p-2 rounded-xl pv-bg text-white">${t}</div>`;const rep=await callGemini(el('inpModel').value.trim(),k,`You are Villain talking to ${el('inpUserName').value||'Eric'}.`,[{role:'user',parts:[{text:t}]}],false);el('chatMessages').innerHTML+=`<div class="mr-4 p-2 rounded-xl bg-white/5">${rep}</div>`;speakText(rep);});

function showToast(t,s){el('toastTitle').textContent=t;el('toastSub').textContent=s;el('toastBox').classList.remove('hidden');setTimeout(()=>el('toastBox').classList.add('hidden'),2300);}
function setThemeColor(h){const m=/^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(h);document.documentElement.style.setProperty('--pv-accent',h);document.documentElement.style.setProperty('--pv-rgb',m?`${parseInt(m[1],16)},${parseInt(m[2],16)},${parseInt(m[3],16)}`:'239,68,68');localStorage.setItem('pv_hex',h);syncHomeControls();}
el('inpCustomColor').addEventListener('input',(e)=>setThemeColor(e.target.value));
function toggleVoice(){voiceEnabled=!voiceEnabled;localStorage.setItem('pv_voice',voiceEnabled?'1':'0');el('btnToggleVoiceAcc').textContent=voiceEnabled?'🔊 ON':'🔇 OFF';el('eg_voiceBtn').textContent=voiceEnabled?'🔊 Voice ON':'🔇 Voice OFF';}
function speakText(t){if(!voiceEnabled||!('speechSynthesis'in window)||!t)return;window.speechSynthesis.cancel();setTimeout(()=>window.speechSynthesis.speak(new SpeechSynthesisUtterance(t)),60);}

function saveAllSettings(){
  localStorage.setItem('pv_brand',el('inpBrandName').value);localStorage.setItem('gv_user',el('inpUserName').value);
  localStorage.setItem('bp_model',el('inpModel').value);localStorage.setItem('bp_apikey',el('inpApiKey').value);
  localStorage.setItem('bp_brk_preset',el('eg_brokerPreset').value);
  localStorage.setItem('bp_mt5_login',el('eg_mt5Login').value);localStorage.setItem('bp_mt5_server',el('eg_mt5Server').value);
  localStorage.setItem('bp_meta_accid',el('eg_metaAccId').value);localStorage.setItem('bp_meta_token',el('eg_metaToken').value);
  el('eg_userName').value=el('inpUserName').value; el('eg_apiKey').value=el('inpApiKey').value;
  egUpdateGreetingText();
}
['inpBrandName','inpUserName','inpModel','inpApiKey'].forEach(id=>el(id).addEventListener('input',saveAllSettings));

(function init(){
  setThemeColor(localStorage.getItem('pv_hex')||'#ef4444'); setPlatform(mt5Platform);
  el('inpBrandName').value=localStorage.getItem('pv_brand')||'VILLAIN PRO';
  el('inpUserName').value=localStorage.getItem('gv_user')||'Eric';
  el('eg_userName').value=el('inpUserName').value;
  el('loginNameInp').value=el('inpUserName').value;
  el('loginTitle').textContent=`${getTimeWord()}, ${el('inpUserName').value}`;
  const pin=localStorage.getItem('eg_pin')||'';
  el('eg_pinSet').value=pin;
  el('loginPinWrap').classList.toggle('hidden',!pin);

  el('txtBotScript').value=localStorage.getItem('gv_script2')||DEFAULT_SCRIPT;
  el('inpModel').value=localStorage.getItem('bp_model')||'gemini-2.5-flash';
  el('inpApiKey').value=localStorage.getItem('bp_apikey')||'';
  el('eg_apiKey').value=el('inpApiKey').value;

  const brk=localStorage.getItem('bp_brk_preset')||'exness';
  el('eg_brokerPreset').value=brk; el('mt5BrokerPreset').value=brk;
  el('saServerList').innerHTML=(SA_BROKERS[brk]?.servers||[]).map(s=>`<option value="${s}"></option>`).join('');
  el('eg_mt5Login').value=localStorage.getItem('bp_mt5_login')||'';
  el('eg_mt5Server').value=localStorage.getItem('bp_mt5_server')||'Exness-MT5Trial9';
  el('eg_metaAccId').value=localStorage.getItem('bp_meta_accid')||'';
  el('eg_metaToken').value=localStorage.getItem('bp_meta_token')||'';
  syncBrokerInputs('eg');

  el('btnToggleVoiceAcc').textContent=voiceEnabled?'🔊 ON':'🔇 OFF';
  el('eg_voiceBtn').textContent=voiceEnabled?'🔊 Voice ON':'🔇 Voice OFF';
  syncHomeControls(); egRenderDashboard(); switchBotPage(currentBotPage);
  if (el('jsStatus')) { el('jsStatus').textContent = 'Engine Ready ✓'; el('jsStatus').className = 'text-[10px] text-emerald-400 font-bold'; }
})();
