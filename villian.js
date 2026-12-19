el('btnInstallApp')?.addEventListener('click', async () => {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  await deferredPrompt.userChoice;
  deferredPrompt = null;
  el('btnInstallApp')?.classList.add('hidden');
});

function downloadAppIcon(size) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const h = localStorage.getItem('pv_hero_img');
  const save = () => {
    const a = document.createElement('a');
    a.download = `icon-${size}.png`;
    a.href = c.toDataURL('image/png');
    a.click();
    showToast('Icon Saved', `icon-${size}.png`);
  };
  if (h) {
    const i = new Image();
    i.onload = () => { ctx.drawImage(i, 0, 0, size, size); save(); };
    i.src = h;
  } else {
    ctx.fillStyle = '#050507';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = size * 0.06;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size * 0.38, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ef4444';
    ctx.font = `bold ${size * 0.35}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('V', size / 2, size / 2);
    save();
  }
}

const DEFAULT_SCRIPT =
  `I am Villain, Eric's ICT + SMC + CRT Trading Robot:\n` +
  `1. Follow HTF & LTF EMA 50/200 trend.\n` +
  `2. Track BSL/SSL, Judas Sweeps, FVGs, Order Blocks, BOS/CHoCH & CRT Sweeps.\n` +
  `3. Target 50% CRT TP1 and full range TP2 with Auto-BE at +1R.`;

const JSON_SCHEMA =
  `Return ONLY valid JSON: {"symbol":"","timeframe":"","timeframes_analyzed":"",` +
  `"signal":"BUY"|"SELL"|"WAIT","win_probability":0,"summary":"",` +
  `"trend_and_structure":[""],"key_zones":[""],"entry_price":null,"stop_loss":null,"take_profit":null}`;

const SA_BROKERS = {
  exness: { servers: ['Exness-MT5Real9', 'Exness-MT5Trial9', 'Exness-MT5Real'], suffix: 'm' },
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

const DERIV_MAP = { V75: 'R_75', 'V75(1S)': '1HZ75V', V100: 'R_100', V50: 'R_50', V25: 'R_25', V10: 'R_10', STEP: 'STPUSD' };
const TF_SECONDS = { '1m': 60, '5m': 300, '15m': 900, '30m': 1800, '1h': 3600, '4h': 14400, '1d': 86400 };
const SYMBOL_ALIASES = {
  NAS100: ['USTECm', 'USTEC', 'NAS100m', 'NAS100'],
  USTEC: ['USTECm', 'USTEC', 'NAS100m', 'NAS100'],
  US30: ['US30m', 'US30', 'DJ30m'],
  DE30: ['DE30m', 'DE30', 'GER40m'],
  XAUUSD: ['XAUUSDm', 'XAUUSDc', 'XAUUSD', 'GOLDm'],
  BTCUSD: ['BTCUSDm', 'BTCUSD'],
  V75: ['Volatility 75 Index', 'Volatility 75', 'R_75'],
  'V75(1S)': ['Volatility 75 (1s) Index', '1HZ75V'],
  V100: ['Volatility 100 Index', 'R_100'],
  STEP: ['Step Index', 'STPUSD']
};
const FEED_ALIASES = { USTEC: ['USTEC', 'US100', 'NAS100', 'NDX'], DE30: ['DE30', 'GER40', 'GER30'], US30: ['US30', 'DJ30'] };

let imgs = { 1: null, 2: null };
let activeRobotConfig = JSON.parse(localStorage.getItem('gv_cfg2') || 'null') || {
  symbol: 'XAUUSD', lot: 0.01, maxTrades: 2, execType: 'BOTH', tradeMode: 'SWING', autoBe: true
};
let mt5Platform = localStorage.getItem('gv_plat') || 'mt5';
let currentSignalDir = 'WAIT';
window.voiceEnabled = localStorage.getItem('pv_voice') !== '0';
let lastScanData = JSON.parse(localStorage.getItem('pv_ict_scan') || 'null');
let chatHistory = [];
let fetchedGeminiModels = JSON.parse(localStorage.getItem('bp_gemini_models') || '[]');
let recognition = null, isListening = false;
let lwChart = null, candleSeries = null, ema50Series = null, ema200Series = null;
let liveBarsCache = [], priceLines = [], brokerSymbols = [], upcomingNewsCache = [], autoBotTimer = null, wakeLockObj = null;
window.metaRpcConn = null;

function getGreetingText() {
  return `${getTimeWord()} ${(el('inpUserName')?.value || 'Eric').trim()}! Villain is online and ready.`;
}

function speakGreeting(force = false) {
  const m = getGreetingText();
  if (el('lblGreetingBanner')) el('lblGreetingBanner').textContent = `👋 ${m}`;
  if (force) {
    const p = window.voiceEnabled;
    window.voiceEnabled = true;
    speakText(m);
    window.voiceEnabled = p;
  } else {
    speakText(m);
  }
}

function syncHomeControls() {
  const c = activeRobotConfig;
  const on = 'py-2 rounded-xl pv-bg text-white';
  const off = 'py-2 rounded-xl bg-white/5 border border-white/10 text-slate-300';
  if (el('btnModeScalp')) el('btnModeScalp').className = c.tradeMode === 'SCALPING' ? on : off;
  if (el('btnModeIntraday')) el('btnModeIntraday').className = c.tradeMode === 'INTRADAY' ? on : off;
  if (el('btnModeSwing')) el('btnModeSwing').className = (c.tradeMode === 'SWING' || c.tradeMode === 'DAILY') ? on : off;
  if (el('btnDirBuy')) el('btnDirBuy').className = c.execType === 'BUY_ONLY' ? on : off;
  if (el('btnDirBoth')) el('btnDirBoth').className = c.execType === 'BOTH' ? on : off;
  if (el('btnDirSell')) el('btnDirSell').className = c.execType === 'SELL_ONLY' ? on : off;
  if (el('inpHomeLot')) el('inpHomeLot').value = c.lot;
  if (el('inpHomeTrades')) el('inpHomeTrades').value = c.maxTrades;
  if (el('inpExecCount')) el('inpExecCount').value = c.maxTrades;
  if (el('lblMiniBotPair')) el('lblMiniBotPair').textContent = `${c.symbol} (${c.tradeMode} ×${c.maxTrades})`;
  if (el('selectedSymbolsBar')) {
    el('selectedSymbolsBar').innerHTML =
      `<button type="button" onclick="openConfigModal('${c.symbol}')" ` +
      `class="px-3.5 py-1.5 rounded-full bg-black/70 border pv-border text-[11px] mono text-white font-bold flex items-center gap-2">` +
      `<span>${c.symbol}</span><span class="pv-text">•</span><span>${c.tradeMode}</span>` +
      `<span class="pv-text">•</span><span>×${c.maxTrades}</span><span class="pv-text">•</span><span>${c.lot}</span></button>`;
  }
}

function quickSetMode(m) {
  activeRobotConfig.tradeMode = m;
  localStorage.setItem('gv_cfg2', JSON.stringify(activeRobotConfig));
  syncHomeControls();
  showToast('Mode Updated', m);
}

function quickSetDir(d) {
  activeRobotConfig.execType = d;
  localStorage.setItem('gv_cfg2', JSON.stringify(activeRobotConfig));
  syncHomeControls();
  showToast('Direction Updated', d);
}

el('inpHomeLot')?.addEventListener('input', () => {
  activeRobotConfig.lot = parseFloat(el('inpHomeLot').value) || 0.01;
  localStorage.setItem('gv_cfg2', JSON.stringify(activeRobotConfig));
  syncHomeControls();
});

el('inpHomeTrades')?.addEventListener('input', () => {
  activeRobotConfig.maxTrades = Math.max(1, parseInt(el('inpHomeTrades').value || '1', 10));
  localStorage.setItem('gv_cfg2', JSON.stringify(activeRobotConfig));
  syncHomeControls();
});

function toggleHomeSymbols(w) {
  if (el('btnViewSelected')) {
    el('btnViewSelected').className = w === 'selected'
      ? 'px-3.5 py-1.5 rounded-full pv-bg text-white shadow-lg'
      : 'px-3.5 py-1.5 rounded-full bg-black/60 border border-white/20 text-slate-200';
  }
  if (el('btnViewAllowed')) {
    el('btnViewAllowed').className = w === 'allowed'
      ? 'px-3.5 py-1.5 rounded-full pv-bg text-white shadow-lg'
      : 'px-3.5 py-1.5 rounded-full bg-black/60 border border-white/20 text-slate-200';
  }
  el('selectedSymbolsBar')?.classList.toggle('hidden', w !== 'selected');
  el('allowedSymbolsPanel')?.classList.toggle('hidden', w !== 'allowed');
}

function openConfigModal(sym) {
  if (el('cfgSymbol')) el('cfgSymbol').value = sym || activeRobotConfig.symbol;
  if (el('cfgModalTitle')) el('cfgModalTitle').textContent = el('cfgSymbol')?.value || 'XAUUSD';
  if (el('cfgLot')) el('cfgLot').value = activeRobotConfig.lot;
  if (el('cfgMaxTrades')) el('cfgMaxTrades').value = activeRobotConfig.maxTrades;
  if (el('cfgExecType')) el('cfgExecType').value = activeRobotConfig.execType;
  if (el('cfgTradeMode')) el('cfgTradeMode').value = activeRobotConfig.tradeMode;
  if (el('cfgAutoBe')) el('cfgAutoBe').checked = activeRobotConfig.autoBe !== false;
  el('configModal')?.classList.remove('hidden');
}

el('cfgSymbol')?.addEventListener('change', () => {
  if (el('cfgModalTitle')) el('cfgModalTitle').textContent = el('cfgSymbol').value;
});

function saveSymbolConfig() {
  activeRobotConfig = {
    symbol: el('cfgSymbol')?.value || 'XAUUSD',
    lot: parseFloat(el('cfgLot')?.value || '0.01') || 0.01,
    maxTrades: Math.max(1, parseInt(el('cfgMaxTrades')?.value || '1', 10)),
    execType: el('cfgExecType')?.value || 'BOTH',
    tradeMode: el('cfgTradeMode')?.value || 'SWING',
    autoBe: el('cfgAutoBe') ? el('cfgAutoBe').checked : true
  };
  localStorage.setItem('gv_cfg2', JSON.stringify(activeRobotConfig));
  el('configModal')?.classList.add('hidden');
  syncHomeControls();
  showToast('Configured', activeRobotConfig.symbol);
}

function openStrategyModal() { el('strategyModal')?.classList.remove('hidden'); }
function saveBotScript() {
  if (el('txtBotScript')) localStorage.setItem('gv_script2', el('txtBotScript').value);
  el('strategyModal')?.classList.add('hidden');
  showToast('Saved', 'Script updated');
}
function resetBotScript() { if (el('txtBotScript')) el('txtBotScript').value = DEFAULT_SCRIPT; }

function fetchDerivCandles(ds, tf, lim = 160) {
  return new Promise((res, rej) => {
    const ws = new WebSocket('wss://ws.derivws.com/websockets/v3?app_id=1089');
    const t = setTimeout(() => { try { ws.close(); } catch (e) {} rej(new Error('Deriv timeout')); }, 7000);
    ws.onopen = () => ws.send(JSON.stringify({
      ticks_history: ds, adjust_start_time: 1, count: lim, end: 'latest', granularity: TF_SECONDS[tf] || 900, style: 'candles'
    }));
    ws.onmessage = (e) => {
      clearTimeout(t);
      try {
        const d = JSON.parse(e.data);
        ws.close();
        if (d.error) return rej(new Error(d.error.message));
        const arr = (d.candles || []).map((c) => ({
          time: Number(c.epoch), open: Number(c.open), high: Number(c.high), low: Number(c.low), close: Number(c.close)
        })).sort((a, b) => a.time - b.time);
        res(arr);
      } catch (err) { rej(err); }
    };
    ws.onerror = () => { clearTimeout(t); rej(new Error('Deriv WS error')); };
  });
}

async function fetchOhlcBars(sym, tf, lim = 180) {
  const cl = sym.trim().toUpperCase();
  if (DERIV_MAP[cl]) return await fetchDerivCandles(DERIV_MAP[cl], tf, lim);
  for (const c of (FEED_ALIASES[cl] || [cl])) {
    try {
      const r = await fetch(`https://biquote.io/api/${encodeURIComponent(c)}/ohlc?interval=${encodeURIComponent(tf)}&limit=${lim}`);
      if (r.ok) {
        const d = await r.json(), m = new Map();
        for (const b of (d.bars || [])) {
          const t = Math.floor(Date.parse(b.openTime) / 1000);
          if (!isNaN(t)) m.set(t, { time: t, open: Number(b.open), high: Number(b.high), low: Number(b.low), close: Number(b.close) });
        }
        const arr = Array.from(m.values()).sort((a, b) => a.time - b.time);
        if (arr.length) return arr;
      }
    } catch (e) {}
  }
  if (cl === 'BTCUSD' || cl === 'ETHUSD') {
    const pair = cl === 'BTCUSD' ? 'BTCUSDT' : 'ETHUSDT';
    const r = await fetch(`https://api.binance.com/api/v3/klines?symbol=${pair}&interval=${encodeURIComponent(tf)}&limit=${lim}`);
    if (r.ok) {
      return (await r.json()).map((x) => ({
        time: Math.floor(x[0] / 1000), open: Number(x[1]), high: Number(x[2]), low: Number(x[3]), close: Number(x[4])
      }));
    }
  }
  throw new Error(`Feed unavailable for ${cl}. Use Screenshot.`);
}

function calcEmaVal(c, p) {
  const k = 2 / (p + 1);
  let e = c[0];
  for (let i = 1; i < c.length; i++) e = c[i] * k + e * (1 - k);
  return e;
}

function addAutoLog(m) {
  if (el('autoBotLog')) {
    el('autoBotLog').innerHTML = `<div><span class="pv-text">[${new Date().toLocaleTimeString()}]</span> ${m}</div>` + el('autoBotLog').innerHTML;
  }
}

function minimizeConsole() {
  el('botConsoleCard')?.classList.add('hidden');
  if (autoBotTimer) el('minimizedBotBar')?.classList.remove('hidden');
}

async function requestKeepAwake() {
  try { if ('wakeLock' in navigator && !wakeLockObj) wakeLockObj = await navigator.wakeLock.request('screen'); } catch (e) {}
}

function startAutoBot() {
  el('botConsoleCard')?.classList.remove('hidden');
  el('minimizedBotBar')?.classList.add('hidden');
  el('heroRing')?.classList.add('bot-active-ring');
  requestKeepAwake();
  if (autoBotTimer) return;
  if (!window.metaRpcConn) addAutoLog('Broker offline (check MetaTrader tab).');
  runAutoBotCycle();
  autoBotTimer = setInterval(runAutoBotCycle, 60000);
  showToast('Villain Active', `${activeRobotConfig.symbol} ×${activeRobotConfig.maxTrades}`);
}

function stopAutoBot() {
  clearInterval(autoBotTimer);
  autoBotTimer = null;
  if (wakeLockObj) { try { wakeLockObj.release(); } catch (e) {} wakeLockObj = null; }
  el('heroRing')?.classList.remove('bot-active-ring');
  el('minimizedBotBar')?.classList.add('hidden');
  addAutoLog('Villain stopped.');
  showToast('Villain Stopped', 'Paused');
}

async function executeParallelOrders(sym, lot, cnt, dir, entry, sl, tp) {
  const dec = Math.max(2, ((entry || '').toString().split('.')[1] || '').length || 2);
  const tp1 = entry && tp ? Number((entry + (tp - entry) * 0.55).toFixed(dec)) : tp;
  return Promise.all(Array.from({ length: cnt }, (_, i) =>
    dir === 'BUY'
      ? window.metaRpcConn.createMarketBuyOrder(sym, lot, sl, (cnt > 1 && i === 0) ? tp1 : tp, { comment: 'VillainBot' })
      : window.metaRpcConn.createMarketSellOrder(sym, lot, sl, (cnt > 1 && i === 0) ? tp1 : tp, { comment: 'VillainBot' })
  ));
}

async function runAutoBotCycle() {
  const key = el('inpApiKey')?.value.trim();
  if (!key) return addAutoLog('Add Gemini Key under Settings.');
  const cfg = activeRobotConfig;
  const [etf, btf, minRR, minP] =
    cfg.tradeMode === 'SCALPING' ? ['15m', '1h', 1.2, 65] :
    cfg.tradeMode === 'INTRADAY' ? ['30m', '4h', 1.4, 68] :
    cfg.tradeMode === 'DAILY' ? ['4h', '1d', 1.6, 70] : ['1h', '4h', 1.5, 70];

  let samePos = [];
  if (window.metaRpcConn) {
    try {
      const allPos = (await window.metaRpcConn.getPositions()) || [];
      const rs = resolveBrokerSymbol(cfg.symbol).symbol;
      samePos = allPos.filter((p) => p.symbol.toUpperCase() === rs.toUpperCase());
      if (cfg.autoBe) {
        for (const p of samePos) {
          if (!p.stopLoss || !p.takeProfit) continue;
          const isB = (p.type || '').includes('BUY');
          const risk = Math.abs(p.openPrice - p.stopLoss);
          const beDone = isB ? p.stopLoss >= p.openPrice : p.stopLoss <= p.openPrice;
          if (!beDone && risk > 0 && ((isB ? p.currentPrice - p.openPrice : p.openPrice - p.currentPrice) >= risk)) {
            await window.metaRpcConn.modifyPosition(p.id, p.openPrice, p.takeProfit);
            addAutoLog(`🛡️ Auto-BE on ${p.symbol}`);
          }
        }
      }
      if (samePos.length >= cfg.maxTrades) return addAutoLog(`Holding ${samePos.length}/${cfg.maxTrades} on ${rs}.`);
    } catch (e) {}
  }

  try {
    addAutoLog(`Scanning ${cfg.symbol} (${etf}/${btf})...`);
    const [eb, bb] = await Promise.all([fetchOhlcBars(cfg.symbol, etf, 210), fetchOhlcBars(cfg.symbol, btf, 210)]);
    const bc = bb.map((b) => b.close), ec = eb.map((b) => b.close);
    const e50 = calcEmaVal(bc, 50), e200 = calcEmaVal(bc, 200);
    const bp = bc[bc.length - 1], ep = ec[ec.length - 1];
    let dir = 'NONE';
    if (bp > e50 && e50 > e200 && ep > calcEmaVal(ec, 50)) dir = 'BUY';
    else if (bp < e50 && e50 < e200 && ep < calcEmaVal(ec, 50)) dir = 'SELL';
    if (dir === 'NONE') return addAutoLog(`Waiting for ${btf} EMA 50/200 trend.`);
    if ((cfg.execType === 'BUY_ONLY' && dir !== 'BUY') || (cfg.execType === 'SELL_ONLY' && dir !== 'SELL')) {
      return addAutoLog(`Blocked by ${cfg.execType}.`);
    }
    const barsTxt = eb.slice(-30).map((b) => `[${b.open},${b.high},${b.low},${b.close}]`).join(' ');
    const raw = await callGemini(el('inpModel')?.value.trim(), key, `${el('txtBotScript')?.value || DEFAULT_SCRIPT}\n${JSON_SCHEMA}`, [{ role: 'user', parts: [{ text: `Analyze LIVE ${cfg.symbol} (${etf}/${btf}). Trend=${dir}. Bars: ${barsTxt}` }] }], true);
    const m = raw.match(/\{[\s\S]*\}/);
    if (!m) return;
    const p = JSON.parse(m[0]), sig = (p.signal || 'WAIT').toUpperCase();
    if (sig !== dir || Number(p.win_probability || 0) < minP || !p.stop_loss || !p.take_profit) {
      return addAutoLog(`${cfg.symbol}: WAIT (${p.win_probability || 0}%).`);
    }
    if (Math.abs(p.take_profit - ep) / Math.abs(ep - p.stop_loss) < minRR) return addAutoLog(`R:R < 1:${minRR}`);
    renderResult(p, false);
    if (!window.metaRpcConn) return addAutoLog(`A+ ${sig} found (broker offline).`);
    const rs = resolveBrokerSymbol(cfg.symbol).symbol;
    const need = Math.max(1, cfg.maxTrades - samePos.length);
    await executeParallelOrders(rs, cfg.lot, need, sig, ep, p.stop_loss, p.take_profit);
    addAutoLog(`🔥 EXECUTED ${need}× ${sig} ${cfg.lot} ${rs}!`);
    speakText(`Eric, ${need} ${sig} orders executed on ${rs}.`);
    await syncMt5Account();
  } catch (err) {
    addAutoLog(`${cfg.symbol} err: ${err.message}`);
  }
}

function setPlatform(p) {
  mt5Platform = p;
  localStorage.setItem('gv_plat', p);
  if (el('btnPlatMt4')) el('btnPlatMt4').className = p === 'mt4' ? 'py-1.5 rounded-lg text-xs font-bold pv-bg text-white' : 'py-1.5 rounded-lg text-xs font-bold text-slate-400';
  if (el('btnPlatMt5')) el('btnPlatMt5').className = p === 'mt5' ? 'py-1.5 rounded-lg text-xs font-bold pv-bg text-white' : 'py-1.5 rounded-lg text-xs font-bold text-slate-400';
}

el('mt5BrokerPreset')?.addEventListener('change', () => {
  const b = SA_BROKERS[el('mt5BrokerPreset').value];
  if (b?.servers.length) {
    if (el('mt5Server')) el('mt5Server').value = b.servers[0];
    if (el('saServerList')) el('saServerList').innerHTML = b.servers.map((s) => `<option value="${s}"></option>`).join('');
  }
  saveAllSettings();
});

async function connectMt5(silent = false) {
  const login = el('mt5Login')?.value.trim() || '';
  const pass = el('mt5Password')?.value || '';
  const server = el('mt5Server')?.value.trim() || '';
  const accId = (el('inpMetaAccountId')?.value || '').trim().replace(/\s+/g, '');
  const token = (el('inpMetaToken')?.value || '').trim().replace(/\s+/g, '');
  if (!token) {
    if (el('hdrConnPill')) el('hdrConnPill').textContent = '● OFFLINE';
    if (!silent) alert('Paste Host Robot Key (MetaApi Token) first.');
    return;
  }
  if (el('hdrConnPill')) el('hdrConnPill').textContent = '● CONNECTING';
  if (!silent && el('btnConnectMt5')) el('btnConnectMt5').textContent = 'CONNECTING...';
  const start = Date.now();
  while (typeof MetaApi === 'undefined' && Date.now() - start < 12000) await new Promise((r) => setTimeout(r, 400));
  if (typeof MetaApi === 'undefined') {
    if (el('hdrConnPill')) el('hdrConnPill').textContent = '● OFFLINE';
    if (!silent) alert('SDK loading. Try again.');
    return;
  }
  try {
    const api = new (MetaApi.default || MetaApi)(token);
    let acc = accId ? await api.metatraderAccountApi.getAccount(accId) : null;
    if (!acc && login) {
      acc = ((await api.metatraderAccountApi.getAccountsWithInfiniteScrollPagination()) || []).find((a) => String(a.login) === login);
    }
    if (!acc) {
      if (silent) { if (el('hdrConnPill')) el('hdrConnPill').textContent = '● OFFLINE'; return; }
      if (!login || !pass || !server) throw new Error('Enter Login, Password & Server.');
      acc = await api.metatraderAccountApi.createAccount({
        login, password: pass, name: `${server}-${login}`, server, platform: mt5Platform, magic: 123456, type: 'cloud-g2'
      });
    }
    if (el('inpMetaAccountId')) el('inpMetaAccountId').value = acc.id;
    saveAllSettings();
    if (acc.state !== 'DEPLOYED') await acc.deploy();
    await acc.waitConnected();
    window.metaRpcConn = acc.getRPCConnection();
    await window.metaRpcConn.connect();
    await window.metaRpcConn.waitSynchronized();
    try {
      brokerSymbols = (await window.metaRpcConn.getSymbols()) || [];
      if (el('brokerSymbolsList')) el('brokerSymbolsList').innerHTML = brokerSymbols.map((s) => `<option value="${s}"></option>`).join('');
    } catch (e) {}
    ['mt5ConnBadge', 'hdrConnPill'].forEach((id) => {
      if (el(id)) {
        el(id).textContent = '● CONNECTED';
        el(id).className = 'px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30';
      }
    });
    el('mt5ConnectedBox')?.classList.remove('hidden');
    if (el('mt5LiveNotice')) el('mt5LiveNotice').textContent = `Connected: ${acc.server} (${acc.login}) • ${brokerSymbols.length} symbols ✓`;
    if (el('lblHomeBrokerSummary')) el('lblHomeBrokerSummary').textContent = `Connected: ${acc.server} (${acc.login})`;
    await syncMt5Account();
  } catch (e) {
    if (el('hdrConnPill')) el('hdrConnPill').textContent = '● OFFLINE';
    if (!silent) alert('Broker Error: ' + (e.message || e));
  } finally {
    if (el('btnConnectMt5')) el('btnConnectMt5').textContent = 'CONNECT TO BROKER';
  }
}
el('btnConnectMt5')?.addEventListener('click', () => connectMt5(false));

async function syncMt5Account() {
  if (!window.metaRpcConn) return;
  try {
    const [acc, pos] = await Promise.all([window.metaRpcConn.getAccountInformation(), window.metaRpcConn.getPositions()]);
    el('mt5MetricsGrid')?.classList.remove('hidden');
    if (el('mt5Bal')) el('mt5Bal').textContent = `$${Number(acc.balance).toFixed(2)}`;
    if (el('mt5Eq')) el('mt5Eq').textContent = `$${Number(acc.equity).toFixed(2)}`;
    if (el('mt5Free')) el('mt5Free').textContent = `$${Number(acc.freeMargin).toFixed(2)}`;
    const pList = Array.isArray(pos) ? pos : [];
    if (el('mt5PositionsList')) {
      el('mt5PositionsList').innerHTML = pList.length
        ? pList.map((p) => {
            const isB = (p.type || '').includes('BUY'), pr = Number(p.profit || 0);
            return `<div class="p-2.5 rounded-xl bg-[#06070a] border border-white/10 flex justify-between items-center">` +
              `<div><div class="mono font-bold text-white">${p.symbol} <span class="${isB ? 'text-emerald-400' : 'text-rose-400'}">${isB ? 'BUY' : 'SELL'} ${p.volume}</span></div>` +
              `<div class="text-[10px] text-slate-400 mono">Open:${p.openPrice} SL:${p.stopLoss || '—'} TP:${p.takeProfit || '—'}</div></div>` +
              `<div class="text-right space-y-1"><div class="mono font-bold ${pr >= 0 ? 'text-emerald-300' : 'text-rose-300'}">${pr >= 0 ? '+' : ''}$${pr.toFixed(2)}</div>` +
              `<div class="flex gap-1"><button type="button" onclick="movePosBE('${p.id}',${p.openPrice},${p.takeProfit || 0})" class="px-2 py-0.5 rounded bg-white/10 text-emerald-300 text-[10px]">BE</button>` +
              `<button type="button" onclick="closePos('${p.id}')" class="px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 text-[10px]">Close</button></div></div></div>`;
          }).join('')
        : '<div class="text-slate-500">No open MT5 positions.</div>';
    }
  } catch (e) {}
}

async function movePosBE(id, openP, tp) {
  if (!window.metaRpcConn) return;
  try { await window.metaRpcConn.modifyPosition(id, Number(openP), tp ? Number(tp) : undefined); showToast('Breakeven', 'SL at entry'); syncMt5Account(); }
  catch (e) { alert(e.message); }
}

async function closePos(id) {
  if (!window.metaRpcConn || !confirm('Close trade?')) return;
  try { await window.metaRpcConn.closePosition(id); showToast('Closed', 'Trade closed'); syncMt5Account(); }
  catch (e) { alert(e.message); }
}

el('btnViewAccInfo')?.addEventListener('click', syncMt5Account);
el('btnMt5Logout')?.addEventListener('click', () => {
  window.metaRpcConn = null;
  brokerSymbols = [];
  if (el('mt5ConnBadge')) el('mt5ConnBadge').textContent = '● OFFLINE';
  if (el('hdrConnPill')) el('hdrConnPill').textContent = '● OFFLINE';
  el('mt5ConnectedBox')?.classList.add('hidden');
});

function initLiveChart() {
  if (lwChart || typeof LightweightCharts === 'undefined' || !el('liveChartBox')) return;
  lwChart = LightweightCharts.createChart(el('liveChartBox'), {
    width: el('liveChartBox').clientWidth || 340, height: 265,
    layout: { background: { color: '#06070a' }, textColor: '#94a3b8' },
    grid: { vertLines: { color: 'rgba(255,255,255,0.04)' }, horzLines: { color: 'rgba(255,255,255,0.04)' } },
    timeScale: { timeVisible: true, secondsVisible: false }
  });
  candleSeries = lwChart.addCandlestickSeries({ upColor: '#10b981', downColor: '#f43f5e', borderUpColor: '#10b981', borderDownColor: '#f43f5e', wickUpColor: '#10b981', wickDownColor: '#f43f5e' });
  ema50Series = lwChart.addLineSeries({ color: '#38bdf8', lineWidth: 1.5, priceLineVisible: false });
  ema200Series = lwChart.addLineSeries({ color: '#ef4444', lineWidth: 1.5, priceLineVisible: false });
}

async function loadLiveChart() {
  const sym = el('livePair')?.value || 'XAUUSD', tf = el('liveTf')?.value || '1h';
  el('liveErrBox')?.classList.add('hidden');
  if (el('liveChartHeader')) el('liveChartHeader').textContent = `${sym} • ${tf.toUpperCase()} • EMA 50/200`;
  if (el('livePriceBadge')) el('livePriceBadge').textContent = 'Loading...';
  try {
    liveBarsCache = await fetchOhlcBars(sym, tf, 180);
    if (!lwChart) initLiveChart();
    if (!candleSeries) return;
    candleSeries.setData(liveBarsCache);
    const c = liveBarsCache.map((b) => b.close);
    let e50 = c[0], e200 = c[0];
    ema50Series.setData(liveBarsCache.map((b, i) => { e50 = i ? b.close * (2 / 51) + e50 * (49 / 51) : b.close; return { time: b.time, value: e50 }; }));
    ema200Series.setData(liveBarsCache.map((b, i) => { e200 = i ? b.close * (2 / 201) + e200 * (199 / 201) : b.close; return { time: b.time, value: e200 }; }));
    lwChart.timeScale().fitContent();
    if (el('livePriceBadge')) el('livePriceBadge').textContent = c[c.length - 1];
  } catch (e) {
    liveBarsCache = [];
    if (el('livePriceBadge')) el('livePriceBadge').textContent = 'Offline';
    if (el('liveErrBox')) { el('liveErrBox').textContent = e.message; el('liveErrBox').classList.remove('hidden'); }
  }
}

function drawSignalLinesOnChart(entry, sl, tp) {
  if (!candleSeries) return;
  priceLines.forEach((l) => candleSeries.removePriceLine(l));
  priceLines = [];
  if (entry) priceLines.push(candleSeries.createPriceLine({ price: Number(entry), color: '#fff', lineWidth: 1, lineStyle: 2, title: 'ENTRY' }));
  if (sl) priceLines.push(candleSeries.createPriceLine({ price: Number(sl), color: '#f43f5e', lineWidth: 2, title: 'SL' }));
  if (tp) priceLines.push(candleSeries.createPriceLine({ price: Number(tp), color: '#10b981', lineWidth: 2, title: 'TP' }));
}

el('livePair')?.addEventListener('change', loadLiveChart);
el('liveTf')?.addEventListener('change', loadLiveChart);
el('btnRefreshLive')?.addEventListener('click', loadLiveChart);

function startScanAnim(type) {
  const ov = el(type === 'live' ? 'liveScanOverlay' : 'photoScanOverlay');
  const st = el(type === 'live' ? 'liveScanStep' : 'photoScanStep');
  const bar = el(type === 'live' ? 'liveScanBar' : 'photoScanBar');
  const steps = [[25, '1/4 EMA 50/200 Trend Lock...'], [52, '2/4 ICT Liquidity + SMC OB...'], [78, '3/4 CRT Candle Range Sweep...'], [95, '4/4 Locking Entry, SL & TP...']];
  ov?.classList.remove('hidden');
  let i = 0;
  if (st) st.textContent = steps[0][1];
  if (bar) bar.style.width = '25%';
  return setInterval(() => { i = Math.min(i + 1, 3); if (st) st.textContent = steps[i][1]; if (bar) bar.style.width = steps[i][0] + '%'; }, 1000);
}

el('btnAnalyzeLive')?.addEventListener('click', async () => {
  const key = el('inpApiKey')?.value.trim();
  if (!key) return alert('Add Gemini Key in Settings.');
  if (!liveBarsCache.length) await loadLiveChart();
  if (!liveBarsCache.length) return;
  el('liveErrBox')?.classList.add('hidden');
  const timer = startScanAnim('live');
  try {
    const sym = el('livePair').value, tf = el('liveTf').value, htf = (tf === '5m' || tf === '15m') ? '1h' : '4h';
    let htfSum = '';
    try { const hb = await fetchOhlcBars(sym, htf, 60); htfSum = `HTF (${htf}) EMA50=${calcEmaVal(hb.map((b) => b.close), 50).toFixed(4)}`; } catch (e) {}
    let shot = null;
    try { shot = lwChart.takeScreenshot().toDataURL('image/png').split(',')[1]; } catch (e) {}
    const parts = [{ text: `Analyze LIVE ${sym} ${tf}. ${htfSum}. Bars: ${liveBarsCache.slice(-30).map((b) => `[${b.open},${b.high},${b.low},${b.close}]`).join(' ')}` }];
    if (shot) parts.push({ inline_data: { mime_type: 'image/png', data: shot } });
    const raw = await callGemini(el('inpModel')?.value.trim(), key, `${el('txtBotScript')?.value || DEFAULT_SCRIPT}\n${JSON_SCHEMA}`, [{ role: 'user', parts }], true);
    const p = JSON.parse(raw.match(/\{[\s\S]*\}/)[0]);
    drawSignalLinesOnChart(p.entry_price, p.stop_loss, p.take_profit);
    renderResult(p, true);
  } catch (e) {
    if (el('liveErrBox')) { el('liveErrBox').textContent = 'Scan failed: ' + e.message; el('liveErrBox').classList.remove('hidden'); }
  } finally {
    clearInterval(timer);
    el('liveScanOverlay')?.classList.add('hidden');
  }
});

[1, 2].forEach((n) => {
  const drop = el(`dropZone${n}`), inp = el(`fileInput${n}`), clr = el(`btnClearImg${n}`);
  drop?.addEventListener('click', (e) => { if (e.target.id !== `btnClearImg${n}`) inp?.click(); });
  inp?.addEventListener('change', (e) => {
    const f = e.target.files[0]; if (!f) return;
    const r = new FileReader();
    r.onload = (ev) => {
      imgs[n] = ev.target.result.split(',')[1];
      if (el(`previewFull${n}`)) el(`previewFull${n}`).src = ev.target.result;
      el(`dropPlaceholder${n}`)?.classList.add('hidden');
      el(`previewContainer${n}`)?.classList.remove('hidden');
      if (el('btnScan')) el('btnScan').disabled = !imgs[1];
      el('errorBox')?.classList.add('hidden');
    };
    r.readAsDataURL(f);
  });
  clr?.addEventListener('click', (e) => {
    e.stopPropagation(); imgs[n] = null; if (inp) inp.value = '';
    el(`dropPlaceholder${n}`)?.classList.remove('hidden');
    el(`previewContainer${n}`)?.classList.add('hidden');
    if (el('btnScan')) el('btnScan').disabled = !imgs[1];
  });
});

el('btnScan')?.addEventListener('click', async () => {
  const key = el('inpApiKey')?.value.trim();
  if (!key) return alert('Add Gemini Key in Settings.');
  el('errorBox')?.classList.add('hidden');
  if (el('btnScan')) el('btnScan').disabled = true;
  const timer = startScanAnim('photo');
  try {
    const parts = [{ text: `Analyze chart. Asset:${el('inpAssetHint')?.value || 'Auto'}, TF:${el('selTfHint')?.value || 'Auto'}.` }, { inline_data: { mime_type: 'image/png', data: imgs[1] } }];
    if (imgs[2]) parts.push({ inline_data: { mime_type: 'image/png', data: imgs[2] } });
    const raw = await callGemini(el('inpModel')?.value.trim(), key, `${el('txtBotScript')?.value || DEFAULT_SCRIPT}\n${JSON_SCHEMA}`, [{ role: 'user', parts }], true);
    renderResult(JSON.parse(raw.match(/\{[\s\S]*\}/)[0]), true);
  } catch (e) {
    if (el('errorBox')) { el('errorBox').textContent = e.message; el('errorBox').classList.remove('hidden'); }
  } finally {
    clearInterval(timer);
    el('photoScanOverlay')?.classList.add('hidden');
    if (el('btnScan')) el('btnScan').disabled = !imgs[1];
  }
});

function setScanSubMode(m) {
  el('liveSection')?.classList.toggle('hidden', m !== 'live');
  el('photoSection')?.classList.toggle('hidden', m !== 'photo');
  if (el('btnModeLive')) el('btnModeLive').className = m === 'live' ? 'py-2 rounded-xl text-xs font-bold pv-bg text-white' : 'py-2 rounded-xl text-xs font-bold text-slate-400';
  if (el('btnModePhoto')) el('btnModePhoto').className = m === 'photo' ? 'py-2 rounded-xl text-xs font-bold pv-bg text-white' : 'py-2 rounded-xl text-xs font-bold text-slate-400';
  if (m === 'live' && lwChart && el('liveChartBox')) setTimeout(() => lwChart.applyOptions({ width: el('liveChartBox').clientWidth }), 40);
}

function switchTab(name) {
  ['home', 'metatrader', 'scanner', 'signals', 'settings'].forEach((t) => {
    el(`tab-${t}`)?.classList.toggle('hidden', t !== name);
    const b = el(`nav-${t}`);
    if (b) {
      if (t === name) { b.classList.add('pv-text', 'bg-white/10'); b.classList.remove('text-slate-400'); }
      else { b.classList.remove('pv-text', 'bg-white/10'); b.classList.add('text-slate-400'); }
    }
  });
  if (name === 'scanner') {
    setTimeout(() => {
      if (!lwChart) initLiveChart();
      if (lwChart && el('liveChartBox')) lwChart.applyOptions({ width: el('liveChartBox').clientWidth });
      if (!liveBarsCache.length) loadLiveChart();
    }, 60);
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function resolveBrokerSymbol(rawSym) {
  const clean = (rawSym || 'XAUUSD').replace(/[^A-Za-z0-9()]/g, '').toUpperCase();
  if (!brokerSymbols.length) {
    const base = clean === 'NAS100' ? 'USTEC' : clean === 'GER30' ? 'DE30' : clean;
    return { symbol: base + (SA_BROKERS[el('mt5BrokerPreset')?.value || 'exness']?.suffix || ''), verified: false };
  }
  for (const c of (SYMBOL_ALIASES[clean] || [clean + 'm', clean + 'c', clean])) {
    const ex = brokerSymbols.find((s) => s.toUpperCase() === c.toUpperCase());
    if (ex) return { symbol: ex, verified: true };
  }
  const part = brokerSymbols.find((s) => s.toUpperCase().startsWith(clean));
  return part ? { symbol: part, verified: true } : { symbol: clean, verified: false };
}

function renderResult(raw, sp = true) {
  lastScanData = raw;
  localStorage.setItem('pv_ict_scan', JSON.stringify(raw));
  const sig = (raw.signal || 'WAIT').toUpperCase();
  currentSignalDir = sig;
  const res = resolveBrokerSymbol(raw.symbol);
  if (el('inpExecSymbol')) el('inpExecSymbol').value = res.symbol;
  if (el('lblSymbolMatchNote')) {
    el('lblSymbolMatchNote').classList.toggle('hidden', !brokerSymbols.length);
    el('lblSymbolMatchNote').className = res.verified ? 'text-[10px] mono text-emerald-300' : 'text-[10px] mono text-amber-300';
    el('lblSymbolMatchNote').textContent = res.verified ? `✓ Matched: ${res.symbol}` : `⚠ "${raw.symbol}" not found`;
  }
  if (el('badgePairTf')) el('badgePairTf').textContent = `${raw.symbol || 'CHART'} — ${raw.timeframe || 'TF'}`;
  if (el('lblTimeframesUsed')) el('lblTimeframesUsed').textContent = raw.timeframes_analyzed || raw.timeframe || 'ICT + SMC + CRT';
  if (el('badgeSignal')) {
    el('badgeSignal').className = 'px-3.5 py-1 rounded-full text-xs font-extrabold border ' + (sig === 'BUY' ? 'bg-emerald-500/20 text-emerald-300' : sig === 'SELL' ? 'bg-rose-500/20 text-rose-300' : 'bg-amber-500/20 text-amber-300');
    el('badgeSignal').textContent = sig;
  }
  const prob = Math.max(0, Math.min(100, Number(raw.win_probability || 0)));
  if (el('lblProbPct')) el('lblProbPct').textContent = `${prob}%`;
  if (el('barProb')) el('barProb').style.width = `${prob}%`;
  if (el('lblSummary')) el('lblSummary').textContent = raw.summary || '—';
  if (el('listTrend')) el('listTrend').innerHTML = (raw.trend_and_structure || ['—']).map((x) => `<li>• ${x}</li>`).join('');
  if (el('listZones')) el('listZones').innerHTML = (raw.key_zones || ['—']).map((x) => `<li>• ${x}</li>`).join('');
  if (el('outEntry')) el('outEntry').value = raw.entry_price ?? '';
  if (el('outSL')) el('outSL').value = raw.stop_loss ?? '';
  if (el('outTP')) el('outTP').value = raw.take_profit ?? '';
  recalculateRR();
  if (sp) {
    const h = JSON.parse(localStorage.getItem('pv_ict_history') || '[]');
    h.unshift({ time: new Date().toLocaleTimeString(), symbol: raw.symbol, tf: raw.timeframe, signal: sig, prob, entry: raw.entry_price });
    localStorage.setItem('pv_ict_history', JSON.stringify(h.slice(0, 15)));
    renderHistory();
    switchTab('signals');
    speakCurrentSignal();
  }
}

function recalculateRR() {
  const e = parseFloat(el('outEntry')?.value), s = parseFloat(el('outSL')?.value), t = parseFloat(el('outTP')?.value);
  if (!el('outRR')) return;
  if (isNaN(e) || isNaN(s) || e === s) { el('outRR').textContent = '—'; return; }
  const dist = Math.abs(e - s), isB = currentSignalDir === 'BUY' || (currentSignalDir !== 'SELL' && s < e);
  const dec = Math.max(2, Math.min(4, ((e.toString().split('.')[1] || '').length) || 2));
  const be = (e + (isB ? 1 : -1) * dist * 1.5).toFixed(dec);
  el('outRR').textContent = !isNaN(t) ? `1:${(Math.abs(t - e) / dist).toFixed(2)} • BE@${be}` : `BE@${be}`;
}
['outEntry', 'outSL', 'outTP'].forEach((id) => el(id)?.addEventListener('input', recalculateRR));

function renderHistory() {
  if (!el('historyList')) return;
  const h = JSON.parse(localStorage.getItem('pv_ict_history') || '[]');
  el('historyList').innerHTML = h.length
    ? h.map((x) => `<div class="flex justify-between p-2 rounded-xl bg-[#06070a] border border-white/10"><div><span class="mono font-bold ${x.signal === 'BUY' ? 'text-emerald-400' : 'text-rose-400'}">${x.signal}</span> <span class="text-white ml-1">${x.symbol} (${x.tf})</span></div><div class="mono text-slate-400">${x.prob}% • ${x.entry || 'Wait'}</div></div>`).join('')
    : '<div class="text-slate-500">No scans yet.</div>';
}
el('btnClearHistory')?.addEventListener('click', () => { localStorage.removeItem('pv_ict_history'); renderHistory(); });

el('btnExecMt5')?.addEventListener('click', async () => {
  if (!window.metaRpcConn) return alert('Connect broker under MetaTrader tab first.');
  const sym = el('inpExecSymbol')?.value.trim() || 'XAUUSD';
  const vol = parseFloat(el('inpExecLot')?.value || '0.01') || 0.01;
  const count = Math.max(1, parseInt(el('inpExecCount')?.value || '1', 10));
  const e = parseFloat(el('outEntry')?.value), sl = parseFloat(el('outSL')?.value), tp = parseFloat(el('outTP')?.value);
  if (currentSignalDir === 'WAIT' || isNaN(sl)) return alert('Need BUY/SELL and SL first.');
  if (!confirm(`Execute ${count}× ${currentSignalDir} ${vol} ${sym}?`)) return;
  try {
    el('btnExecMt5').textContent = 'Sending...';
    await executeParallelOrders(sym, vol, count, currentSignalDir, isNaN(e) ? null : e, sl, isNaN(tp) ? undefined : tp);
    showToast('Executed', `${count}× ${currentSignalDir}`);
    syncMt5Account();
  } catch (err) { alert('Trade Error: ' + err.message); }
  finally { el('btnExecMt5').textContent = '⚡ Execute Orders Simultaneously on MT5'; }
});

function showToast(t, s) {
  if (!el('toastBox')) return;
  if (el('toastTitle')) el('toastTitle').textContent = t;
  if (el('toastSub')) el('toastSub').textContent = s;
  el('toastBox').classList.remove('hidden');
  clearTimeout(window._tT);
  window._tT = setTimeout(() => el('toastBox')?.classList.add('hidden'), 2400);
}

function hexToRgb(h) {
  const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(h);
  return m ? `${parseInt(m[1], 16)},${parseInt(m[2], 16)},${parseInt(m[3], 16)}` : '239,68,68';
}

function setThemeColor(h) {
  document.documentElement.style.setProperty('--pv-accent', h);
  document.documentElement.style.setProperty('--pv-rgb', hexToRgb(h));
  if (el('inpCustomColor')) el('inpCustomColor').value = h;
  localStorage.setItem('pv_hex', h);
  syncHomeControls();
}
el('inpCustomColor')?.addEventListener('input', (e) => setThemeColor(e.target.value));

function toggleVoice() {
  window.voiceEnabled = !window.voiceEnabled;
  localStorage.setItem('pv_voice', window.voiceEnabled ? '1' : '0');
  if (el('btnToggleVoiceAcc')) el('btnToggleVoiceAcc').textContent = window.voiceEnabled ? '🔊 ON' : '🔇 OFF';
  if (!window.voiceEnabled) stopSpeaking(); else speakText('Voice ready.');
}

function stopSpeaking() { if ('speechSynthesis' in window) window.speechSynthesis.cancel(); }
function speakText(t) {
  if (!window.voiceEnabled || !('speechSynthesis' in window) || !t) return;
  try { window.speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(String(t).replace(/[*_`#✓]/g, '')); u.lang = 'en-US'; window.speechSynthesis.speak(u); } catch (e) {}
}

function speakCurrentSignal() {
  if (!lastScanData) return;
  const p = window.voiceEnabled;
  window.voiceEnabled = true;
  speakText(`${lastScanData.symbol} ${lastScanData.timeframe}. ${lastScanData.signal}. Entry ${lastScanData.entry_price || 'wait'}. ${lastScanData.summary}`);
  window.voiceEnabled = p;
}

function openAiModal() { el('aiModal')?.classList.remove('hidden'); }

function updateSastClock() {
  if (!el('lblSastClock')) return;
  try {
    const p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Johannesburg', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date());
    const g = (t) => p.find((x) => x.type === t)?.value || '';
    const d = g('weekday'), m = parseInt(g('hour')) * 60 + parseInt(g('minute'));
    el('lblSastClock').textContent = `${d} ${g('hour')}:${g('minute')} SAST`;
    if (el('lblSessionAdvice')) {
      el('lblSessionAdvice').textContent = (d === 'Sat' || d === 'Sun') ? '🟢 Weekend — Deriv V75/V100 & BTCUSD Active 24/7' : (m >= 540 && m <= 720) ? '🟢 London Killzone' : (m >= 930 && m <= 1110) ? '🟢 NY Killzone' : '🟡 Off-Killzone';
    }
  } catch (e) {}
}
setInterval(updateSastClock, 15000);

async function loadUpcomingNews() {
  if (!el('upcomingNewsList')) return;
  try {
    const r = await fetch('https://biquote.io/api/calendar/upcoming?importance=high&limit=8');
    if (!r.ok) throw new Error();
    const d = await r.json();
    upcomingNewsCache = (Array.isArray(d) ? d : (d.events || d.items || [])).slice(0, 8);
    el('upcomingNewsList').innerHTML = upcomingNewsCache.map((ev) => `<div class="p-2 rounded-lg bg-[#06070a] flex justify-between"><span><strong class="pv-text">${ev.currency || 'USD'}</strong> ${ev.title || ev.name}</span><span class="mono text-slate-400">${String(ev.time || ev.date || '').slice(0, 16).replace('T', ' ')}</span></div>`).join('');
  } catch (e) { el('upcomingNewsList').textContent = 'Ask Villain anytime for NFP / FOMC / CPI!'; }
}

async function callGemini(primary, key, sys, contents, jsonMode = true) {
  const cands = [...new Set([primary, 'gemini-3.5-flash-lite', 'gemini-3.7-flash', 'gemini-2.5-flash', ...fetchedGeminiModels.filter((m) => m.includes('flash'))].filter(Boolean))];
  let lastErr = null;
  for (const m of cands.slice(0, 6)) {
    const cfg = { temperature: 0.2, maxOutputTokens: 2048 };
    if (jsonMode) cfg.responseMimeType = 'application/json';
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(m)}:generateContent?key=${encodeURIComponent(key)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ systemInstruction: { parts: [{ text: sys }] }, contents, generationConfig: cfg })
    });
    const d = await r.json();
    if (!d.error) return d.candidates?.[0]?.content?.parts?.[0]?.text || '';
    lastErr = d.error.message || 'Error';
    if (!/high demand|overloaded|quota|rate|429|503|not found|not supported/i.test(lastErr)) throw new Error(lastErr);
  }
  throw new Error(lastErr || 'Busy');
}

el('btnTestApi')?.addEventListener('click', async () => {
  const k = el('inpApiKey')?.value.trim(), b = el('lblApiTestStatus');
  if (!k) return alert('Paste Gemini Key.');
  if (b) { b.classList.remove('hidden'); b.textContent = 'Testing...'; }
  try {
    const t = await callGemini(el('inpModel')?.value.trim(), k, 'Reply OK', [{ role: 'user', parts: [{ text: 'OK' }] }], false);
    if (b) { b.className = 'text-[11px] p-2 rounded-lg bg-emerald-950/50 text-emerald-300'; b.textContent = `✅ Connected! (${t.trim().slice(0, 15)})`; }
  } catch (e) {
    if (b) { b.className = 'text-[11px] p-2 rounded-lg bg-rose-950/50 text-rose-300'; b.textContent = `❌ ${e.message}`; }
  }
});

el('btnFetchModels')?.addEventListener('click', async () => {
  const k = el('inpApiKey')?.value.trim();
  if (!k) return alert('Enter API key.');
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(k)}`);
    const d = await r.json();
    fetchedGeminiModels = (d.models || []).filter((m) => (m.supportedGenerationMethods || []).includes('generateContent')).map((m) => m.name.replace('models/', ''));
    localStorage.setItem('bp_gemini_models', JSON.stringify(fetchedGeminiModels));
    if (el('modelSuggestions')) el('modelSuggestions').innerHTML = fetchedGeminiModels.map((m) => `<option value="${m}"></option>`).join('');
    showToast('Loaded', `${fetchedGeminiModels.length} models`);
  } catch (e) { alert(e.message); }
});

el('btnMic')?.addEventListener('click', () => {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return alert('Use Chrome for mic.');
  if (isListening && recognition) { recognition.stop(); return; }
  stopSpeaking();
  recognition = new SR();
  recognition.lang = 'en-US';
  recognition.onstart = () => { isListening = true; el('micStatus')?.classList.remove('hidden'); el('btnMic')?.classList.add('pv-bg', 'text-white'); };
  recognition.onresult = (e) => { const t = e.results?.[0]?.[0]?.transcript; if (t) sendChatMessage(t); };
  recognition.onerror = recognition.onend = () => { isListening = false; el('micStatus')?.classList.add('hidden'); el('btnMic')?.classList.remove('pv-bg', 'text-white'); };
  recognition.start();
});

async function sendChatMessage(q) {
  const text = (q || el('inpChat')?.value || '').trim();
  if (!text) return;
  const key = el('inpApiKey')?.value.trim();
  if (!key) return alert('Add Gemini Key.');
  if (el('inpChat')) el('inpChat').value = '';
  const box = el('chatMessages');
  if (box) { box.innerHTML += `<div class="ml-8 p-3 rounded-2xl pv-bg text-white">${text}</div>`; box.scrollTop = box.scrollHeight; }
  chatHistory.push({ role: 'user', parts: [{ text }] });
  const sys = `Your name is Villain, speaking to ${(el('inpUserName')?.value || 'Eric').trim()}. Expert on NFP, FOMC, CPI, V75, Gold, NAS100 & ICT/SMC/CRT. Keep answers 3-5 sentences.`;
  try {
    const reply = await callGemini(el('inpModel')?.value.trim(), key, sys, chatHistory.slice(-8), false);
    chatHistory.push({ role: 'model', parts: [{ text: reply }] });
    if (box) { box.innerHTML += `<div class="mr-4 p-3 rounded-2xl bg-white/5 border border-white/10 text-slate-200"><strong class="pv-text block">Villain</strong>${reply}</div>`; box.scrollTop = box.scrollHeight; }
    speakText(reply);
  } catch (e) { if (box) box.innerHTML += `<div class="p-2 text-rose-300">${e.message}</div>`; }
}
el('btnSendChat')?.addEventListener('click', () => sendChatMessage());
el('inpChat')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') sendChatMessage(); });

el('inpHeroUpload')?.addEventListener('change', (e) => {
  const f = e.target.files[0]; if (!f) return;
  resizeAndSaveImage(f, 800, 'pv_hero_img', (url) => {
    if (el('heroCustomImg')) el('heroCustomImg').src = url;
    el('heroCustomImg')?.classList.remove('hidden');
    el('heroDefaultSvg')?.classList.add('hidden');
    showToast('Saved', 'Avatar updated');
  });
});

el('inpVillainWallpaper')?.addEventListener('change', (e) => {
  const f = e.target.files[0]; if (!f) return;
  resizeAndSaveImage(f, 1080, 'pv_wallpaper_img', () => { applyWallpapers(); showToast('Saved', 'Villain wallpaper updated'); });
});

function saveAllSettings() {
  if (el('inpBrandName')) {
    localStorage.setItem('pv_brand', el('inpBrandName').value);
    document.querySelectorAll('.brand-name-text').forEach((n) => { n.textContent = el('inpBrandName').value || 'VILLAIN PRO'; });
  }
  ['inpUserName:gv_user', 'selProvider:bp_provider', 'inpModel:bp_model', 'inpApiKey:bp_apikey', 'mt5BrokerPreset:bp_brk_preset', 'mt5Login:bp_mt5_login', 'mt5Server:bp_mt5_server', 'inpMetaAccountId:bp_meta_accid', 'inpMetaToken:bp_meta_token'].forEach((p) => {
    const [id, k] = p.split(':');
    if (el(id)) localStorage.setItem(k, el(id).value);
  });
  if (el('lblGreetingBanner')) el('lblGreetingBanner').textContent = `👋 ${getGreetingText()}`;
  egUpdateGreetingText();
  if (currentBotPage === 'villain' && el('hdrBrandLabel')) el('hdrBrandLabel').textContent = el('inpBrandName')?.value || 'VILLAIN PRO';
}
['inpBrandName', 'inpUserName', 'selProvider', 'inpModel', 'inpApiKey', 'mt5BrokerPreset', 'mt5Login', 'mt5Server', 'inpMetaAccountId', 'inpMetaToken'].forEach((id) => el(id)?.addEventListener('input', saveAllSettings));

(function init() {
  setThemeColor(localStorage.getItem('pv_hex') || '#ef4444');
  setPlatform(mt5Platform);
  if (el('btnToggleVoiceAcc')) el('btnToggleVoiceAcc').textContent = window.voiceEnabled ? '🔊 ON' : '🔇 OFF';
  if (el('inpBrandName')) el('inpBrandName').value = localStorage.getItem('pv_brand') || 'VILLAIN PRO';
  if (el('inpUserName')) el('inpUserName').value = localStorage.getItem('gv_user') || 'Eric';
  if (el('txtBotScript')) el('txtBotScript').value = localStorage.getItem('gv_script2') || DEFAULT_SCRIPT;
  document.querySelectorAll('.brand-name-text').forEach((n) => { n.textContent = el('inpBrandName')?.value || 'VILLAIN PRO'; });
  const h = localStorage.getItem('pv_hero_img');
  if (h && el('heroCustomImg')) { el('heroCustomImg').src = h; el('heroCustomImg').classList.remove('hidden'); el('heroDefaultSvg')?.classList.add('hidden'); }
  if (el('selProvider')) el('selProvider').value = localStorage.getItem('bp_provider') || 'gemini';
  if (el('inpModel')) el('inpModel').value = localStorage.getItem('bp_model') || 'gemini-3.5-flash-lite';
  if (el('inpApiKey')) el('inpApiKey').value = localStorage.getItem('bp_apikey') || '';
  const brk = localStorage.getItem('bp_brk_preset') || 'exness';
  if (el('mt5BrokerPreset')) el('mt5BrokerPreset').value = brk;
  if (el('saServerList')) el('saServerList').innerHTML = (SA_BROKERS[brk]?.servers || []).map((s) => `<option value="${s}"></option>`).join('');
  if (el('mt5Login')) el('mt5Login').value = localStorage.getItem('bp_mt5_login') || '';
  if (el('mt5Server')) el('mt5Server').value = localStorage.getItem('bp_mt5_server') || 'Exness-MT5Trial9';
  if (el('inpMetaAccountId')) el('inpMetaAccountId').value = localStorage.getItem('bp_meta_accid') || '';
  if (el('inpMetaToken')) el('inpMetaToken').value = localStorage.getItem('bp_meta_token') || '';
  syncHomeControls();
  updateSastClock();
  renderHistory();
  loadUpcomingNews();
  if (lastScanData) renderResult(lastScanData, false);
  if (el('lblGreetingBanner')) el('lblGreetingBanner').textContent = `👋 ${getGreetingText()}`;
  egRenderDashboard();
  switchBotPage(currentBotPage);
  document.body.addEventListener('click', () => {
    if (currentBotPage === 'endgame') egSpeakGreeting(false);
    else speakGreeting(false);
  }, { once: true });
  if (el('inpMetaToken')?.value.trim()) connectMt5(true);
})();
