window.onerror = function (msg, src, line) {
  const b = document.getElementById('errBanner');
  if (b) { b.textContent = `JS Error (line ${line}): ${msg}`; b.classList.remove('hidden'); }
};

const el = (id) => document.getElementById(id);
let currentBotPage = localStorage.getItem('eric_active_bot_page') || 'endgame';

function switchBotPage(page) {
  currentBotPage = page;
  localStorage.setItem('eric_active_bot_page', page);
  el('page-endgame').classList.toggle('hidden', page !== 'endgame');
  el('eg_bottomNav').classList.toggle('hidden', page !== 'endgame');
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

function openActiveAiModal() {
  if (currentBotPage === 'endgame') egOpenAiModal();
  else openAiModal();
}

function getSastHour() {
  try {
    const p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Johannesburg', hour: '2-digit', hour12: false }).formatToParts(new Date());
    return parseInt(p.find(x => x.type === 'hour')?.value || '12', 10);
  } catch (e) { return new Date().getHours(); }
}

function getTimeWord() {
  const h = getSastHour();
  return (h >= 5 && h < 12) ? 'Good morning' : (h < 17 ? 'Good afternoon' : 'Good evening');
}

// ==================== ENDGAME V2.0 ENGINE ====================
const EG_ASSETS = {
  EURUSD: { pip: 0.0001, dec: 5, start: 1.085 },
  GBPJPY: { pip: 0.01,   dec: 3, start: 192.5 },
  XAUUSD: { pip: 0.1,    dec: 2, start: 2650 },
  US30:   { pip: 1,      dec: 1, start: 43800 },
  V75:    { pip: 1,      dec: 2, start: 185000 }
};

const egState = {
  running: false, viewSymbol: 'EURUSD', timer: null,
  balance: 1000, equity: 1000, trades: [], nextId: 1, hourlyTs: [], rivers: {}
};

class ShadowRiverState {
  constructor(sym) {
    const c = EG_ASSETS[sym] || EG_ASSETS.EURUSD;
    this.sym = sym; this.pip = c.pip; this.dec = c.dec; this.price = c.start;
    this.drift = 0.7; this.zone = 1; this.anchor = c.start; this.extreme = c.start;
    this.macroZone = 1; this.macroExtreme = c.start; this.bricks = [];
    this.layers = { BoS: false, OB: false, FVG: false, LIQ: false, MTF: false };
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

    if (this.macroZone === 1) {
      if (this.price > this.macroExtreme) this.macroExtreme = this.price;
      if (this.price <= this.macroExtreme - macroRev) { this.macroZone = -1; this.macroExtreme = this.price; }
    } else {
      if (this.price < this.macroExtreme) this.macroExtreme = this.price;
      if (this.price >= this.macroExtreme + macroRev) { this.macroZone = 1; this.macroExtreme = this.price; }
    }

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
        MTF: this.zone === this.macroZone
      };
    }
  }
}
Object.keys(EG_ASSETS).forEach(s => { egState.rivers[s] = new ShadowRiverState(s); });

function egUpdateGreetingText() {
  const u = (el('inpUserName')?.value || 'Eric').trim();
  el('eg_greetingBanner').textContent = `👋 ${getTimeWord()}, ${u}! I am EndGame V2.0.`;
}

function egSpeakGreeting(force = false) {
  const u = (el('inpUserName')?.value || 'Eric').trim();
  const msg = `${getTimeWord()}, ${u}! I am EndGame V2.0, created by you. My Shadow River and 5 Smart Money layers are online.`;
  egUpdateGreetingText();
  if (force) { const p = voiceEnabled; voiceEnabled = true; speakText(msg); voiceEnabled = p; }
  else speakText(msg);
}

function egLog(m) {
  el('eg_logBox').innerHTML = `<div><span class="text-emerald-400">[${new Date().toLocaleTimeString()}]</span> ${m}</div>` + el('eg_logBox').innerHTML;
}

function egSelectView(sym) {
  egState.viewSymbol = sym;
  document.querySelectorAll('.eg-pair-tab').forEach(b => { b.className = 'eg-pair-tab py-2 rounded-xl bg-white/5 border border-white/10 text-slate-400'; });
  el(`eg_tab_${sym}`).className = 'eg-pair-tab py-2 rounded-xl bg-emerald-500/20 border border-emerald-500/60 text-emerald-300';
  egRenderDashboard();
}

function egDrawRiverSvg(river) {
  const svg = el('eg_riverSvg'), W = 340, H = 150, px = 14, py = 12;
  let html = `<rect x="0" y="0" width="${W}" height="${H * 0.32}" fill="rgba(16,185,129,0.13)"/>` +
             `<rect x="0" y="${H * 0.68}" width="${W}" height="${H * 0.32}" fill="rgba(239,68,68,0.13)"/>` +
             `<line x1="0" y1="${H * 0.5}" x2="${W}" y2="${H * 0.5}" stroke="rgba(255,255,255,0.12)" stroke-dasharray="4 4"/>`;
  const pts = river.bricks;
  if (pts.length >= 2) {
    const c = pts.map((b, i) => ({ x: px + (i / (pts.length - 1)) * (W - px * 2), y: H - py - (b.yPct / 100) * (H - py * 2), dir: b.dir }));
    for (let i = 1; i < c.length; i++) {
      const p1 = c[i - 1], p2 = c[i], col = p2.dir === 1 ? '#22c55e' : '#ef4444';
      html += `<path d="M ${p1.x} ${p1.y} Q ${(p1.x + p2.x) / 2} ${p1.y}, ${p2.x} ${p2.y}" fill="none" stroke="${col}" stroke-width="2.5"/>`;
      html += `<circle cx="${p2.x}" cy="${p2.y}" r="2.6" fill="${col}"/>`;
    }
  }
  svg.innerHTML = html;
}

function egRenderDashboard() {
  const sym = egState.viewSymbol, r = egState.rivers[sym];
  el('eg_chartTitle').textContent = `${sym} · Pure Pip Shadow River`;
  el('eg_livePrice').textContent = r.price.toFixed(r.dec);
  el('eg_livePrice').className = `mono text-lg font-black ${r.zone === 1 ? 'text-emerald-400' : 'text-rose-400'}`;
  const zb = el('eg_zoneBadge');
  zb.textContent = r.zone === 1 ? 'TOP GREEN AREA' : 'BOTTOM RED AREA';
  zb.className = `px-3 py-1 rounded-full text-[10px] font-extrabold border ${r.zone === 1 ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300' : 'bg-rose-500/15 border-rose-500/40 text-rose-300'}`;
  el('eg_riverAdvice').textContent = r.zone === 1 ? `🟢 Holding BUY in TOP Green Area on ${sym}` : `🔴 Holding SELL in BOTTOM Red Area on ${sym}`;
  egDrawRiverSvg(r);

  const ids = { BoS: 'eg_L1', OB: 'eg_L2', FVG: 'eg_L3', LIQ: 'eg_L4', MTF: 'eg_L5' };
  let ok = 0;
  Object.entries(ids).forEach(([k, id]) => {
    const p = r.layers[k]; if (p) ok++;
    el(id).className = p ? 'p-2 rounded-xl bg-emerald-500/20 border border-emerald-500/60' : 'p-2 rounded-xl bg-black/60 border border-white/10';
    el(id).firstElementChild.className = `text-[11px] font-black ${p ? 'text-emerald-300' : 'text-slate-400'}`;
  });
  el('eg_layerCount').textContent = `${ok} / 5`;
  egState.hourlyTs = egState.hourlyTs.filter(ts => Date.now() - ts < 3600000);
  el('eg_hrVal').textContent = `${egState.hourlyTs.length} / 10`;
  el('eg_balVal').textContent = `$${egState.balance.toFixed(2)}`;
  el('eg_eqVal').textContent = `$${egState.equity.toFixed(2)}`;
  el('eg_tradesBox').innerHTML = egState.trades.length
    ? egState.trades.slice(0, 6).map(t => `<div class="p-2 rounded-xl bg-black/60 border border-white/10 flex justify-between"><div><b class="text-white">${t.symbol}</b> <span class="${t.side === 'BUY' ? 'text-emerald-400' : 'text-rose-400'}">${t.side}</span> ${t.lots}</div><div class="mono ${t.pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}">${t.pnl >= 0 ? '+' : ''}$${t.pnl.toFixed(2)} (${t.status})</div></div>`).join('')
    : '<div class="text-slate-500">No EndGame trades yet.</div>';
}

async function egFetchTick(sym) {
  if (el('eg_modeSel').value === 'LIVE_MT5' && metaRpcConn) {
    const res = resolveBrokerSymbol(sym);
    if (res.verified) {
      try {
        const p = await metaRpcConn.getSymbolPrice(res.symbol);
        if (p?.bid && p?.ask) return (Number(p.bid) + Number(p.ask)) / 2;
      } catch (e) {}
    }
  }
  return egState.rivers[sym].nextSimPrice();
}

async function egCycle() {
  if (!egState.running) return;
  const pairs = [...new Set([el('eg_pair1').value, el('eg_pair2').value].filter(p => p && p !== 'NONE'))].slice(0, 2);
  const lots = Math.max(0.01, Math.min(10, parseFloat(el('eg_lotInp').value || '0.05')));
  let flt = 0;

  for (const sym of pairs) {
    const r = egState.rivers[sym], mid = await egFetchTick(sym);
    r.onTick(mid);
    const open = egState.trades.filter(t => t.symbol === sym && t.status === 'OPEN');
    const target = r.zone === 1 ? 'BUY' : 'SELL';
    for (const t of open) {
      t.pnl = Number((((t.side === 'BUY' ? (mid - t.entry) : (t.entry - mid)) / r.pip) * lots * 10).toFixed(2));
      flt += t.pnl;
      if (t.side !== target) {
        t.status = 'CLOSED';
        egState.balance = Number((egState.balance + t.pnl).toFixed(2));
        egLog(`Closed ${t.side} ${sym} (${t.pnl >= 0 ? '+' : ''}$${t.pnl})`);
      }
    }
    const hasSame = egState.trades.some(t => t.symbol === sym && t.status === 'OPEN' && t.side === target);
    const pass = el('eg_ruleSel').value === 'STRICT_5' ? Object.values(r.layers).every(Boolean) : (r.layers.MTF && (r.layers.BoS || r.layers.OB));
    if (!hasSame && pass && egState.hourlyTs.length < 10) {
      const rev = parseFloat(el('eg_revPipsInp').value || '20') * r.pip;
      const sl = Number((target === 'BUY' ? mid - rev : mid + rev).toFixed(r.dec));
      const tp = Number((target === 'BUY' ? mid + rev * 2.5 : mid - rev * 2.5).toFixed(r.dec));
      let ok = true;
      if (el('eg_modeSel').value === 'LIVE_MT5') {
        if (!metaRpcConn) { ok = false; egLog(`Skip ${sym}: Connect MT5 first.`); }
        else {
          try {
            const rs = resolveBrokerSymbol(sym).symbol;
            if (target === 'BUY') await metaRpcConn.createMarketBuyOrder(rs, lots, sl, tp, { comment: 'EndGameV2' });
            else await metaRpcConn.createMarketSellOrder(rs, lots, sl, tp, { comment: 'EndGameV2' });
          } catch (e) { ok = false; egLog(e.message); }
        }
      }
      if (ok) {
        egState.trades.unshift({ id: egState.nextId++, symbol: sym, side: target, entry: mid, lots, status: 'OPEN', pnl: 0 });
        egState.hourlyTs.push(Date.now());
        egLog(`⚡ ${target} ${lots} ${sym} @ ${mid}`);
        speakText(`Eric, EndGame V2 opened ${target} on ${sym}.`);
      }
    }
  }
  egState.equity = Number((egState.balance + flt).toFixed(2));
  egRenderDashboard();
}

function egStartBot() {
  if (egState.running) return;
  egState.running = true;
  el('eg_statusBadge').textContent = '● RUNNING';
  el('eg_statusBadge').className = 'px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-emerald-500/20 text-emerald-300 animate-pulse';
  egLog('Started by Eric.');
  speakText('EndGame V2.0 activated, Eric.');
  egCycle();
  egState.timer = setInterval(egCycle, 1200);
}

function egStopBot() {
  egState.running = false;
  clearInterval(egState.timer); egState.timer = null;
  el('eg_statusBadge').textContent = '● PAUSED';
  el('eg_statusBadge').className = 'px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-white/5 text-slate-400';
  egLog('Paused.');
}

let egChatHist = [];
function egOpenAiModal() { el('eg_aiModal').classList.remove('hidden'); }
async function egSendChat(q) {
  const txt = (q || el('eg_inpChat').value).trim(); if (!txt) return;
  const key = el('inpApiKey').value.trim(); if (!key) return alert('Add Gemini API Key in Villain → Settings first.');
  el('eg_inpChat').value = '';
  el('eg_chatMessages').innerHTML += `<div class="ml-8 p-3 rounded-2xl bg-emerald-500 text-black font-semibold">${txt}</div>`;
  egChatHist.push({ role: 'user', parts: [{ text: txt }] });
  const r = egState.rivers[egState.viewSymbol], u = (el('inpUserName')?.value || 'Eric').trim();
  const sys = `You are EndGame V2.0, created by ${u}. You trade Shadow River (TOP Green = BUY, BOTTOM Red = SELL) + 5 SMC Layers. ${egState.viewSymbol}=${r.price}, Zone=${r.zone === 1 ? 'TOP GREEN' : 'BOTTOM RED'}, Layers=${JSON.stringify(r.layers)}. Reply in 2-4 sentences.`;
  try {
    const rep = await callGemini(el('inpModel').value.trim(), key, sys, egChatHist.slice(-6), false);
    egChatHist.push({ role: 'model', parts: [{ text: rep }] });
    el('eg_chatMessages').innerHTML += `<div class="mr-4 p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/25"><strong class="text-emerald-400 block">EndGame V2.0</strong>${rep}</div>`;
    el('eg_chatMessages').scrollTop = 99999;
    speakText(rep);
  } catch (e) { alert(e.message); }
}
el('eg_btnSendChat').addEventListener('click', () => egSendChat());
el('eg_inpChat').addEventListener('keydown', (e) => { if (e.key === 'Enter') egSendChat(); });
el('eg_btnMic').addEventListener('click', () => {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return alert('Use Chrome for mic.');
  const r = new SR();
  r.onresult = (e) => egSendChat(e.results[0][0].transcript);
  r.start();
});

// ==================== VILLAIN PRO ENGINE ====================
const DEFAULT_SCRIPT = `ICT + SMC + CRT Rules:\n1. Follow HTF EMA 50/200 trend.\n2. Sweep Liquidity + FVG/OB.\n3. Confirm BOS/CHoCH + CRT sweep.\n4. Target 50% CRT TP1 and full range TP2.`;
const JSON_SCHEMA = `Return ONLY JSON: {"symbol":"","timeframe":"","signal":"BUY"|"SELL"|"WAIT","win_probability":0,"summary":"","trend_and_structure":[""],"key_zones":[""],"entry_price":null,"stop_loss":null,"take_profit":null}`;
const SA_BROKERS = {
  exness: { servers: ['Exness-MT5Real9', 'Exness-MT5Trial9'], suffix: 'm' },
  deriv: { servers: ['Deriv-Server', 'Deriv-Demo'], suffix: '' },
  weltrade: { servers: ['Weltrade-Live', 'Weltrade-Demo'], suffix: '' },
  hfm: { servers: ['HFMarketsSA-Live', 'HFMarketsSA-Demo'], suffix: '' },
  xm: { servers: ['XMGlobal-MT5'], suffix: '' },
  tickmill: { servers: ['Tickmill-Live'], suffix: '' },
  pepperstone: { servers: ['Pepperstone-MT5-Live01'], suffix: '' },
  vantage: { servers: ['VantageInternational-Live'], suffix: '' },
  fbs: { servers: ['FBS-Real'], suffix: '' },
  justmarkets: { servers: ['JustMarkets-Live'], suffix: '' },
  octa: { servers: ['OctaFX-Real'], suffix: '' },
  custom: { servers: [], suffix: '' }
};
const DERIV_MAP = { V75: 'R_75', 'V75(1S)': '1HZ75V', V100: 'R_100' };
const TF_SECONDS = { '5m': 300, '15m': 900, '30m': 1800, '1h': 3600, '4h': 14400, '1d': 86400 };
const SYMBOL_ALIASES = { USTEC: ['USTECm', 'USTEC', 'NAS100m', 'NAS100'], US30: ['US30m', 'US30'], DE30: ['DE30m', 'DE30', 'GER40m'], XAUUSD: ['XAUUSDm', 'XAUUSD'], BTCUSD: ['BTCUSDm', 'BTCUSD'], V75: ['Volatility 75 Index', 'R_75'] };
const FEED_ALIASES = { USTEC: ['USTEC', 'US100', 'NAS100'], DE30: ['DE30', 'GER40'], US30: ['US30', 'DJ30'] };

let imgs = { 1: null, 2: null };
let activeRobotConfig = JSON.parse(localStorage.getItem('gv_cfg2') || 'null') || { symbol: 'XAUUSD', lot: 0.01, maxTrades: 2, execType: 'BOTH', tradeMode: 'SWING', autoBe: true };
let mt5Platform = localStorage.getItem('gv_plat') || 'mt5';
let currentSignalDir = 'WAIT', voiceEnabled = localStorage.getItem('pv_voice') !== '0';
let lastScanData = JSON.parse(localStorage.getItem('pv_ict_scan') || 'null');
let lwChart = null, candleSeries = null, ema50Series = null, ema200Series = null, liveBarsCache = [];
let metaRpcConn = null, brokerSymbols = [], autoBotTimer = null;

function getGreetingText() { return `${getTimeWord()} ${(el('inpUserName')?.value || 'Eric').trim()}! Villain is online.`; }
function speakGreeting(force = false) {
  const m = getGreetingText();
  el('lblGreetingBanner').textContent = `👋 ${m}`;
  if (force) { const p = voiceEnabled; voiceEnabled = true; speakText(m); voiceEnabled = p; }
  else speakText(m);
}

function syncHomeControls() {
  const c = activeRobotConfig;
  el('btnModeScalp').className = c.tradeMode === 'SCALPING' ? 'py-2 rounded-xl pv-bg text-white' : 'py-2 rounded-xl bg-white/5 text-slate-300';
  el('btnModeIntraday').className = c.tradeMode === 'INTRADAY' ? 'py-2 rounded-xl pv-bg text-white' : 'py-2 rounded-xl bg-white/5 text-slate-300';
  el('btnModeSwing').className = (c.tradeMode === 'SWING' || c.tradeMode === 'DAILY') ? 'py-2 rounded-xl pv-bg text-white' : 'py-2 rounded-xl bg-white/5 text-slate-300';
  el('btnDirBuy').className = c.execType === 'BUY_ONLY' ? 'py-2 rounded-xl pv-bg text-white' : 'py-2 rounded-xl bg-white/5 text-slate-300';
  el('btnDirBoth').className = c.execType === 'BOTH' ? 'py-2 rounded-xl pv-bg text-white' : 'py-2 rounded-xl bg-white/5 text-slate-300';
  el('btnDirSell').className = c.execType === 'SELL_ONLY' ? 'py-2 rounded-xl pv-bg text-white' : 'py-2 rounded-xl bg-white/5 text-slate-300';
  el('inpHomeLot').value = c.lot; el('inpHomeTrades').value = c.maxTrades; el('inpExecCount').value = c.maxTrades;
  el('lblMiniBotPair').textContent = `${c.symbol} ×${c.maxTrades}`;
  el('selectedSymbolsBar').innerHTML = `<button type="button" onclick="openConfigModal('${c.symbol}')" class="px-3.5 py-1.5 rounded-full bg-black/75 border pv-border text-[11px] mono text-white font-bold">${c.symbol} • ${c.tradeMode} • ×${c.maxTrades}</button>`;
}

function quickSetMode(m) { activeRobotConfig.tradeMode = m; localStorage.setItem('gv_cfg2', JSON.stringify(activeRobotConfig)); syncHomeControls(); }
function quickSetDir(d) { activeRobotConfig.execType = d; localStorage.setItem('gv_cfg2', JSON.stringify(activeRobotConfig)); syncHomeControls(); }
el('inpHomeLot').addEventListener('input', () => { activeRobotConfig.lot = parseFloat(el('inpHomeLot').value) || 0.01; localStorage.setItem('gv_cfg2', JSON.stringify(activeRobotConfig)); syncHomeControls(); });
el('inpHomeTrades').addEventListener('input', () => { activeRobotConfig.maxTrades = Math.max(1, parseInt(el('inpHomeTrades').value || '1', 10)); localStorage.setItem('gv_cfg2', JSON.stringify(activeRobotConfig)); syncHomeControls(); });
function toggleHomeSymbols(w) { el('selectedSymbolsBar').classList.toggle('hidden', w !== 'selected'); el('allowedSymbolsPanel').classList.toggle('hidden', w !== 'allowed'); }
function openConfigModal(sym) { el('cfgSymbol').value = sym || activeRobotConfig.symbol; el('cfgModalTitle').textContent = el('cfgSymbol').value; el('cfgLot').value = activeRobotConfig.lot; el('cfgMaxTrades').value = activeRobotConfig.maxTrades; el('cfgExecType').value = activeRobotConfig.execType; el('cfgTradeMode').value = activeRobotConfig.tradeMode; el('cfgAutoBe').checked = activeRobotConfig.autoBe !== false; el('configModal').classList.remove('hidden'); }
function saveSymbolConfig() { activeRobotConfig = { symbol: el('cfgSymbol').value, lot: parseFloat(el('cfgLot').value) || 0.01, maxTrades: Math.max(1, parseInt(el('cfgMaxTrades').value || '1', 10)), execType: el('cfgExecType').value, tradeMode: el('cfgTradeMode').value, autoBe: el('cfgAutoBe').checked }; localStorage.setItem('gv_cfg2', JSON.stringify(activeRobotConfig)); el('configModal').classList.add('hidden'); syncHomeControls(); }
function openStrategyModal() { el('strategyModal').classList.remove('hidden'); }
function saveBotScript() { localStorage.setItem('gv_script2', el('txtBotScript').value); el('strategyModal').classList.add('hidden'); }
function resetBotScript() { el('txtBotScript').value = DEFAULT_SCRIPT; }

function fetchDerivCandles(ds, tf, lim = 160) {
  return new Promise((res, rej) => {
    const ws = new WebSocket('wss://ws.derivws.com/websockets/v3?app_id=1089');
    const t = setTimeout(() => { ws.close(); rej(new Error('Deriv timeout')); }, 7000);
    ws.onopen = () => ws.send(JSON.stringify({ ticks_history: ds, adjust_start_time: 1, count: lim, end: 'latest', granularity: TF_SECONDS[tf] || 900, style: 'candles' }));
    ws.onmessage = (e) => { clearTimeout(t); const d = JSON.parse(e.data); ws.close(); if (d.error) return rej(new Error(d.error.message)); res((d.candles || []).map(c => ({ time: Number(c.epoch), open: Number(c.open), high: Number(c.high), low: Number(c.low), close: Number(c.close) }))); };
  });
}

async function fetchOhlcBars(sym, tf, lim = 180) {
  const cl = sym.trim().toUpperCase();
  if (DERIV_MAP[cl]) return await fetchDerivCandles(DERIV_MAP[cl], tf, lim);
  for (const c of (FEED_ALIASES[cl] || [cl])) {
    try {
      const r = await fetch(`https://biquote.io/api/${encodeURIComponent(c)}/ohlc?interval=${tf}&limit=${lim}`);
      if (r.ok) {
        const d = await r.json();
        const arr = (d.bars || []).map(b => ({ time: Math.floor(Date.parse(b.openTime) / 1000), open: Number(b.open), high: Number(b.high), low: Number(b.low), close: Number(b.close) })).filter(x => !isNaN(x.time)).sort((a, b) => a.time - b.time);
        if (arr.length) return arr;
      }
    } catch (e) {}
  }
  if (cl === 'BTCUSD') {
    const r = await fetch(`https://api.binance.com/api/v3/klines?symbol=BTCUSDT&interval=${tf}&limit=${lim}`);
    if (r.ok) return (await r.json()).map(x => ({ time: Math.floor(x[0] / 1000), open: Number(x[1]), high: Number(x[2]), low: Number(x[3]), close: Number(x[4]) }));
  }
  throw new Error(`Feed unavailable for ${cl}`);
}

function calcEmaVal(c, p) { const k = 2 / (p + 1); let e = c[0]; for (let i = 1; i < c.length; i++) e = c[i] * k + e * (1 - k); return e; }
function addAutoLog(m) { el('autoBotLog').innerHTML = `<div><span class="pv-text">[${new Date().toLocaleTimeString()}]</span> ${m}</div>` + el('autoBotLog').innerHTML; }
function minimizeConsole() { el('botConsoleCard').classList.add('hidden'); if (autoBotTimer) el('minimizedBotBar').classList.remove('hidden'); }
function startAutoBot() { el('botConsoleCard').classList.remove('hidden'); el('minimizedBotBar').classList.add('hidden'); el('heroRing').classList.add('bot-active-ring'); if (autoBotTimer) return; runAutoBotCycle(); autoBotTimer = setInterval(runAutoBotCycle, 60000); }
function stopAutoBot() { clearInterval(autoBotTimer); autoBotTimer = null; el('heroRing').classList.remove('bot-active-ring'); el('minimizedBotBar').classList.add('hidden'); addAutoLog('Villain stopped.'); }

async function executeParallelOrders(sym, lot, cnt, dir, entry, sl, tp) {
  const tp1 = entry && tp ? Number((entry + (tp - entry) * 0.55).toFixed(4)) : tp;
  return Promise.all(Array.from({ length: cnt }, (_, i) => dir === 'BUY' ? metaRpcConn.createMarketBuyOrder(sym, lot, sl, (cnt > 1 && i === 0) ? tp1 : tp) : metaRpcConn.createMarketSellOrder(sym, lot, sl, (cnt > 1 && i === 0) ? tp1 : tp)));
}

async function runAutoBotCycle() {
  const key = el('inpApiKey').value.trim(); if (!key) return addAutoLog('Add Gemini Key in Settings.');
  const c = activeRobotConfig, [etf, btf] = c.tradeMode === 'SCALPING' ? ['15m', '1h'] : ['1h', '4h'];
  try {
    addAutoLog(`Scanning ${c.symbol}...`);
    const [eb, bb] = await Promise.all([fetchOhlcBars(c.symbol, etf, 210), fetchOhlcBars(c.symbol, btf, 210)]);
    const bc = bb.map(x => x.close), ec = eb.map(x => x.close), e50 = calcEmaVal(bc, 50), e200 = calcEmaVal(bc, 200);
    const lastB = bc[bc.length - 1], lastE = ec[ec.length - 1];
    const dir = (lastB > e50 && e50 > e200 && lastE > calcEmaVal(ec, 50)) ? 'BUY' : (lastB < e50 && e50 < e200 && lastE < calcEmaVal(ec, 50)) ? 'SELL' : 'NONE';
    if (dir === 'NONE') return addAutoLog(`No clear ${btf} trend.`);
    const raw = await callGemini(el('inpModel').value.trim(), key, `${el('txtBotScript').value}\n${JSON_SCHEMA}`, [{ role: 'user', parts: [{ text: `Analyze ${c.symbol} ${etf}. Trend=${dir}. Bars:${eb.slice(-25).map(b => `[${b.open},${b.high},${b.low},${b.close}]`).join(' ')}` }] }], true);
    const p = JSON.parse(raw.match(/\{[\s\S]*\}/)[0]);
    if ((p.signal || '').toUpperCase() !== dir || !p.stop_loss || !p.take_profit) return addAutoLog(`WAIT (${p.win_probability || 0}%)`);
    renderResult(p, false);
    if (!metaRpcConn) return addAutoLog(`A+ ${dir} found (broker offline).`);
    const rs = resolveBrokerSymbol(c.symbol).symbol;
    await executeParallelOrders(rs, c.lot, c.maxTrades, dir, lastE, p.stop_loss, p.take_profit);
    addAutoLog(`🔥 Executed ${c.maxTrades}× ${dir} ${rs}`); syncMt5Account();
  } catch (e) { addAutoLog(e.message); }
}

function setPlatform(p) {
  mt5Platform = p; localStorage.setItem('gv_plat', p);
  el('btnPlatMt4').className = p === 'mt4' ? 'py-1.5 rounded-lg font-bold pv-bg text-white' : 'py-1.5 rounded-lg font-bold text-slate-400';
  el('btnPlatMt5').className = p === 'mt5' ? 'py-1.5 rounded-lg font-bold pv-bg text-white' : 'py-1.5 rounded-lg font-bold text-slate-400';
}
el('mt5BrokerPreset').addEventListener('change', () => {
  const b = SA_BROKERS[el('mt5BrokerPreset').value];
  if (b?.servers.length) { el('mt5Server').value = b.servers[0]; el('saServerList').innerHTML = b.servers.map(s => `<option value="${s}"></option>`).join(''); }
  saveAllSettings();
});

async function connectMt5(silent = false) {
  const login = el('mt5Login').value.trim(), pass = el('mt5Password').value, server = el('mt5Server').value.trim(), accId = el('inpMetaAccountId').value.trim(), token = el('inpMetaToken').value.trim();
  if (!token) { el('hdrConnPill').textContent = '● OFFLINE'; if (!silent) alert('Paste MetaApi Token.'); return; }
  el('hdrConnPill').textContent = '● CONNECTING';
  try {
    const Sdk = MetaApi.default || MetaApi, api = new Sdk(token);
    let acc = accId ? await api.metatraderAccountApi.getAccount(accId) : null;
    if (!acc && login) { const l = await api.metatraderAccountApi.getAccountsWithInfiniteScrollPagination(); acc = (l || []).find(a => String(a.login) === login); }
    if (!acc && !silent) acc = await api.metatraderAccountApi.createAccount({ login, password: pass, name: `${server}-${login}`, server, platform: mt5Platform, magic: 123456, type: 'cloud-g2' });
    if (!acc) return;
    el('inpMetaAccountId').value = acc.id; saveAllSettings();
    if (acc.state !== 'DEPLOYED') await acc.deploy();
    await acc.waitConnected();
    metaRpcConn = acc.getRPCConnection(); await metaRpcConn.connect(); await metaRpcConn.waitSynchronized();
    try { brokerSymbols = (await metaRpcConn.getSymbols()) || []; el('brokerSymbolsList').innerHTML = brokerSymbols.map(s => `<option value="${s}"></option>`).join(''); } catch (e) {}
    el('mt5ConnBadge').textContent = '● CONNECTED'; el('hdrConnPill').textContent = '● CONNECTED';
    el('mt5ConnectedBox').classList.remove('hidden'); el('mt5LiveNotice').textContent = `Connected: ${acc.server} (${acc.login})`;
    el('lblHomeBrokerSummary').textContent = `Connected: ${acc.server}`; syncMt5Account();
  } catch (e) { el('hdrConnPill').textContent = '● OFFLINE'; if (!silent) alert(e.message); }
}
el('btnConnectMt5').addEventListener('click', () => connectMt5(false));

async function syncMt5Account() {
  if (!metaRpcConn) return;
  try {
    const [a, pos] = await Promise.all([metaRpcConn.getAccountInformation(), metaRpcConn.getPositions()]);
    el('mt5MetricsGrid').classList.remove('hidden');
    el('mt5Bal').textContent = `$${Number(a.balance).toFixed(2)}`; el('mt5Eq').textContent = `$${Number(a.equity).toFixed(2)}`; el('mt5Free').textContent = `$${Number(a.freeMargin).toFixed(2)}`;
    el('mt5PositionsList').innerHTML = (pos || []).length ? pos.map(p => `<div class="p-2 rounded-xl bg-[#06070a] flex justify-between"><div><b class="text-white">${p.symbol}</b> ${p.volume}</div><div>$${Number(p.profit || 0).toFixed(2)} <button type="button" onclick="closePos('${p.id}')" class="text-rose-400 ml-2">Close</button></div></div>`).join('') : 'No open positions.';
  } catch (e) {}
}
async function closePos(id) { if (metaRpcConn && confirm('Close?')) { await metaRpcConn.closePosition(id); syncMt5Account(); } }
el('btnViewAccInfo').addEventListener('click', syncMt5Account);
el('btnMt5Logout').addEventListener('click', () => { metaRpcConn = null; brokerSymbols = []; el('hdrConnPill').textContent = '● OFFLINE'; el('mt5ConnectedBox').classList.add('hidden'); });

function initLiveChart() {
  if (lwChart || typeof LightweightCharts === 'undefined') return;
  lwChart = LightweightCharts.createChart(el('liveChartBox'), { width: el('liveChartBox').clientWidth || 330, height: 250, layout: { background: { color: '#06070a' }, textColor: '#94a3b8' } });
  candleSeries = lwChart.addCandlestickSeries();
  ema50Series = lwChart.addLineSeries({ color: '#38bdf8', lineWidth: 1.5 });
  ema200Series = lwChart.addLineSeries({ color: '#ef4444', lineWidth: 1.5 });
}

async function loadLiveChart() {
  const s = el('livePair').value, tf = el('liveTf').value;
  el('liveErrBox').classList.add('hidden'); el('liveChartHeader').textContent = `${s} • ${tf.toUpperCase()}`;
  try {
    liveBarsCache = await fetchOhlcBars(s, tf, 180);
    if (!lwChart) initLiveChart();
    candleSeries.setData(liveBarsCache);
    const c = liveBarsCache.map(b => b.close);
    let e50 = c[0], e200 = c[0];
    ema50Series.setData(liveBarsCache.map((b, i) => { e50 = i ? b.close * (2 / 51) + e50 * (49 / 51) : b.close; return { time: b.time, value: e50 }; }));
    ema200Series.setData(liveBarsCache.map((b, i) => { e200 = i ? b.close * (2 / 201) + e200 * (199 / 201) : b.close; return { time: b.time, value: e200 }; }));
    lwChart.timeScale().fitContent(); el('livePriceBadge').textContent = c[c.length - 1];
  } catch (e) { el('liveErrBox').textContent = e.message; el('liveErrBox').classList.remove('hidden'); }
}
el('livePair').addEventListener('change', loadLiveChart);
el('liveTf').addEventListener('change', loadLiveChart);
el('btnRefreshLive').addEventListener('click', loadLiveChart);
el('btnAnalyzeLive').addEventListener('click', async () => {
  const k = el('inpApiKey').value.trim(); if (!k) return alert('Add Gemini Key in Settings.');
  if (!liveBarsCache.length) await loadLiveChart();
  el('liveScanOverlay').classList.remove('hidden');
  try {
    const raw = await callGemini(el('inpModel').value.trim(), k, `${el('txtBotScript').value}\n${JSON_SCHEMA}`, [{ role: 'user', parts: [{ text: `Analyze ${el('livePair').value} ${el('liveTf').value}: ${liveBarsCache.slice(-30).map(b => `[${b.open},${b.high},${b.low},${b.close}]`).join(' ')}` }] }], true);
    renderResult(JSON.parse(raw.match(/\{[\s\S]*\}/)[0]), true);
  } catch (e) { alert(e.message); } finally { el('liveScanOverlay').classList.add('hidden'); }
});

function setupSlot(n) {
  el(`dropZone${n}`).addEventListener('click', () => el(`fileInput${n}`).click());
  el(`fileInput${n}`).addEventListener('change', (e) => {
    const f = e.target.files[0]; if (!f) return;
    const r = new FileReader();
    r.onload = (ev) => { imgs[n] = ev.target.result.split(',')[1]; el(`previewFull${n}`).src = ev.target.result; el(`dropPlaceholder${n}`).classList.add('hidden'); el(`previewContainer${n}`).classList.remove('hidden'); el('btnScan').disabled = !imgs[1]; };
    r.readAsDataURL(f);
  });
  el(`btnClearImg${n}`).addEventListener('click', (e) => { e.stopPropagation(); imgs[n] = null; el(`dropPlaceholder${n}`).classList.remove('hidden'); el(`previewContainer${n}`).classList.add('hidden'); el('btnScan').disabled = !imgs[1]; });
}
setupSlot(1); setupSlot(2);
el('btnScan').addEventListener('click', async () => {
  const k = el('inpApiKey').value.trim(); if (!k) return alert('Add Gemini Key.');
  el('photoScanOverlay').classList.remove('hidden');
  try {
    const parts = [{ text: `Analyze chart. ${JSON_SCHEMA}` }, { inline_data: { mime_type: 'image/png', data: imgs[1] } }];
    if (imgs[2]) parts.push({ inline_data: { mime_type: 'image/png', data: imgs[2] } });
    const raw = await callGemini(el('inpModel').value.trim(), k, el('txtBotScript').value, [{ role: 'user', parts }], true);
    renderResult(JSON.parse(raw.match(/\{[\s\S]*\}/)[0]), true);
  } catch (e) { alert(e.message); } finally { el('photoScanOverlay').classList.add('hidden'); }
});

function setScanSubMode(m) {
  el('liveSection').classList.toggle('hidden', m !== 'live'); el('photoSection').classList.toggle('hidden', m !== 'photo');
  el('btnModeLive').className = m === 'live' ? 'py-2 rounded-xl text-xs font-bold pv-bg text-white' : 'py-2 rounded-xl text-xs font-bold text-slate-400';
  el('btnModePhoto').className = m === 'photo' ? 'py-2 rounded-xl text-xs font-bold pv-bg text-white' : 'py-2 rounded-xl text-xs font-bold text-slate-400';
}

function switchTab(name) {
  ['home', 'metatrader', 'scanner', 'signals', 'settings'].forEach(t => {
    el(`tab-${t}`).classList.toggle('hidden', t !== name);
    el(`nav-${t}`).className = t === name ? 'py-1.5 rounded-xl pv-text bg-white/10' : 'py-1.5 rounded-xl text-slate-400';
  });
  if (name === 'scanner') setTimeout(() => { if (!lwChart) initLiveChart(); if (!liveBarsCache.length) loadLiveChart(); }, 60);
}

function resolveBrokerSymbol(s) {
  const c = (s || 'XAUUSD').toUpperCase();
  if (!brokerSymbols.length) return { symbol: c + (SA_BROKERS[el('mt5BrokerPreset').value]?.suffix || ''), verified: false };
  for (const a of (SYMBOL_ALIASES[c] || [c + 'm', c])) { const m = brokerSymbols.find(x => x.toUpperCase() === a.toUpperCase()); if (m) return { symbol: m, verified: true }; }
  return { symbol: c, verified: false };
}

function renderResult(r, sp = true) {
  lastScanData = r; localStorage.setItem('pv_ict_scan', JSON.stringify(r));
  currentSignalDir = (r.signal || 'WAIT').toUpperCase();
  el('inpExecSymbol').value = resolveBrokerSymbol(r.symbol).symbol;
  el('badgePairTf').textContent = `${r.symbol || 'CHART'} — ${r.timeframe || ''}`;
  el('badgeSignal').textContent = currentSignalDir;
  el('lblProbPct').textContent = `${r.win_probability || 0}%`; el('barProb').style.width = `${r.win_probability || 0}%`;
  el('lblSummary').textContent = r.summary || '—';
  el('listTrend').innerHTML = (r.trend_and_structure || ['—']).map(x => `<li>• ${x}</li>`).join('');
  el('listZones').innerHTML = (r.key_zones || ['—']).map(x => `<li>• ${x}</li>`).join('');
  el('outEntry').value = r.entry_price ?? ''; el('outSL').value = r.stop_loss ?? ''; el('outTP').value = r.take_profit ?? '';
  if (sp) { switchTab('signals'); speakCurrentSignal(); }
}

el('btnExecMt5').addEventListener('click', async () => {
  if (!metaRpcConn) return alert('Connect Broker first.');
  await executeParallelOrders(el('inpExecSymbol').value, parseFloat(el('inpExecLot').value) || 0.01, parseInt(el('inpExecCount').value || '1', 10), currentSignalDir, parseFloat(el('outEntry').value), parseFloat(el('outSL').value), parseFloat(el('outTP').value));
  showToast('Executed', 'Orders sent');
});

function showToast(t, s) { el('toastTitle').textContent = t; el('toastSub').textContent = s; el('toastBox').classList.remove('hidden'); setTimeout(() => el('toastBox').classList.add('hidden'), 2200); }
function setThemeColor(h) {
  const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(h);
  document.documentElement.style.setProperty('--pv-accent', h);
  document.documentElement.style.setProperty('--pv-rgb', m ? `${parseInt(m[1], 16)},${parseInt(m[2], 16)},${parseInt(m[3], 16)}` : '239,68,68');
  localStorage.setItem('pv_hex', h); syncHomeControls();
}
el('inpCustomColor').addEventListener('input', (e) => setThemeColor(e.target.value));
function toggleVoice() { voiceEnabled = !voiceEnabled; localStorage.setItem('pv_voice', voiceEnabled ? '1' : '0'); el('btnToggleVoiceAcc').textContent = voiceEnabled ? '🔊 ON' : '🔇 OFF'; }
function stopSpeaking() { if ('speechSynthesis' in window) window.speechSynthesis.cancel(); }
function speakText(t) {
  if (!voiceEnabled || !('speechSynthesis' in window) || !t) return;
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(String(t).replace(/[*_`#✓]/g, ''));
    u.lang = 'en-US';
    window.speechSynthesis.speak(u);
  } catch (e) {}
}
function speakCurrentSignal() { if (lastScanData) speakText(`${lastScanData.symbol} ${lastScanData.signal}. ${lastScanData.summary}`); }
function openAiModal() { el('aiModal').classList.remove('hidden'); }

async function callGemini(model, key, sys, contents, json = true) {
  const cfg = { temperature: 0.2 }; if (json) cfg.responseMimeType = 'application/json';
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ systemInstruction: { parts: [{ text: sys }] }, contents, generationConfig: cfg })
  });
  const d = await r.json(); if (d.error) throw new Error(d.error.message);
  return d.candidates[0].content.parts[0].text;
}

el('btnTestApi').addEventListener('click', async () => {
  const k = el('inpApiKey').value.trim(), b = el('lblApiTestStatus');
  b.classList.remove('hidden'); b.textContent = 'Testing...';
  try { await callGemini(el('inpModel').value.trim(), k, 'Reply OK', [{ role: 'user', parts: [{ text: 'OK' }] }], false); b.textContent = '✅ Connected!'; }
  catch (e) { b.textContent = '❌ ' + e.message; }
});
el('btnFetchModels').addEventListener('click', async () => {
  const k = el('inpApiKey').value.trim(); if (!k) return;
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(k)}`);
  const d = await r.json();
  el('modelSuggestions').innerHTML = (d.models || []).map(m => `<option value="${m.name.replace('models/', '')}"></option>`).join('');
  showToast('Models Loaded', 'Ready');
});
el('btnSendChat').addEventListener('click', async () => {
  const t = el('inpChat').value.trim(), k = el('inpApiKey').value.trim(); if (!t || !k) return;
  el('inpChat').value = ''; el('chatMessages').innerHTML += `<div class="ml-8 p-2 rounded-xl pv-bg text-white">${t}</div>`;
  const rep = await callGemini(el('inpModel').value.trim(), k, `You are Villain talking to ${el('inpUserName').value || 'Eric'}.`, [{ role: 'user', parts: [{ text: t }] }], false);
  el('chatMessages').innerHTML += `<div class="mr-4 p-2 rounded-xl bg-white/5">${rep}</div>`;
  speakText(rep);
});
el('btnMic').addEventListener('click', () => {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return alert('Use Chrome for mic.');
  const r = new SR();
  r.onresult = (e) => { el('inpChat').value = e.results[0][0].transcript; el('btnSendChat').click(); };
  r.start();
});
el('inpHeroUpload').addEventListener('change', (e) => {
  const f = e.target.files[0]; if (!f) return;
  const r = new FileReader();
  r.onload = (ev) => { localStorage.setItem('pv_hero_img', ev.target.result); el('heroCustomImg').src = ev.target.result; el('heroCustomImg').classList.remove('hidden'); el('heroDefaultSvg').classList.add('hidden'); };
  r.readAsDataURL(f);
});

function saveAllSettings() {
  localStorage.setItem('pv_brand', el('inpBrandName').value); localStorage.setItem('gv_user', el('inpUserName').value);
  localStorage.setItem('bp_model', el('inpModel').value); localStorage.setItem('bp_apikey', el('inpApiKey').value);
  localStorage.setItem('bp_mt5_login', el('mt5Login').value); localStorage.setItem('bp_mt5_server', el('mt5Server').value);
  localStorage.setItem('bp_meta_accid', el('inpMetaAccountId').value); localStorage.setItem('bp_meta_token', el('inpMetaToken').value);
  egUpdateGreetingText();
}
['inpBrandName', 'inpUserName', 'inpModel', 'inpApiKey', 'mt5Login', 'mt5Server', 'inpMetaAccountId', 'inpMetaToken'].forEach(id => el(id).addEventListener('input', saveAllSettings));

(function init() {
  setThemeColor(localStorage.getItem('pv_hex') || '#ef4444');
  setPlatform(mt5Platform);
  el('inpBrandName').value = localStorage.getItem('pv_brand') || 'VILLAIN PRO';
  el('inpUserName').value = localStorage.getItem('gv_user') || 'Eric';
  el('txtBotScript').value = localStorage.getItem('gv_script2') || DEFAULT_SCRIPT;
  el('inpModel').value = localStorage.getItem('bp_model') || 'gemini-2.5-flash';
  el('inpApiKey').value = localStorage.getItem('bp_apikey') || '';
  el('mt5Login').value = localStorage.getItem('bp_mt5_login') || '';
  el('mt5Server').value = localStorage.getItem('bp_mt5_server') || 'Exness-MT5Trial9';
  el('inpMetaAccountId').value = localStorage.getItem('bp_meta_accid') || '';
  el('inpMetaToken').value = localStorage.getItem('bp_meta_token') || '';
  const h = localStorage.getItem('pv_hero_img');
  if (h) { el('heroCustomImg').src = h; el('heroCustomImg').classList.remove('hidden'); el('heroDefaultSvg').classList.add('hidden'); }
  syncHomeControls();
  egRenderDashboard();
  switchBotPage(currentBotPage);
  document.body.addEventListener('click', () => currentBotPage === 'endgame' ? egSpeakGreeting(false) : speakGreeting(false), { once: true });
  if (el('inpMetaToken').value.trim()) connectMt5(true);
})();
