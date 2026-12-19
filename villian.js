el('btnInstallApp')?.addEventListener('click', async () => {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  await deferredPrompt.userChoice;
  deferredPrompt = null;
  el('btnInstallApp')?.classList.add('hidden');
});

function downloadAppIcon(size) {
  const c = document.createElement('canvas'); c.width = size; c.height = size;
  const ctx = c.getContext('2d'), h = localStorage.getItem('pv_hero_img');
  const go = () => { const a = document.createElement('a'); a.download = `icon-${size}.png`; a.href = c.toDataURL('image/png'); a.click(); };
  if (h) { const i = new Image(); i.onload = () => { ctx.drawImage(i, 0, 0, size, size); go(); }; i.src = h; }
  else { ctx.fillStyle = '#050507'; ctx.fillRect(0, 0, size, size); ctx.fillStyle = '#ef4444'; ctx.font = `bold ${size * 0.4}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('V', size / 2, size / 2); go(); }
}

const DEFAULT_SCRIPT = `ICT + SMC + CRT Rules:\n1. Follow HTF EMA 50/200 trend.\n2. Track Liquidity Sweeps, FVG, OB, BOS/CHoCH & CRT.\n3. Target 50% CRT TP1 & full TP2 with Auto-BE at +1R.`;
const JSON_SCHEMA = `Return ONLY JSON: {"symbol":"","timeframe":"","timeframes_analyzed":"","signal":"BUY"|"SELL"|"WAIT","win_probability":0,"summary":"","trend_and_structure":[""],"key_zones":[""],"entry_price":null,"stop_loss":null,"take_profit":null}`;
const SA_BROKERS = {
  exness: { servers: ['Exness-MT5Real9', 'Exness-MT5Trial9', 'Exness-MT5Real'], suffix: 'm' },
  deriv: { servers: ['Deriv-Server', 'Deriv-Demo'], suffix: '' },
  weltrade: { servers: ['Weltrade-Live', 'Weltrade-Demo'], suffix: '' },
  hfm: { servers: ['HFMarketsSA-Live', 'HFMarketsSA-Demo'], suffix: '' },
  xm: { servers: ['XMGlobal-MT5'], suffix: '' }, tickmill: { servers: ['Tickmill-Live'], suffix: '' },
  pepperstone: { servers: ['Pepperstone-MT5-Live01'], suffix: '' }, vantage: { servers: ['VantageInternational-Live'], suffix: '' },
  fbs: { servers: ['FBS-Real'], suffix: '' }, justmarkets: { servers: ['JustMarkets-Live'], suffix: '' },
  octa: { servers: ['OctaFX-Real'], suffix: '' }, custom: { servers: [], suffix: '' }
};
const DERIV_MAP = { V75: 'R_75', 'V75(1S)': '1HZ75V', V100: 'R_100', STEP: 'STPUSD' };
const TF_SECONDS = { '5m': 300, '15m': 900, '30m': 1800, '1h': 3600, '4h': 14400, '1d': 86400 };
const SYMBOL_ALIASES = { USTEC: ['USTECm', 'USTEC', 'NAS100m', 'NAS100'], US30: ['US30m', 'US30'], DE30: ['DE30m', 'DE30', 'GER40m'], XAUUSD: ['XAUUSDm', 'XAUUSD'], BTCUSD: ['BTCUSDm', 'BTCUSD'], V75: ['Volatility 75 Index', 'R_75'] };
const FEED_ALIASES = { USTEC: ['USTEC', 'US100', 'NAS100'], DE30: ['DE30', 'GER40'], US30: ['US30', 'DJ30'] };

let imgs = { 1: null, 2: null };
let activeRobotConfig = JSON.parse(localStorage.getItem('gv_cfg2') || 'null') || { symbol: 'XAUUSD', lot: 0.01, maxTrades: 2, execType: 'BOTH', tradeMode: 'SWING', autoBe: true };
let mt5Platform = localStorage.getItem('gv_plat') || 'mt5', currentSignalDir = 'WAIT';
window.voiceEnabled = localStorage.getItem('pv_voice') !== '0';
let lastScanData = JSON.parse(localStorage.getItem('pv_ict_scan') || 'null'), chatHistory = [];
let fetchedGeminiModels = JSON.parse(localStorage.getItem('bp_gemini_models') || '[]');
let lwChart = null, candleSeries = null, ema50Series = null, ema200Series = null, liveBarsCache = [], priceLines = [], brokerSymbols = [], autoBotTimer = null;
window.metaRpcConn = null;

function getGreetingText() { return `${getTimeWord()} ${(el('inpUserName')?.value || 'Eric').trim()}! Villain is online.`; }
function speakGreeting(force = false) {
  const m = getGreetingText(); if (el('lblGreetingBanner')) el('lblGreetingBanner').textContent = `👋 ${m}`;
  if (force) { const p = window.voiceEnabled; window.voiceEnabled = true; speakText(m); window.voiceEnabled = p; } else speakText(m);
}

function syncHomeControls() {
  const c = activeRobotConfig, on = 'py-2 rounded-xl pv-bg text-white', off = 'py-2 rounded-xl bg-white/5 border border-white/10 text-slate-300';
  if (el('btnModeScalp')) el('btnModeScalp').className = c.tradeMode === 'SCALPING' ? on : off;
  if (el('btnModeIntraday')) el('btnModeIntraday').className = c.tradeMode === 'INTRADAY' ? on : off;
  if (el('btnModeSwing')) el('btnModeSwing').className = (c.tradeMode === 'SWING' || c.tradeMode === 'DAILY') ? on : off;
  if (el('btnDirBuy')) el('btnDirBuy').className = c.execType === 'BUY_ONLY' ? on : off;
  if (el('btnDirBoth')) el('btnDirBoth').className = c.execType === 'BOTH' ? on : off;
  if (el('btnDirSell')) el('btnDirSell').className = c.execType === 'SELL_ONLY' ? on : off;
  if (el('inpHomeLot')) el('inpHomeLot').value = c.lot;
  if (el('inpHomeTrades')) el('inpHomeTrades').value = c.maxTrades;
  if (el('inpExecCount')) el('inpExecCount').value = c.maxTrades;
  if (el('lblMiniBotPair')) el('lblMiniBotPair').textContent = `${c.symbol} ×${c.maxTrades}`;
  if (el('selectedSymbolsBar')) el('selectedSymbolsBar').innerHTML = `<button type="button" onclick="openConfigModal('${c.symbol}')" class="px-3.5 py-1.5 rounded-full bg-black/70 border pv-border text-[11px] mono text-white font-bold">${c.symbol} • ${c.tradeMode} • ×${c.maxTrades}</button>`;
}
function quickSetMode(m) { activeRobotConfig.tradeMode = m; localStorage.setItem('gv_cfg2', JSON.stringify(activeRobotConfig)); syncHomeControls(); }
function quickSetDir(d) { activeRobotConfig.execType = d; localStorage.setItem('gv_cfg2', JSON.stringify(activeRobotConfig)); syncHomeControls(); }
el('inpHomeLot')?.addEventListener('input', () => { activeRobotConfig.lot = parseFloat(el('inpHomeLot').value) || 0.01; localStorage.setItem('gv_cfg2', JSON.stringify(activeRobotConfig)); syncHomeControls(); });
el('inpHomeTrades')?.addEventListener('input', () => { activeRobotConfig.maxTrades = Math.max(1, parseInt(el('inpHomeTrades').value || '1', 10)); localStorage.setItem('gv_cfg2', JSON.stringify(activeRobotConfig)); syncHomeControls(); });
function toggleHomeSymbols(w) { el('selectedSymbolsBar')?.classList.toggle('hidden', w !== 'selected'); el('allowedSymbolsPanel')?.classList.toggle('hidden', w !== 'allowed'); }
function openConfigModal(sym) { if (el('cfgSymbol')) el('cfgSymbol').value = sym || activeRobotConfig.symbol; if (el('cfgModalTitle')) el('cfgModalTitle').textContent = el('cfgSymbol')?.value || 'XAUUSD'; if (el('cfgLot')) el('cfgLot').value = activeRobotConfig.lot; if (el('cfgMaxTrades')) el('cfgMaxTrades').value = activeRobotConfig.maxTrades; el('configModal')?.classList.remove('hidden'); }
function saveSymbolConfig() { activeRobotConfig = { symbol: el('cfgSymbol')?.value || 'XAUUSD', lot: parseFloat(el('cfgLot')?.value || '0.01') || 0.01, maxTrades: Math.max(1, parseInt(el('cfgMaxTrades')?.value || '1', 10)), execType: el('cfgExecType')?.value || 'BOTH', tradeMode: el('cfgTradeMode')?.value || 'SWING', autoBe: el('cfgAutoBe') ? el('cfgAutoBe').checked : true }; localStorage.setItem('gv_cfg2', JSON.stringify(activeRobotConfig)); el('configModal')?.classList.add('hidden'); syncHomeControls(); }
function openStrategyModal() { el('strategyModal')?.classList.remove('hidden'); }
function saveBotScript() { if (el('txtBotScript')) localStorage.setItem('gv_script2', el('txtBotScript').value); el('strategyModal')?.classList.add('hidden'); }
function resetBotScript() { if (el('txtBotScript')) el('txtBotScript').value = DEFAULT_SCRIPT; }

async function fetchOhlcBars(sym, tf, lim = 180) {
  const cl = sym.trim().toUpperCase();
  if (DERIV_MAP[cl]) return new Promise((res, rej) => {
    const ws = new WebSocket('wss://ws.derivws.com/websockets/v3?app_id=1089');
    const t = setTimeout(() => { ws.close(); rej(new Error('Deriv timeout')); }, 7000);
    ws.onopen = () => ws.send(JSON.stringify({ ticks_history: DERIV_MAP[cl], adjust_start_time: 1, count: lim, end: 'latest', granularity: TF_SECONDS[tf] || 900, style: 'candles' }));
    ws.onmessage = (e) => { clearTimeout(t); const d = JSON.parse(e.data); ws.close(); if (d.error) return rej(new Error(d.error.message)); res((d.candles || []).map((c) => ({ time: Number(c.epoch), open: Number(c.open), high: Number(c.high), low: Number(c.low), close: Number(c.close) }))); };
  });
  for (const c of (FEED_ALIASES[cl] || [cl])) {
    try {
      const r = await fetch(`https://biquote.io/api/${encodeURIComponent(c)}/ohlc?interval=${tf}&limit=${lim}`);
      if (r.ok) { const d = await r.json(), arr = (d.bars || []).map((b) => ({ time: Math.floor(Date.parse(b.openTime) / 1000), open: Number(b.open), high: Number(b.high), low: Number(b.low), close: Number(b.close) })).filter((x) => !isNaN(x.time)).sort((a, b) => a.time - b.time); if (arr.length) return arr; }
    } catch (e) {}
  }
  if (cl === 'BTCUSD') { const r = await fetch(`https://api.binance.com/api/v3/klines?symbol=BTCUSDT&interval=${tf}&limit=${lim}`); if (r.ok) return (await r.json()).map((x) => ({ time: Math.floor(x[0] / 1000), open: Number(x[1]), high: Number(x[2]), low: Number(x[3]), close: Number(x[4]) })); }
  throw new Error(`Feed unavailable for ${cl}`);
}
function calcEmaVal(c, p) { const k = 2 / (p + 1); let e = c[0]; for (let i = 1; i < c.length; i++) e = c[i] * k + e * (1 - k); return e; }
function addAutoLog(m) { if (el('autoBotLog')) el('autoBotLog').innerHTML = `<div><span class="pv-text">[${new Date().toLocaleTimeString()}]</span> ${m}</div>` + el('autoBotLog').innerHTML; }
function minimizeConsole() { el('botConsoleCard')?.classList.add('hidden'); if (autoBotTimer) el('minimizedBotBar')?.classList.remove('hidden'); }
function startAutoBot() { el('botConsoleCard')?.classList.remove('hidden'); el('minimizedBotBar')?.classList.add('hidden'); el('heroRing')?.classList.add('bot-active-ring'); if (autoBotTimer) return; runAutoBotCycle(); autoBotTimer = setInterval(runAutoBotCycle, 60000); }
function stopAutoBot() { clearInterval(autoBotTimer); autoBotTimer = null; el('heroRing')?.classList.remove('bot-active-ring'); el('minimizedBotBar')?.classList.add('hidden'); addAutoLog('Villain stopped.'); }

async function executeParallelOrders(sym, lot, cnt, dir, entry, sl, tp) {
  const tp1 = entry && tp ? Number((entry + (tp - entry) * 0.55).toFixed(4)) : tp;
  return Promise.all(Array.from({ length: cnt }, (_, i) => dir === 'BUY' ? window.metaRpcConn.createMarketBuyOrder(sym, lot, sl, (cnt > 1 && i === 0) ? tp1 : tp) : window.metaRpcConn.createMarketSellOrder(sym, lot, sl, (cnt > 1 && i === 0) ? tp1 : tp)));
}
async function runAutoBotCycle() {
  const key = el('inpApiKey')?.value.trim(); if (!key) return addAutoLog('Add Gemini Key under Settings.');
  const cfg = activeRobotConfig, [etf, btf] = cfg.tradeMode === 'SCALPING' ? ['15m', '1h'] : ['1h', '4h'];
  try {
    addAutoLog(`Scanning ${cfg.symbol}...`);
    const [eb, bb] = await Promise.all([fetchOhlcBars(cfg.symbol, etf, 210), fetchOhlcBars(cfg.symbol, btf, 210)]);
    const bc = bb.map((x) => x.close), ec = eb.map((x) => x.close), e50 = calcEmaVal(bc, 50), e200 = calcEmaVal(bc, 200);
    const dir = (bc[bc.length - 1] > e50 && e50 > e200 && ec[ec.length - 1] > calcEmaVal(ec, 50)) ? 'BUY' : (bc[bc.length - 1] < e50 && e50 < e200 && ec[ec.length - 1] < calcEmaVal(ec, 50)) ? 'SELL' : 'NONE';
    if (dir === 'NONE') return addAutoLog(`Waiting for ${btf} EMA 50/200 trend.`);
    const raw = await callGemini(el('inpModel')?.value.trim(), key, `${el('txtBotScript')?.value || DEFAULT_SCRIPT}\n${JSON_SCHEMA}`, [{ role: 'user', parts: [{ text: `Analyze ${cfg.symbol} ${etf}. Trend=${dir}. Bars:${eb.slice(-25).map((b) => `[${b.open},${b.high},${b.low},${b.close}]`).join(' ')}` }] }], true);
    const p = JSON.parse(raw.match(/\{[\s\S]*\}/)[0]);
    if ((p.signal || '').toUpperCase() !== dir || !p.stop_loss || !p.take_profit) return addAutoLog(`WAIT (${p.win_probability || 0}%)`);
    renderResult(p, false);
    if (!window.metaRpcConn) return addAutoLog(`A+ ${dir} found (broker offline).`);
    const rs = resolveBrokerSymbol(cfg.symbol).symbol;
    await executeParallelOrders(rs, cfg.lot, cfg.maxTrades, dir, ec[ec.length - 1], p.stop_loss, p.take_profit);
    addAutoLog(`🔥 Executed ${cfg.maxTrades}× ${dir} ${rs}`); syncMt5Account();
  } catch (e) { addAutoLog(e.message); }
}

function setPlatform(p) { mt5Platform = p; localStorage.setItem('gv_plat', p); if (el('btnPlatMt4')) el('btnPlatMt4').className = p === 'mt4' ? 'py-1.5 rounded-lg font-bold pv-bg text-white' : 'py-1.5 rounded-lg font-bold text-slate-400'; if (el('btnPlatMt5')) el('btnPlatMt5').className = p === 'mt5' ? 'py-1.5 rounded-lg font-bold pv-bg text-white' : 'py-1.5 rounded-lg font-bold text-slate-400'; }
el('mt5BrokerPreset')?.addEventListener('change', () => { const b = SA_BROKERS[el('mt5BrokerPreset').value]; if (b?.servers.length) { if (el('mt5Server')) el('mt5Server').value = b.servers[0]; if (el('saServerList')) el('saServerList').innerHTML = b.servers.map((s) => `<option value="${s}"></option>`).join(''); } saveAllSettings(); });

async function connectMt5(silent = false) {
  const login = el('mt5Login')?.value.trim() || '', pass = el('mt5Password')?.value || '', server = el('mt5Server')?.value.trim() || '';
  const accId = (el('inpMetaAccountId')?.value || '').trim(), token = (el('inpMetaToken')?.value || '').trim();
  if (!token) { if (el('hdrConnPill')) el('hdrConnPill').textContent = '● OFFLINE'; if (!silent) alert('Paste MetaApi Token first.'); return; }
  if (el('hdrConnPill')) el('hdrConnPill').textContent = '● CONNECTING';
  const start = Date.now(); while (typeof MetaApi === 'undefined' && Date.now() - start < 12000) await new Promise((r) => setTimeout(r, 400));
  try {
    const api = new (MetaApi.default || MetaApi)(token);
    let acc = accId ? await api.metatraderAccountApi.getAccount(accId) : null;
    if (!acc && login) acc = ((await api.metatraderAccountApi.getAccountsWithInfiniteScrollPagination()) || []).find((a) => String(a.login) === login);
    if (!acc && !silent) acc = await api.metatraderAccountApi.createAccount({ login, password: pass, name: `${server}-${login}`, server, platform: mt5Platform, magic: 123456, type: 'cloud-g2' });
    if (!acc) return;
    if (el('inpMetaAccountId')) el('inpMetaAccountId').value = acc.id; saveAllSettings();
    if (acc.state !== 'DEPLOYED') await acc.deploy(); await acc.waitConnected();
    window.metaRpcConn = acc.getRPCConnection(); await window.metaRpcConn.connect(); await window.metaRpcConn.waitSynchronized();
    try { brokerSymbols = (await window.metaRpcConn.getSymbols()) || []; if (el('brokerSymbolsList')) el('brokerSymbolsList').innerHTML = brokerSymbols.map((s) => `<option value="${s}"></option>`).join(''); } catch (e) {}
    ['mt5ConnBadge', 'hdrConnPill'].forEach((id) => { if (el(id)) { el(id).textContent = '● CONNECTED'; el(id).className = 'px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300'; } });
    el('mt5ConnectedBox')?.classList.remove('hidden'); if (el('mt5LiveNotice')) el('mt5LiveNotice').textContent = `Connected: ${acc.server} (${acc.login})`; syncMt5Account();
  } catch (e) { if (el('hdrConnPill')) el('hdrConnPill').textContent = '● OFFLINE'; if (!silent) alert(e.message); }
}
el('btnConnectMt5')?.addEventListener('click', () => connectMt5(false));

async function syncMt5Account() {
  if (!window.metaRpcConn) return;
  try {
    const [a, pos] = await Promise.all([window.metaRpcConn.getAccountInformation(), window.metaRpcConn.getPositions()]);
    el('mt5MetricsGrid')?.classList.remove('hidden');
    if (el('mt5Bal')) el('mt5Bal').textContent = `$${Number(a.balance).toFixed(2)}`; if (el('mt5Eq')) el('mt5Eq').textContent = `$${Number(a.equity).toFixed(2)}`; if (el('mt5Free')) el('mt5Free').textContent = `$${Number(a.freeMargin).toFixed(2)}`;
    if (el('mt5PositionsList')) el('mt5PositionsList').innerHTML = (pos || []).length ? pos.map((p) => `<div class="p-2 rounded-xl bg-[#06070a] flex justify-between"><div><b class="text-white">${p.symbol}</b> ${p.volume}</div><div>$${Number(p.profit || 0).toFixed(2)} <button type="button" onclick="closePos('${p.id}')" class="text-rose-400 ml-2">Close</button></div></div>`).join('') : 'No open positions.';
  } catch (e) {}
}
async function movePosBE(id, o, tp) { if (window.metaRpcConn) { await window.metaRpcConn.modifyPosition(id, Number(o), tp ? Number(tp) : undefined); syncMt5Account(); } }
async function closePos(id) { if (window.metaRpcConn && confirm('Close?')) { await window.metaRpcConn.closePosition(id); syncMt5Account(); } }
el('btnViewAccInfo')?.addEventListener('click', syncMt5Account);
el('btnMt5Logout')?.addEventListener('click', () => { window.metaRpcConn = null; brokerSymbols = []; if (el('hdrConnPill')) el('hdrConnPill').textContent = '● OFFLINE'; el('mt5ConnectedBox')?.classList.add('hidden'); });

function initLiveChart() { if (lwChart || typeof LightweightCharts === 'undefined' || !el('liveChartBox')) return; lwChart = LightweightCharts.createChart(el('liveChartBox'), { width: el('liveChartBox').clientWidth || 330, height: 250, layout: { background: { color: '#06070a' }, textColor: '#94a3b8' } }); candleSeries = lwChart.addCandlestickSeries(); ema50Series = lwChart.addLineSeries({ color: '#38bdf8', lineWidth: 1.5 }); ema200Series = lwChart.addLineSeries({ color: '#ef4444', lineWidth: 1.5 }); }
async function loadLiveChart() { const s = el('livePair')?.value || 'XAUUSD', tf = el('liveTf')?.value || '1h'; el('liveErrBox')?.classList.add('hidden'); if (el('liveChartHeader')) el('liveChartHeader').textContent = `${s} • ${tf.toUpperCase()}`; try { liveBarsCache = await fetchOhlcBars(s, tf, 180); if (!lwChart) initLiveChart(); candleSeries?.setData(liveBarsCache); const c = liveBarsCache.map((b) => b.close); let e50 = c[0], e200 = c[0]; ema50Series?.setData(liveBarsCache.map((b, i) => { e50 = i ? b.close * (2 / 51) + e50 * (49 / 51) : b.close; return { time: b.time, value: e50 }; })); ema200Series?.setData(liveBarsCache.map((b, i) => { e200 = i ? b.close * (2 / 201) + e200 * (199 / 201) : b.close; return { time: b.time, value: e200 }; })); lwChart?.timeScale().fitContent(); if (el('livePriceBadge')) el('livePriceBadge').textContent = c[c.length - 1]; } catch (e) { if (el('liveErrBox')) { el('liveErrBox').textContent = e.message; el('liveErrBox').classList.remove('hidden'); } } }
el('livePair')?.addEventListener('change', loadLiveChart); el('liveTf')?.addEventListener('change', loadLiveChart); el('btnRefreshLive')?.addEventListener('click', loadLiveChart);
el('btnAnalyzeLive')?.addEventListener('click', async () => { const k = el('inpApiKey')?.value.trim(); if (!k) return alert('Add Gemini Key in Settings.'); if (!liveBarsCache.length) await loadLiveChart(); el('liveScanOverlay')?.classList.remove('hidden'); try { const raw = await callGemini(el('inpModel')?.value.trim(), k, `${el('txtBotScript')?.value || DEFAULT_SCRIPT}\n${JSON_SCHEMA}`, [{ role: 'user', parts: [{ text: `Analyze ${el('livePair').value} ${el('liveTf').value}: ${liveBarsCache.slice(-30).map((b) => `[${b.open},${b.high},${b.low},${b.close}]`).join(' ')}` }] }], true); renderResult(JSON.parse(raw.match(/\{[\s\S]*\}/)[0]), true); } catch (e) { alert(e.message); } finally { el('liveScanOverlay')?.classList.add('hidden'); } });

[1, 2].forEach((n) => {
  el(`dropZone${n}`)?.addEventListener('click', () => el(`fileInput${n}`)?.click());
  el(`fileInput${n}`)?.addEventListener('change', (e) => { const f = e.target.files[0]; if (!f) return; const r = new FileReader(); r.onload = (ev) => { imgs[n] = ev.target.result.split(',')[1]; if (el(`previewFull${n}`)) el(`previewFull${n}`).src = ev.target.result; el(`dropPlaceholder${n}`)?.classList.add('hidden'); el(`previewContainer${n}`)?.classList.remove('hidden'); if (el('btnScan')) el('btnScan').disabled = !imgs[1]; }; r.readAsDataURL(f); });
  el(`btnClearImg${n}`)?.addEventListener('click', (e) => { e.stopPropagation(); imgs[n] = null; el(`dropPlaceholder${n}`)?.classList.remove('hidden'); el(`previewContainer${n}`)?.classList.add('hidden'); if (el('btnScan')) el('btnScan').disabled = !imgs[1]; });
});
el('btnScan')?.addEventListener('click', async () => { const k = el('inpApiKey')?.value.trim(); if (!k) return alert('Add Gemini Key.'); el('photoScanOverlay')?.classList.remove('hidden'); try { const parts = [{ text: `Analyze chart. ${JSON_SCHEMA}` }, { inline_data: { mime_type: 'image/png', data: imgs[1] } }]; if (imgs[2]) parts.push({ inline_data: { mime_type: 'image/png', data: imgs[2] } }); const raw = await callGemini(el('inpModel')?.value.trim(), k, el('txtBotScript')?.value || DEFAULT_SCRIPT, [{ role: 'user', parts }], true); renderResult(JSON.parse(raw.match(/\{[\s\S]*\}/)[0]), true); } catch (e) { alert(e.message); } finally { el('photoScanOverlay')?.classList.add('hidden'); } });

function setScanSubMode(m) { el('liveSection')?.classList.toggle('hidden', m !== 'live'); el('photoSection')?.classList.toggle('hidden', m !== 'photo'); }
function switchTab(name) { ['home', 'metatrader', 'scanner', 'signals', 'settings'].forEach((t) => { el(`tab-${t}`)?.classList.toggle('hidden', t !== name); const b = el(`nav-${t}`); if (b) b.className = t === name ? 'py-1.5 rounded-xl pv-text bg-white/10' : 'py-1.5 rounded-xl text-slate-400'; }); if (name === 'scanner') setTimeout(() => { if (!lwChart) initLiveChart(); if (!liveBarsCache.length) loadLiveChart(); }, 60); }
window.switchTab = switchTab; window.SwitchTap = switchTab;

function resolveBrokerSymbol(s) { const c = (s || 'XAUUSD').toUpperCase(); if (!brokerSymbols.length) return { symbol: c + (SA_BROKERS[el('mt5BrokerPreset')?.value || 'exness']?.suffix || ''), verified: false }; for (const a of (SYMBOL_ALIASES[c] || [c + 'm', c])) { const m = brokerSymbols.find((x) => x.toUpperCase() === a.toUpperCase()); if (m) return { symbol: m, verified: true }; } return { symbol: c, verified: false }; }
function renderResult(r, sp = true) { lastScanData = r; localStorage.setItem('pv_ict_scan', JSON.stringify(r)); currentSignalDir = (r.signal || 'WAIT').toUpperCase(); if (el('inpExecSymbol')) el('inpExecSymbol').value = resolveBrokerSymbol(r.symbol).symbol; if (el('badgePairTf')) el('badgePairTf').textContent = `${r.symbol || 'CHART'} — ${r.timeframe || ''}`; if (el('badgeSignal')) el('badgeSignal').textContent = currentSignalDir; if (el('lblProbPct')) el('lblProbPct').textContent = `${r.win_probability || 0}%`; if (el('barProb')) el('barProb').style.width = `${r.win_probability || 0}%`; if (el('lblSummary')) el('lblSummary').textContent = r.summary || '—'; if (el('listTrend')) el('listTrend').innerHTML = (r.trend_and_structure || ['—']).map((x) => `<li>• ${x}</li>`).join(''); if (el('listZones')) el('listZones').innerHTML = (r.key_zones || ['—']).map((x) => `<li>• ${x}</li>`).join(''); if (el('outEntry')) el('outEntry').value = r.entry_price ?? ''; if (el('outSL')) el('outSL').value = r.stop_loss ?? ''; if (el('outTP')) el('outTP').value = r.take_profit ?? ''; if (sp) { switchTab('signals'); speakCurrentSignal(); } }
el('btnExecMt5')?.addEventListener('click', async () => { if (!window.metaRpcConn) return alert('Connect Broker first.'); await executeParallelOrders(el('inpExecSymbol').value, parseFloat(el('inpExecLot').value) || 0.01, parseInt(el('inpExecCount').value || '1', 10), currentSignalDir, parseFloat(el('outEntry').value), parseFloat(el('outSL').value), parseFloat(el('outTP').value)); showToast('Executed', 'Orders sent'); });

function showToast(t, s) { if (!el('toastBox')) return; if (el('toastTitle')) el('toastTitle').textContent = t; if (el('toastSub')) el('toastSub').textContent = s; el('toastBox').classList.remove('hidden'); setTimeout(() => el('toastBox')?.classList.add('hidden'), 2200); }
function setThemeColor(h) { const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(h); document.documentElement.style.setProperty('--pv-accent', h); document.documentElement.style.setProperty('--pv-rgb', m ? `${parseInt(m[1], 16)},${parseInt(m[2], 16)},${parseInt(m[3], 16)}` : '239,68,68'); localStorage.setItem('pv_hex', h); syncHomeControls(); }
el('inpCustomColor')?.addEventListener('input', (e) => setThemeColor(e.target.value));
function toggleVoice() { window.voiceEnabled = !window.voiceEnabled; localStorage.setItem('pv_voice', window.voiceEnabled ? '1' : '0'); if (el('btnToggleVoiceAcc')) el('btnToggleVoiceAcc').textContent = window.voiceEnabled ? '🔊 ON' : '🔇 OFF'; }
function stopSpeaking() { if ('speechSynthesis' in window) window.speechSynthesis.cancel(); }
function speakText(t) { if (!window.voiceEnabled || !('speechSynthesis' in window) || !t) return; try { window.speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(String(t)); u.lang = 'en-US'; window.speechSynthesis.speak(u); } catch (e) {} }
function speakCurrentSignal() { if (lastScanData) speakText(`${lastScanData.symbol} ${lastScanData.signal}. ${lastScanData.summary}`); }
function openAiModal() { el('aiModal')?.classList.remove('hidden'); }
function updateSastClock() { if (el('lblSastClock')) el('lblSastClock').textContent = `${getSastHour()}:00 SAST`; }
async function callGemini(m, k, sys, contents, json = true) { const cfg = { temperature: 0.2 }; if (json) cfg.responseMimeType = 'application/json'; const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(m || 'gemini-2.5-flash')}:generateContent?key=${encodeURIComponent(k)}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ systemInstruction: { parts: [{ text: sys }] }, contents, generationConfig: cfg }) }); const d = await r.json(); if (d.error) throw new Error(d.error.message); return d.candidates[0].content.parts[0].text; }
el('btnTestApi')?.addEventListener('click', async () => { const k = el('inpApiKey')?.value.trim(), b = el('lblApiTestStatus'); if (b) { b.classList.remove('hidden'); b.textContent = 'Testing...'; } try { await callGemini(el('inpModel')?.value.trim(), k, 'Reply OK', [{ role: 'user', parts: [{ text: 'OK' }] }], false); if (b) b.textContent = '✅ Connected!'; } catch (e) { if (b) b.textContent = '❌ ' + e.message; } });
el('btnFetchModels')?.addEventListener('click', async () => { const k = el('inpApiKey')?.value.trim(); if (!k) return; const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(k)}`); const d = await r.json(); if (el('modelSuggestions')) el('modelSuggestions').innerHTML = (d.models || []).map((m) => `<option value="${m.name.replace('models/', '')}"></option>`).join(''); showToast('Models Loaded', 'Ready'); });
el('btnSendChat')?.addEventListener('click', async () => { const t = el('inpChat')?.value.trim(), k = el('inpApiKey')?.value.trim(); if (!t || !k) return; el('inpChat').value = ''; el('chatMessages').innerHTML += `<div class="ml-8 p-2 rounded-xl pv-bg text-white">${t}</div>`; const rep = await callGemini(el('inpModel')?.value.trim(), k, `You are Villain talking to ${el('inpUserName')?.value || 'Eric'}.`, [{ role: 'user', parts: [{ text: t }] }], false); el('chatMessages').innerHTML += `<div class="mr-4 p-2 rounded-xl bg-white/5">${rep}</div>`; speakText(rep); });
el('btnMic')?.addEventListener('click', () => { const SR = window.SpeechRecognition || window.webkitSpeechRecognition; if (!SR) return alert('Use Chrome.'); const r = new SR(); r.onresult = (e) => { el('inpChat').value = e.results[0][0].transcript; el('btnSendChat').click(); }; r.start(); });
el('inpHeroUpload')?.addEventListener('change', (e) => { const f = e.target.files[0]; if (f) resizeAndSaveImage(f, 800, 'pv_hero_img', (u) => { if (el('heroCustomImg')) el('heroCustomImg').src = u; el('heroCustomImg')?.classList.remove('hidden'); el('heroDefaultSvg')?.classList.add('hidden'); }); });
el('inpVillainWallpaper')?.addEventListener('change', (e) => { const f = e.target.files[0]; if (f) resizeAndSaveImage(f, 1080, 'pv_wallpaper_img', applyWallpapers); });

function saveAllSettings() {
  ['inpBrandName:pv_brand', 'inpUserName:gv_user', 'inpModel:bp_model', 'inpApiKey:bp_apikey', 'mt5Login:bp_mt5_login', 'mt5Server:bp_mt5_server', 'inpMetaAccountId:bp_meta_accid', 'inpMetaToken:bp_meta_token'].forEach((p) => { const [i, k] = p.split(':'); if (el(i)) localStorage.setItem(k, el(i).value); });
  egUpdateGreetingText();
}
['inpBrandName', 'inpUserName', 'inpModel', 'inpApiKey', 'mt5Login', 'mt5Server', 'inpMetaAccountId', 'inpMetaToken'].forEach((id) => el(id)?.addEventListener('input', saveAllSettings));

(function init() {
  setThemeColor(localStorage.getItem('pv_hex') || '#ef4444'); setPlatform(mt5Platform);
  if (el('inpBrandName')) el('inpBrandName').value = localStorage.getItem('pv_brand') || 'VILLAIN PRO';
  if (el('inpUserName')) el('inpUserName').value = localStorage.getItem('gv_user') || 'Eric';
  if (el('txtBotScript')) el('txtBotScript').value = localStorage.getItem('gv_script2') || DEFAULT_SCRIPT;
  if (el('inpModel')) el('inpModel').value = localStorage.getItem('bp_model') || 'gemini-2.5-flash';
  if (el('inpApiKey')) el('inpApiKey').value = localStorage.getItem('bp_apikey') || '';
  if (el('mt5Login')) el('mt5Login').value = localStorage.getItem('bp_mt5_login') || '';
  if (el('mt5Server')) el('mt5Server').value = localStorage.getItem('bp_mt5_server') || 'Exness-MT5Trial9';
  if (el('inpMetaAccountId')) el('inpMetaAccountId').value = localStorage.getItem('bp_meta_accid') || '';
  if (el('inpMetaToken')) el('inpMetaToken').value = localStorage.getItem('bp_meta_token') || '';
  const h = localStorage.getItem('pv_hero_img'); if (h && el('heroCustomImg')) { el('heroCustomImg').src = h; el('heroCustomImg').classList.remove('hidden'); el('heroDefaultSvg')?.classList.add('hidden'); }
  syncHomeControls(); updateSastClock(); if (lastScanData) renderResult(lastScanData, false);
  egRenderDashboard(); switchBotPage(currentBotPage);
  document.body.addEventListener('click', () => { if (currentBotPage === 'endgame') egSpeakGreeting(false); else speakGreeting(false); }, { once: true });
  if (el('inpMetaToken')?.value.trim()) connectMt5(true);
})();
