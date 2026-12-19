el('btnInstallApp')?.addEventListener('click', async () => {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  await deferredPrompt.userChoice;
  deferredPrompt = null;
  el('btnInstallApp')?.classList.add('hidden');
});

function downloadAppIcon(size) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const heroData = localStorage.getItem('pv_hero_img');
  const finish = () => {
    const a = document.createElement('a');
    a.download = `icon-${size}.png`;
    a.href = canvas.toDataURL('image/png');
    a.click();
    showToast('Icon Saved', `icon-${size}.png downloaded`);
  };
  if (heroData) {
    const img = new Image();
    img.onload = () => { ctx.drawImage(img, 0, 0, size, size); finish(); };
    img.src = heroData;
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
    finish();
  }
}

const DEFAULT_SCRIPT =
  `I am Villain, Eric's disciplined Trend-Following ICT + SMC + CRT Trading Robot & Chart Scanner:\n\n` +
  `1. TREND & STRUCTURE LOCK:\n- Follow active HTF & LTF EMA 50/200 trend and HH/HL or LH/LL structure.\n\n` +
  `2. FULL ICT + SMC + CRT:\n- Track BSL/SSL, Judas Sweeps, FVGs, Order Blocks, BOS/CHoCH & CRT Range Sweeps.\n` +
  `- Target 50% CRT TP1 and full range TP2 with Auto-Breakeven at +1R.`;

const JSON_SCHEMA =
  `Return ONLY valid JSON:\n` +
  `{"symbol":"string","timeframe":"string","timeframes_analyzed":"string","signal":"BUY"|"SELL"|"WAIT",` +
  `"win_probability":0,"summary":"string","trend_and_structure":["b1"],"key_zones":["b1"],` +
  `"entry_price":null,"stop_loss":null,"take_profit":null}`;

const SA_BROKERS = {
  exness: { servers: ['Exness-MT5Real9', 'Exness-MT5Trial9', 'Exness-MT5Real', 'Exness-MT5Trial'], suffix: 'm' },
  deriv: { servers: ['Deriv-Server', 'Deriv-Demo', 'Deriv-Server-02'], suffix: '' },
  weltrade: { servers: ['Weltrade-Live', 'Weltrade-Demo'], suffix: '' },
  hfm: { servers: ['HFMarketsSA-Live', 'HFMarketsSA-Demo', 'HFMarketsGlobal-Live'], suffix: '' },
  xm: { servers: ['XMGlobal-MT5', 'XMGlobal-MT5 2', 'XMGlobal-MT5 3'], suffix: '' },
  tickmill: { servers: ['Tickmill-Live', 'Tickmill-Demo'], suffix: '' },
  pepperstone: { servers: ['Pepperstone-MT5-Live01', 'Pepperstone-Demo'], suffix: '' },
  vantage: { servers: ['VantageInternational-Live', 'VantageInternational-Demo'], suffix: '' },
  fbs: { servers: ['FBS-Real', 'FBS-Demo'], suffix: '' },
  justmarkets: { servers: ['JustMarkets-Live', 'JustMarkets-Demo'], suffix: '' },
  octa: { servers: ['OctaFX-Real', 'OctaFX-Demo'], suffix: '' },
  custom: { servers: [], suffix: '' }
};

const DERIV_MAP = { V75: 'R_75', 'V75(1S)': '1HZ75V', V100: 'R_100', V50: 'R_50', V25: 'R_25', V10: 'R_10', STEP: 'STPUSD' };
const TF_SECONDS = { '1m': 60, '5m': 300, '15m': 900, '30m': 1800, '1h': 3600, '4h': 14400, '1d': 86400 };
const SYMBOL_ALIASES = {
  NAS100: ['USTECm', 'USTEC', 'NAS100m', 'NAS100', 'US100m', 'US100'],
  USTEC: ['USTECm', 'USTEC', 'NAS100m', 'NAS100', 'US100m', 'US100'],
  US30: ['US30m', 'US30', 'DJ30m', 'US30Cash'],
  DE30: ['DE30m', 'DE30', 'GER40m', 'GER40'],
  XAUUSD: ['XAUUSDm', 'XAUUSDc', 'XAUUSD', 'GOLDm', 'GOLD'],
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
let liveBarsCache = [], priceLines = [];
window.metaRpcConn = null;
let brokerSymbols = [], upcomingNewsCache = [], autoBotTimer = null, wakeLockObj = null;

function getGreetingText() {
  return `${getTimeWord()} ${(el('inpUserName')?.value || 'Eric').trim()}! Villain is online and ready.`;
}

function speakGreeting(force = false) {
  const msg = getGreetingText();
  if (el('lblGreetingBanner')) el('lblGreetingBanner').textContent = `👋 ${msg}`;
  if (force) {
    const p = window.voiceEnabled;
    window.voiceEnabled = true;
    speakText(msg);
    window.voiceEnabled = p;
  } else {
    speakText(msg);
  }
}

function syncHomeControls() {
  const c = activeRobotConfig;
  const activeBtn = 'py-2 rounded-xl pv-bg text-white';
  const idleBtn = 'py-2 rounded-xl bg-white/5 border border-white/10 text-slate-300';
  if (el('btnModeScalp')) el('btnModeScalp').className = c.tradeMode === 'SCALPING' ? activeBtn : idleBtn;
  if (el('btnModeIntraday')) el('btnModeIntraday').className = c.tradeMode === 'INTRADAY' ? activeBtn : idleBtn;
  if (el('btnModeSwing')) el('btnModeSwing').className = (c.tradeMode === 'SWING' || c.tradeMode === 'DAILY') ? activeBtn : idleBtn;
  if (el('btnDirBuy')) el('btnDirBuy').className = c.execType === 'BUY_ONLY' ? activeBtn : idleBtn;
  if (el('btnDirBoth')) el('btnDirBoth').className = c.execType === 'BOTH' ? activeBtn : idleBtn;
  if (el('btnDirSell')) el('btnDirSell').className = c.execType === 'SELL_ONLY' ? activeBtn : idleBtn;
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

function toggleHomeSymbols(which) {
  if (el('btnViewSelected')) {
    el('btnViewSelected').className = which === 'selected'
      ? 'px-3.5 py-1.5 rounded-full pv-bg text-white shadow-lg'
      : 'px-3.5 py-1.5 rounded-full bg-black/60 border border-white/20 text-slate-200';
  }
  if (el('btnViewAllowed')) {
    el('btnViewAllowed').className = which === 'allowed'
      ? 'px-3.5 py-1.5 rounded-full pv-bg text-white shadow-lg'
      : 'px-3.5 py-1.5 rounded-full bg-black/60 border border-white/20 text-slate-200';
  }
  el('selectedSymbolsBar')?.classList.toggle('hidden', which !== 'selected');
  el('allowedSymbolsPanel')?.classList.toggle('hidden', which !== 'allowed');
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
  showToast('Saved', 'Villain script updated');
}
function resetBotScript() { if (el('txtBotScript')) el('txtBotScript').value = DEFAULT_SCRIPT; }

function fetchDerivCandles(derivSym, tf, limit = 160) {
  return new Promise((resolve, reject) => {
    const gran = TF_SECONDS[tf] || 900;
    const ws = new WebSocket('wss://ws.derivws.com/websockets/v3?app_id=1089');
    const timeout = setTimeout(() => { try { ws.close(); } catch (e) {} reject(new Error('Deriv timeout')); }, 7000);
    ws.onopen = () => ws.send(JSON.stringify({
      ticks_history: derivSym, adjust_start_time: 1, count: limit, end: 'latest', granularity: gran, style: 'candles'
    }));
    ws.onmessage = (evt) => {
      clearTimeout(timeout);
      try {
        const d = JSON.parse(evt.data);
        ws.close();
        if (d.error) return reject(new Error(d.error.message));
        const arr = (d.candles || []).map((c) => ({
          time: Number(c.epoch), open: Number(c.open), high: Number(c.high), low: Number(c.low), close: Number(c.close)
        })).sort((a, b) => a.time - b.time);
        resolve(arr);
      } catch (e) { reject(e); }
    };
    ws.onerror = () => { clearTimeout(timeout); reject(new Error('Deriv WS error')); };
  });
}

async function fetchOhlcBars(sym, tf, limit = 180) {
  const clean = sym.trim().toUpperCase();
  if (DERIV_MAP[clean]) return await fetchDerivCandles(DERIV_MAP[clean], tf, limit);
  for (const c of (FEED_ALIASES[clean] || [clean])) {
    try {
      const res = await fetch(`https://biquote.io/api/${encodeURIComponent(c)}/ohlc?interval=${encodeURIComponent(tf)}&limit=${limit}`);
      if (res.ok) {
        const data = await res.json();
        const map = new Map();
        for (const b of (data.bars || [])) {
          const t = Math.floor(Date.parse(b.openTime) / 1000);
          if (!isNaN(t)) map.set(t, { time: t, open: Number(b.open), high: Number(b.high), low: Number(b.low), close: Number(b.close) });
        }
        const arr = Array.from(map.values()).sort((a, b) => a.time - b.time);
        if (arr.length) return arr;
      }
    } catch (e) {}
  }
  if (clean === 'BTCUSD' || clean === 'ETHUSD') {
    const pair = clean === 'BTCUSD' ? 'BTCUSDT' : 'ETHUSDT';
    const r = await fetch(`https://api.binance.com/api/v3/klines?symbol=${pair}&interval=${encodeURIComponent(tf)}&limit=${limit}`);
    if (r.ok) {
      return (await r.json()).map((x) => ({
        time: Math.floor(x[0] / 1000), open: Number(x[1]), high: Number(x[2]), low: Number(x[3]), close: Number(x[4])
      }));
    }
  }
  throw new Error(`Feed unavailable for ${clean}. Use Upload Screenshot.`);
}

function calcEmaVal(closes, period) {
  const k = 2 / (period + 1);
  let e = closes[0];
  for (let i = 1; i < closes.length; i++) e = closes[i] * k + e * (1 - k);
  return e;
}

function addAutoLog(msg) {
  const box = el('autoBotLog');
  if (!box) return;
  const t = new Date().toLocaleTimeString();
  box.innerHTML = `<div><span class="pv-text">[${t}]</span> ${msg}</div>` + box.innerHTML;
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
  if (!window.metaRpcConn) addAutoLog('Note: Broker offline (check MetaTrader tab).');
  runAutoBotCycle();
  autoBotTimer = setInterval(runAutoBotCycle, 60000);
  showToast('Villain Active', `${activeRobotConfig.symbol} ×${activeRobotConfig.maxTrades}`);
}

function stopAutoBot() {
  if (autoBotTimer) { clearInterval(autoBotTimer); autoBotTimer = null; }
  if (wakeLockObj) { try { wakeLockObj.release(); } catch (e) {} wakeLockObj = null; }
  el('heroRing')?.classList.remove('bot-active-ring');
  el('minimizedBotBar')?.classList.add('hidden');
  addAutoLog('Villain stopped.');
  showToast('Villain Stopped', 'Execution paused');
}

async function executeParallelOrders(sym, lot, count, dir, entry, sl, tp) {
  const orders = [];
  const dec = Math.max(2, ((entry || '').toString().split('.')[1] || '').length || 2);
  const tp1Half = entry && tp ? Number((entry + (tp - entry) * 0.55).toFixed(dec)) : tp;
  for (let i = 0; i < count; i++) {
    const thisTp = (count > 1 && i === 0) ? tp1Half : tp;
    orders.push(
      dir === 'BUY'
        ? window.metaRpcConn.createMarketBuyOrder(sym, lot, sl, thisTp, { comment: 'VillainBot' })
        : window.metaRpcConn.createMarketSellOrder(sym, lot, sl, thisTp, { comment: 'VillainBot' })
    );
  }
  return await Promise.all(orders);
}

async function runAutoBotCycle() {
  const key = el('inpApiKey')?.value.trim();
  if (!key) { addAutoLog('Add Gemini Key under Settings first.'); return; }
  const cfg = activeRobotConfig;
  const [entryTf, biasTf, minRR, minProb] =
    cfg.tradeMode === 'SCALPING' ? ['15m', '1h', 1.2, 65] :
    cfg.tradeMode === 'INTRADAY' ? ['30m', '4h', 1.4, 68] :
    cfg.tradeMode === 'DAILY' ? ['4h', '1d', 1.6, 70] : ['1h', '4h', 1.5, 70];

  let sameSymbolPositions = [];
  if (window.metaRpcConn) {
    try {
      const allPos = (await window.metaRpcConn.getPositions()) || [];
      const resolvedSym = resolveBrokerSymbol(cfg.symbol).symbol;
      sameSymbolPositions = allPos.filter((p) => p.symbol.toUpperCase() === resolvedSym.toUpperCase());
      if (cfg.autoBe) {
        for (const p of sameSymbolPositions) {
          if (!p.stopLoss || !p.takeProfit) continue;
          const isBuy = (p.type || '').includes('BUY');
          const risk = Math.abs(p.openPrice - p.stopLoss);
          const slAlreadyBe = isBuy ? (p.stopLoss >= p.openPrice) : (p.stopLoss <= p.openPrice);
          const profitDist = isBuy ? (p.currentPrice - p.openPrice) : (p.openPrice - p.currentPrice);
          if (!slAlreadyBe && risk > 0 && profitDist >= risk) {
            await window.metaRpcConn.modifyPosition(p.id, p.openPrice, p.takeProfit);
            addAutoLog(`🛡️ Auto-Breakeven locked on ${p.symbol}!`);
          }
        }
      }
      if (sameSymbolPositions.length >= cfg.maxTrades) {
        addAutoLog(`Holding ${sameSymbolPositions.length}/${cfg.maxTrades} on ${resolvedSym}.`);
        return;
      }
    } catch (e) {}
  }

  try {
    addAutoLog(`Scanning ${cfg.symbol} (${entryTf}/${biasTf})...`);
    const [entryBars, biasBars] = await Promise.all([
      fetchOhlcBars(cfg.symbol, entryTf, 210),
      fetchOhlcBars(cfg.symbol, biasTf, 210)
    ]);
    const bCloses = biasBars.map((b) => b.close);
    const eCloses = entryBars.map((b) => b.close);
    const bPrice = bCloses[bCloses.length - 1];
    const bEma50 = calcEmaVal(bCloses, 50);
    const bEma200 = calcEmaVal(bCloses, 200);
    const ePrice = eCloses[eCloses.length - 1];
    const eEma50 = calcEmaVal(eCloses, 50);

    let allowedDir = 'NONE';
    if (bPrice > bEma50 && bEma50 > bEma200 && ePrice > eEma50) allowedDir = 'BUY';
    else if (bPrice < bEma50 && bEma50 < bEma200 && ePrice < eEma50) allowedDir = 'SELL';

    if (allowedDir === 'NONE') { addAutoLog(`Skipped ${cfg.symbol}: Waiting for ${biasTf} EMA 50/200 trend.`); return; }
    if (cfg.execType === 'BUY_ONLY' && allowedDir !== 'BUY') { addAutoLog('Trend is SELL (BUY ONLY).'); return; }
    if (cfg.execType === 'SELL_ONLY' && allowedDir !== 'SELL') { addAutoLog('Trend is BUY (SELL ONLY).'); return; }

    const scriptTxt = el('txtBotScript')?.value || DEFAULT_SCRIPT;
    const barsTxt = entryBars.slice(-30).map((b) => `[O:${b.open},H:${b.high},L:${b.low},C:${b.close}]`).join(' ');
    const promptText = `Analyze LIVE ${cfg.symbol} (${entryTf}/${biasTf}). LOCKED TREND=${allowedDir}. Bars: ${barsTxt}`;
    const rawText = await callGemini(el('inpModel')?.value.trim() || 'gemini-3.5-flash-lite', key, `${scriptTxt}\n\n${JSON_SCHEMA}`, [{ role: 'user', parts: [{ text: promptText }] }], true);
    const match = rawText.match(/\{[\s\S]*\}/);
    if (!match) return;
    const parsed = JSON.parse(match[0]);
    const sig = (parsed.signal || 'WAIT').toUpperCase();
    if (sig !== allowedDir || Number(parsed.win_probability || 0) < minProb || !parsed.stop_loss || !parsed.take_profit) {
      addAutoLog(`${cfg.symbol}: WAIT (${parsed.win_probability || 0}%).`);
      return;
    }
    const rr = Math.abs(parsed.take_profit - ePrice) / Math.abs(ePrice - parsed.stop_loss);
    if (rr < minRR) { addAutoLog(`${cfg.symbol}: R:R 1:${rr.toFixed(2)} < 1:${minRR}.`); return; }

    renderResult(parsed, false);
    if (!window.metaRpcConn) { addAutoLog(`A+ ${sig} found (${cfg.symbol}), broker offline.`); return; }
    const resolved = resolveBrokerSymbol(cfg.symbol);
    const needed = Math.max(1, cfg.maxTrades - sameSymbolPositions.length);
    await executeParallelOrders(resolved.symbol, cfg.lot, needed, sig, ePrice, parsed.stop_loss, parsed.take_profit);
    addAutoLog(`🔥 EXECUTED ${needed}× ${sig} ${cfg.lot} ${resolved.symbol}!`);
    speakText(`Eric, ${needed} ${sig} orders executed on ${resolved.symbol}.`);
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
  if (b && b.servers.length) {
    if (el('mt5Server')) el('mt5Server').value = b.servers[0];
    if (el('saServerList')) el('saServerList').innerHTML = b.servers.map((s) => `<option value="${s}"></option>`).join('');
  }
  saveAllSettings();
});

async function waitForMetaApiSdk(maxMs = 12000) {
  const start = Date.now();
  while (typeof MetaApi === 'undefined' && Date.now() - start < maxMs) {
    await new Promise((r) => setTimeout(r, 400));
  }
  return typeof MetaApi !== 'undefined';
}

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
  if (!(await waitForMetaApiSdk(12000))) {
    if (el('hdrConnPill')) el('hdrConnPill').textContent = '● OFFLINE';
    if (!silent) alert('SDK loading. Try again.');
    return;
  }
  try {
    const Sdk = MetaApi.default || MetaApi;
    const api = new Sdk(token);
    let account = accId ? await api.metatraderAccountApi.getAccount(accId) : null;
    if (!account && login) {
      const list = await api.metatraderAccountApi.getAccountsWithInfiniteScrollPagination();
      account = (list || []).find((a) => String(a.login) === String(login));
    }
    if (!account) {
      if (silent) { if (el('hdrConnPill')) el('hdrConnPill').textContent = '● OFFLINE'; return; }
      if (!login || !pass || !server) throw new Error('Enter Login, Password & Server.');
      account = await api.metatraderAccountApi.createAccount({
        login, password: pass, name: `${server}-${login}`, server, platform: mt5Platform, magic: 123456, type: 'cloud-g2'
      });
    }
    if (el('inpMetaAccountId')) el('inpMetaAccountId').value = account.id;
    saveAllSettings();
    if (account.state !== 'DEPLOYED') await account.deploy();
    await account.waitConnected();
    window.metaRpcConn = account.getRPCConnection();
    await window.metaRpcConn.connect();
    await window.metaRpcConn.waitSynchronized();
    try {
      brokerSymbols = (await window.metaRpcConn.getSymbols()) || [];
      if (el('brokerSymbolsList')) el('brokerSymbolsList').innerHTML = brokerSymbols.map((s) => `<option value="${s}"></option>`).join('');
    } catch (e) {}

    if (el('mt5ConnBadge')) {
      el('mt5ConnBadge').textContent = '● CONNECTED';
      el('mt5ConnBadge').className = 'px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30';
    }
    if (el('hdrConnPill')) {
      el('hdrConnPill').textContent = '● CONNECTED';
      el('hdrConnPill').className = 'px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30';
    }
    el('mt5ConnectedBox')?.classList.remove('hidden');
    if (el('mt5LiveNotice')) el('mt5LiveNotice').textContent = `Connected: ${account.server} (${account.login}) • ${brokerSymbols.length} symbols ✓`;
    if (el('lblHomeBrokerSummary')) el('lblHomeBrokerSummary').textContent = `Connected: ${account.server} (${account.login})`;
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
            const isBuy = (p.type || '').includes('BUY');
            const pr = Number(p.profit || 0);
            return `<div class="p-2.5 rounded-xl bg-[#06070a] border border-white/10 flex justify-between items-center">` +
              `<div><div class="mono font-bold text-white">${p.symbol} <span class="${isBuy ? 'text-emerald-400' : 'text-rose-400'}">${isBuy ? 'BUY' : 'SELL'} ${p.volume}</span></div>` +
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
  try {
    await window.metaRpcConn.modifyPosition(id, Number(openP), tp ? Number(tp) : undefined);
    showToast('Breakeven', 'SL moved to entry');
    syncMt5Account();
  } catch (e) { alert(e.message); }
}

async function closePos(id) {
  if (!window.metaRpcConn || !confirm('Close trade?')) return;
  try {
    await window.metaRpcConn.closePosition(id);
    showToast('Closed', 'Trade closed');
    syncMt5Account();
  } catch (e) { alert(e.message); }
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
    width: el('liveChartBox').clientWidth || 340,
    height: 265,
    layout: { background: { color: '#06070a' }, textColor: '#94a3b8' },
    grid: { vertLines: { color: 'rgba(255,255,255,0.04)' }, horzLines: { color: 'rgba(255,255,255,0.04)' } },
    timeScale: { timeVisible: true, secondsVisible: false },
    rightPriceScale: { borderColor: 'rgba(255,255,255,0.1)' }
  });
  candleSeries = lwChart.addCandlestickSeries({
    upColor: '#10b981', downColor: '#f43f5e',
    borderUpColor: '#10b981', borderDownColor: '#f43f5e',
    wickUpColor: '#10b981', wickDownColor: '#f43f5e'
  });
  ema50Series = lwChart.addLineSeries({ color: '#38bdf8', lineWidth: 1.5, priceLineVisible: false });
  ema200Series = lwChart.addLineSeries({ color: '#ef4444', lineWidth: 1.5, priceLineVisible: false });
}

async function loadLiveChart() {
  const sym = el('livePair')?.value || 'XAUUSD';
  const tf = el('liveTf')?.value || '1h';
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
  if (entry) priceLines.push(candleSeries.createPriceLine({ price: Number(entry), color: '#ffffff', lineWidth: 1, lineStyle: 2, title: 'ENTRY' }));
  if (sl) priceLines.push(candleSeries.createPriceLine({ price: Number(sl), color: '#f43f5e', lineWidth: 2, lineStyle: 0, title: 'SL' }));
  if (tp) priceLines.push(candleSeries.createPriceLine({ price: Number(tp), color: '#10b981', lineWidth: 2, lineStyle: 0, title: 'TP' }));
}

el('livePair')?.addEventListener('change', loadLiveChart);
el('liveTf')?.addEventListener('change', loadLiveChart);
el('btnRefreshLive')?.addEventListener('click', loadLiveChart);

function startScanAnim(type) {
  const ov = el(type === 'live' ? 'liveScanOverlay' : 'photoScanOverlay');
  const st = el(type === 'live' ? 'liveScanStep' : 'photoScanStep');
  const bar = el(type === 'live' ? 'liveScanBar' : 'photoScanBar');
  const steps = [
    [25, '1/4 Checking EMA 50/200 Trend Lock...'],
    [52, '2/4 Scanning ICT Liquidity + SMC OB...'],
    [78, '3/4 Checking CRT Candle Range Sweep...'],
    [95, '4/4 Locking Entry, SL & TP...']
  ];
  ov?.classList.remove('hidden');
  let i = 0;
  if (st) st.textContent = steps[0][1];
  if (bar) bar.style.width = steps[0][0] + '%';
  return setInterval(() => {
    i = Math.min(i + 1, steps.length - 1);
    if (st) st.textContent = steps[i][1];
    if (bar) bar.style.width = steps[i][0] + '%';
  }, 1000);
}

el('btnAnalyzeLive')?.addEventListener('click', async () => {
  const key = el('inpApiKey')?.value.trim();
  if (!key) return alert('Add Gemini Key in Settings first.');
  if (!liveBarsCache.length) await loadLiveChart();
  if (!liveBarsCache.length) return;
  el('liveErrBox')?.classList.add('hidden');
  const timer = startScanAnim('live');
  try {
    const sym = el('livePair').value, tf = el('liveTf').value;
    const htf = (tf === '5m' || tf === '15m') ? '1h' : '4h';
    let htfSum = '';
    try {
      const hb = await fetchOhlcBars(sym, htf, 60);
      htfSum = `HTF (${htf}) EMA50=${calcEmaVal(hb.map((b) => b.close), 50).toFixed(4)} Price=${hb[hb.length - 1].close}`;
    } catch (e) {}
    let shot = null;
    try { shot = lwChart.takeScreenshot().toDataURL('image/png').split(',')[1]; } catch (e) {}
    const scriptTxt = el('txtBotScript')?.value || DEFAULT_SCRIPT;
    const barsTxt = liveBarsCache.slice(-30).map((b) => `[O:${b.open},H:${b.high},L:${b.low},C:${b.close}]`).join(' ');
    const parts = [{ text: `Analyze LIVE ${sym} on ${tf}. ${htfSum}. Last 30 bars: ${barsTxt}. Strict JSON.` }];
    if (shot) parts.push({ inline_data: { mime_type: 'image/png', data: shot } });
    const raw = await callGemini(el('inpModel')?.value.trim(), key, `${scriptTxt}\n\n${JSON_SCHEMA}`, [{ role: 'user', parts }], true);
    const m = raw.match(/\{[\s\S]*\}/);
    if (!m) throw new Error('Invalid AI response.');
    const p = JSON.parse(m[0]);
    drawSignalLinesOnChart(p.entry_price, p.stop_loss, p.take_profit);
    renderResult(p, true);
  } catch (e) {
    if (el('liveErrBox')) { el('liveErrBox').textContent = 'Scan failed: ' + e.message; el('liveErrBox').classList.remove('hidden'); }
  } finally {
    clearInterval(timer);
    el('liveScanOverlay')?.classList.add('hidden');
  }
});

function setupSlot(n) {
  const drop = el(`dropZone${n}`), inp = el(`fileInput${n}`), clr = el(`btnClearImg${n}`);
  drop?.addEventListener('click', (e) => { if (e.target.id !== `btnClearImg${n}`) inp?.click(); });
  inp?.addEventListener('change', (e) => {
    const f = e.target.files[0];
    if (!f) return;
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
    e.stopPropagation();
    imgs[n] = null;
    if (inp) inp.value = '';
    el(`dropPlaceholder${n}`)?.classList.remove('hidden');
    el(`previewContainer${n}`)?.classList.add('hidden');
    if (el('btnScan')) el('btnScan').disabled = !imgs[1];
  });
}
setupSlot(1);
setupSlot(2);

el('btnScan')?.addEventListener('click', async () => {
  const key = el('inpApiKey')?.value.trim();
  if (!key) {
    if (el('errorBox')) { el('errorBox').textContent = 'Add Gemini Key in Settings first.'; el('errorBox').classList.remove('hidden'); }
    else alert('Add Gemini Key in Settings first.');
    return;
  }
  el('errorBox')?.classList.add('hidden');
  if (el('btnScan')) el('btnScan').disabled = true;
  const timer = startScanAnim('photo');
  try {
    const scriptTxt = el('txtBotScript')?.value || DEFAULT_SCRIPT;
    const assetH = el('inpAssetHint')?.value || 'Auto';
    const tfH = el('selTfHint')?.value || 'Auto';
    const parts = [
      { text: `Analyze ${imgs[2] ? '2 timeframes' : 'this chart'} using ICT + SMC + CRT. Asset:${assetH}, TF:${tfH}. Strict JSON.` },
      { inline_data: { mime_type: 'image/png', data: imgs[1] } }
    ];
    if (imgs[2]) parts.push({ inline_data: { mime_type: 'image/png', data: imgs[2] } });
    const raw = await callGemini(el('inpModel')?.value.trim(), key, `${scriptTxt}\n\n${JSON_SCHEMA}`, [{ role: 'user', parts }], true);
    const m = raw.match(/\{[\s\S]*\}/);
    if (!m) throw new Error('Invalid AI response.');
    renderResult(JSON.parse(m[0]), true);
  } catch (e) {
    if (el('errorBox')) { el('errorBox').textContent = 'Scan failed: ' + e.message; el('errorBox').classList.remove('hidden'); }
    else alert('Scan failed: ' + e.message);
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
    const btn = el(`nav-${t}`);
    if (!btn) return;
    if (t === name) { btn.classList.add('pv-text', 'bg-white/10'); btn.classList.remove('text-slate-400'); }
    else { btn.classList.remove('pv-text', 'bg-white/10'); btn.classList.add('text-slate-400'); }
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
    const preset = el('mt5BrokerPreset')?.value || 'exness';
    return { symbol: base + (SA_BROKERS[preset]?.suffix || ''), verified: false };
  }
  for (const c of (SYMBOL_ALIASES[clean] || [clean + 'm', clean + 'c', clean])) {
    const ex = brokerSymbols.find((s) => s.toUpperCase() === c.toUpperCase());
    if (ex) return { symbol: ex, verified: true };
  }
  const part = brokerSymbols.find((s) => s.toUpperCase().startsWith(clean));
  return part ? { symbol: part, verified: true } : { symbol: clean, verified: false };
}

function renderResult(raw, shouldSpeak = true) {
  lastScanData = raw;
  localStorage.setItem('pv_ict_scan', JSON.stringify(raw));
  const sig = (raw.signal || 'WAIT').toUpperCase();
  currentSignalDir = sig;
  const res = resolveBrokerSymbol(raw.symbol);
  if (el('inpExecSymbol')) el('inpExecSymbol').value = res.symbol;
  const note = el('lblSymbolMatchNote');
  if (note) {
    note.classList.remove('hidden');
    if (brokerSymbols.length) {
      note.className = res.verified ? 'text-[10px] mono text-emerald-300' : 'text-[10px] mono text-amber-300';
      note.textContent = res.verified ? `✓ Matched broker symbol: ${res.symbol}` : `⚠ "${raw.symbol}" not found on MT5`;
    } else {
      note.classList.add('hidden');
    }
  }
  if (el('badgePairTf')) el('badgePairTf').textContent = `${raw.symbol || 'CHART'} — ${raw.timeframe || 'TF'}`;
  if (el('lblTimeframesUsed')) el('lblTimeframesUsed').textContent = raw.timeframes_analyzed || raw.timeframe || 'ICT + SMC + CRT';
  const b = el('badgeSignal');
  if (b) {
    b.className = 'px-3.5 py-1 rounded-full text-xs font-extrabold tracking-wide border ' + (
      sig === 'BUY' ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50' :
      sig === 'SELL' ? 'bg-rose-500/20 text-rose-300 border-rose-500/50' :
      'bg-amber-500/20 text-amber-300 border-amber-500/50'
    );
    b.textContent = sig;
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
  if (shouldSpeak) {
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
  const dist = Math.abs(e - s), isBuy = currentSignalDir === 'BUY' || (currentSignalDir !== 'SELL' && s < e);
  const dec = Math.max(2, Math.min(4, ((e.toString().split('.')[1] || '').length) || 2));
  const be = (e + (isBuy ? 1 : -1) * dist * 1.5).toFixed(dec);
  el('outRR').textContent = !isNaN(t) ? `1:${(Math.abs(t - e) / dist).toFixed(2)} • BE@${be}` : `BE@${be}`;
}
['outEntry', 'outSL', 'outTP'].forEach((id) => el(id)?.addEventListener('input', recalculateRR));

function renderHistory() {
  if (!el('historyList')) return;
  const h = JSON.parse(localStorage.getItem('pv_ict_history') || '[]');
  el('historyList').innerHTML = h.length
    ? h.map((x) => {
        const sc = x.signal === 'BUY' ? 'text-emerald-400' : x.signal === 'SELL' ? 'text-rose-400' : 'text-amber-300';
        return `<div class="flex justify-between p-2 rounded-xl bg-[#06070a] border border-white/10">` +
          `<div><span class="mono font-bold ${sc}">${x.signal}</span> <span class="text-white ml-1">${x.symbol} (${x.tf})</span></div>` +
          `<div class="mono text-slate-400">${x.prob}% • ${x.entry || 'Wait'}</div></div>`;
      }).join('')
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
  if (!confirm(`Execute ${count}× ${currentSignalDir} ${vol} ${sym} simultaneously?`)) return;
  try {
    el('btnExecMt5').textContent = `Sending ${count} orders...`;
    await executeParallelOrders(sym, vol, count, currentSignalDir, isNaN(e) ? null : e, sl, isNaN(tp) ? undefined : tp);
    showToast('Executed', `${count}× ${currentSignalDir} ${sym}`);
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
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(String(t).replace(/[*_`#✓]/g, ''));
    u.lang = 'en-US';
    window.speechSynthesis.speak(u);
  } catch (e) {}
}

function speakCurrentSignal() {
  if (!lastScanData) return;
  const p = window.voiceEnabled;
  window.voiceEnabled = true;
  speakText(`${lastScanData.symbol} ${lastScanData.timeframe}. ${lastScanData.signal}. Entry ${lastScanData.entry_price || 'wait'}. SL ${lastScanData.stop_loss || 'none'}. TP ${lastScanData.take_profit || 'none'}. ${lastScanData.summary}`);
  window.voiceEnabled = p;
}

function openAiModal() { el('aiModal')?.classList.remove('hidden'); }

function updateSastClock() {
  if (!el('lblSastClock')) return;
  try {
    const p = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Africa/Johannesburg', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false
    }).formatToParts(new Date());
    const g = (t) => p.find((x) => x.type === t)?.value || '';
    const d = g('weekday'), m = parseInt(g('hour')) * 60 + parseInt(g('minute'));
    el('lblSastClock').textContent = `${d} ${g('hour')}:${g('minute')} SAST`;
    if (el('lblSessionAdvice')) {
      el('lblSessionAdvice').textContent =
        (d === 'Sat' || d === 'Sun') ? '🟢 Weekend — Deriv V75/V100 & BTCUSD Active 24/7' :
        (m >= 540 && m <= 720) ? '🟢 London Killzone (09:00–12:00)' :
        (m >= 930 && m <= 1110) ? '🟢 NY Killzone (15:30–18:30)' : '🟡 Off-Killzone — Synthetics 24/7';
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
    el('upcomingNewsList').innerHTML = upcomingNewsCache.map((ev) =>
      `<div class="p-2 rounded-lg bg-[#06070a] flex justify-between">` +
      `<span><strong class="pv-text">${ev.currency || 'USD'}</strong> ${ev.title || ev.name}</span>` +
      `<span class="mono text-slate-400">${String(ev.time || ev.date || '').slice(0, 16).replace('T', ' ')}</span></div>`
    ).join('');
  } catch (e) {
    el('upcomingNewsList').textContent = 'Ask Villain anytime for NFP / FOMC / CPI!';
  }
}

async function callGemini(primary, key, sys, contents, jsonMode = true) {
  const cands = [...new Set([
    primary, 'gemini-3.5-flash-lite', 'gemini-3.7-flash', 'gemini-3.8-flash', 'gemini-2.5-flash',
    ...fetchedGeminiModels.filter((m) => m.includes('flash'))
  ].filter(Boolean))];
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

function setupMic() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  el('btnMic')?.addEventListener('click', () => {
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
}
setupMic();

function appendChat(role, text) {
  const box = el('chatMessages');
  if (!box) return;
  const div = document.createElement('div');
  div.className = role === 'user'
    ? 'ml-8 p-3 rounded-2xl pv-bg text-white'
    : 'mr-4 p-3 rounded-2xl bg-white/5 border border-white/10 text-slate-200 whitespace-pre-line';
  div.innerHTML = role === 'user' ? text : `<strong class="pv-text block mb-1">Villain</strong>${text}`;
  box.appendChild(div);
  box.scrollTop = box.scrollHeight;
}

async function sendChatMessage(q) {
  const text = (q || el('inpChat')?.value || '').trim();
  if (!text) return;
  const key = el('inpApiKey')?.value.trim();
  if (!key) return alert('Add Gemini Key in Settings.');
  if (el('inpChat')) el('inpChat').value = '';
  appendChat('user', text);
  chatHistory.push({ role: 'user', parts: [{ text }] });
  const user = (el('inpUserName')?.value || 'Eric').trim();
  const sys = `Your name is Villain, speaking directly to ${user}. Expert on NFP, FOMC, CPI, Deriv Synthetics (V75), Gold, NAS100 & ICT/SMC/CRT. Keep answers 3-5 sentences. Time: ${el('lblSastClock')?.textContent || ''}. Last scan: ${JSON.stringify(lastScanData)}.`;
  try {
    const reply = await callGemini(el('inpModel')?.value.trim(), key, sys, chatHistory.slice(-8), false);
    chatHistory.push({ role: 'model', parts: [{ text: reply }] });
    appendChat('model', reply);
    speakText(reply);
  } catch (e) { appendChat('model', 'Error: ' + e.message); }
}
el('btnSendChat')?.addEventListener('click', () => sendChatMessage());
el('inpChat')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') sendChatMessage(); });

el('inpHeroUpload')?.addEventListener('change', (e) => {
  const f = e.target.files[0]; if (!f) return;
  resizeAndSaveImage(f, 800, 'pv_hero_img', (url) => {
    if (el('heroCustomImg')) el('heroCustomImg').src = url;
    el('heroCustomImg')?.classList.remove('hidden');
    el('heroDefaultSvg')?.classList.add('hidden');
    showToast('Saved', 'Villain Avatar updated');
  });
});

el('inpVillainWallpaper')?.addEventListener('change', (e) => {
  const f = e.target.files[0]; if (!f) return;
  resizeAndSaveImage(f, 1080, 'pv_wallpaper_img', () => {
    applyWallpapers();
    showToast('Saved', 'Villain wallpaper updated');
  });
});

function saveAllSettings() {
  if (el('inpBrandName')) {
    localStorage.setItem('pv_brand', el('inpBrandName').value);
    document.querySelectorAll('.brand-name-text').forEach((n) => { n.textContent = el('inpBrandName').value || 'VILLAIN PRO'; });
  }
  if (el('inpUserName')) localStorage.setItem('gv_user', el('inpUserName').value);
  if (el('selProvider')) localStorage.setItem('bp_provider', el('selProvider').value);
  if (el('inpModel')) localStorage.setItem('bp_model', el('inpModel').value);
  if (el('inpApiKey')) localStorage.setItem('bp_apikey', el('inpApiKey').value);
  if (el('mt5BrokerPreset')) localStorage.setItem('bp_brk_preset', el('mt5BrokerPreset').value);
  if (el('mt5Login')) localStorage.setItem('bp_mt5_login', el('mt5Login').value);
  if (el('mt5Server')) localStorage.setItem('bp_mt5_server', el('mt5Server').value);
  if (el('inpMetaAccountId')) localStorage.setItem('bp_meta_accid', el('inpMetaAccountId').value);
  if (el('inpMetaToken')) localStorage.setItem('bp_meta_token', el('inpMetaToken').value);
  if (el('lblGreetingBanner')) el('lblGreetingBanner').textContent = `👋 ${getGreetingText()}`;
  egUpdateGreetingText();
  if (currentBotPage === 'villain' && el('hdrBrandLabel')) {
    el('hdrBrandLabel').textContent = el('inpBrandName')?.value || 'VILLAIN PRO';
  }
}

['inpBrandName', 'inpUserName', 'selProvider', 'inpModel', 'inpApiKey', 'mt5BrokerPreset', 'mt5Login', 'mt5Server', 'inpMetaAccountId', 'inpMetaToken']
  .forEach((id) => el(id)?.addEventListener('input', saveAllSettings));

(function init() {
  setThemeColor(localStorage.getItem('pv_hex') || '#ef4444');
  setPlatform(mt5Platform);
  if (el('btnToggleVoiceAcc')) el('btnToggleVoiceAcc').textContent = window.voiceEnabled ? '🔊 ON' : '🔇 OFF';
  if (el('inpBrandName')) el('inpBrandName').value = localStorage.getItem('pv_brand') || 'VILLAIN PRO';
  if (el('inpUserName')) el('inpUserName').value = localStorage.getItem('gv_user') || 'Eric';
  if (el('txtBotScript')) el('txtBotScript').value = localStorage.getItem('gv_script2') || DEFAULT_SCRIPT;
  document.querySelectorAll('.brand-name-text').forEach((n) => { n.textContent = el('inpBrandName')?.value || 'VILLAIN PRO'; });
  const h = localStorage.getItem('pv_hero_img');
  if (h && el('heroCustomImg')) {
    el('heroCustomImg').src = h;
    el('heroCustomImg').classList.remove('hidden');
    el('heroDefaultSvg')?.classList.add('hidden');
  }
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
