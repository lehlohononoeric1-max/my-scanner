const el = (id) => document.getElementById(id);
function safeJson(s, fb = null) { try { return s ? JSON.parse(s) : fb; } catch (e) { return fb; } }
function safeSetLS(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { if (k !== 'beast_wallpaper' && k !== 'pv_hero_img') { try { localStorage.removeItem('pv_hero_img'); localStorage.removeItem('beast_wallpaper'); localStorage.setItem(k, v); return true; } catch (e2) {} } return false; } }
function openBeastDB() { return new Promise((res) => { if (!('indexedDB' in window)) return res(null); try { const r = indexedDB.open('beast_backup_db', 1); r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains('kv')) r.result.createObjectStore('kv'); }; r.onsuccess = () => res(r.result); r.onerror = () => res(null); } catch (e) { res(null); } }); }
async function idbSet(k, v) { const db = await openBeastDB(); if (!db) return; try { db.transaction('kv', 'readwrite').objectStore('kv').put(v, k); } catch (e) {} }
async function idbGet(k) { const db = await openBeastDB(); if (!db) return null; return new Promise((res) => { try { const r = db.transaction('kv', 'readonly').objectStore('kv').get(k); r.onsuccess = () => res(r.result || null); r.onerror = () => res(null); } catch (e) { res(null); } }); }

const PAIR_DEC = { USTEC:2, NAS100:2, US30:2, DE30:2, GER40:2, BTCUSD:2, ETHUSD:2, XAUUSD:3, XAGUSD:3, GOLD:2, JPY:3, EURUSD:5, GBPUSD:5, AUDUSD:5, USDCAD:5, NZDUSD:5, USDCHF:5, V75:2, V100:2, VOLATILITY:2 };
const DEFAULT_CONTEXT = `I am Beast, Eric's calm ChartHacker Pro trading assistant for any pair and any timeframe. I combine the Parabolic COG Wave (Degree-3 polynomial curve, 140 bars, 0.85/1.3/1.85 bands), 200-bar Auto-Fib & Supply/Demand boxes, Break Sup/Res, PeakBuySell (EMA 34 stretch 1.35), EMA 5/13 cross, RSI(14), and candlestick triggers.`;
const DEFAULT_STRAT = `- Strategy: ChartHacker Pro + Auto-Fib Retracement.\n- Entries at 23.6%: Open 2 orders together — Order 1 TP = 50%, Order 2 TP = 100%, SL beyond 0%.\n- Add-On at 38.2%: When price moves well in profit in the same trend and reaches 38.2%, add another 2 orders (TP 50% and TP 100%).`;
const JSON_SCHEMA = `Return ONLY valid JSON:\n{"symbol":"string","timeframe":"string","signal":"BUY"|"SELL"|"NO TRADE","win_probability":0,"summary":"2-3 sentence explanation","entry_price":null,"stop_loss":null,"tp1":null,"tp2":null,"tp3":null,"skip_warning":""}`;
const DERIV_MAP = { V75:'R_75', 'V75(1S)':'1HZ75V', V100:'R_100', V50:'R_50', V25:'R_25', V10:'R_10', STEP:'STPUSD' };
const TF_SECONDS = { M1:60, M5:300, M15:900, M30:1800, H1:3600, H4:14400, D1:86400 };
const TF_API = { M1:'1m', M5:'5m', M15:'15m', M30:'30m', H1:'1h', H4:'4h', D1:'1d' };

let beastState = 'STOPPED', tradeDir = localStorage.getItem('beast_dir') || 'BOTH';
let checkedPairs = safeJson(localStorage.getItem('beast_checked_pairs'), ['USTECm','XAUUSDm','BTCUSDm','GBPUSDm','EURUSDm']);
if (!Array.isArray(checkedPairs) || !checkedPairs.length) checkedPairs = ['USTECm','XAUUSDm'];
let voiceEnabled = localStorage.getItem('beast_voice') !== '0', voiceTimer = null, bgWorker = null, audioCtx = null, wakeLockObj = null, lastCycleAt = 0, cycleRunning = false;
let lastSignalBarMap = {}, lastOrderOpenedAt = 0, eqStopHits = 0, beMovedTickets = {}, lastChartHackerState = {};
let taAccountId = localStorage.getItem('beast_ta_accid') || '', mtConnected = false, mtBalance = 0, mtEquity = 0, peakEquity = Number(localStorage.getItem('beast_peak_eq') || 0);
let mtPositionsCache = [], mtSymbolsCache = [], lwChart = null, candleSeries = null, cogSeries = {}, liveBarsCache = [], priceLines = [];
let uploadedPhotoB64 = null, lastSignal = safeJson(localStorage.getItem('pv_ict_scan'), null), chatHistory = [], recognition = null, isListening = false, isBooting = true;

function showToast(m) { const t = el('toast'); t.textContent = m; t.classList.remove('hidden'); clearTimeout(window._bt); window._bt = setTimeout(() => t.classList.add('hidden'), 2400); }
function logBeast(m) { const tm = new Date().toLocaleTimeString('en-GB', { timeZone: 'Africa/Johannesburg', hour12: false }); el('beastLog').innerHTML = `<div><span class="text-amber-400">[${tm}]</span> ${m}</div>` + el('beastLog').innerHTML; }
function switchPage(page) { ['wallpaper','metatrader','scanner','trades'].forEach(p => { el(`page-${p}`).classList.toggle('hidden', p !== page); el(`nav-${p}`).className = p === page ? 'py-2 rounded-xl bg-amber-500 text-slate-950 font-extrabold text-[11px] flex flex-col items-center' : 'py-2 rounded-xl text-slate-300 font-bold text-[11px] flex flex-col items-center'; }); if (page === 'scanner') setTimeout(() => { if (!lwChart) initLiveChart(); if (lwChart) lwChart.applyOptions({ width: el('liveChartBox').clientWidth }); if (!liveBarsCache.length) loadLiveChart(); }, 60); window.scrollTo({ top: 0, behavior: 'smooth' }); }
function onBotTfChanged() { el('selScanTf').value = el('selBotTf').value; saveAll(); updateModeLabels(); loadLiveChart(); if (!isBooting) showToast(`Timeframe: ${el('selBotTf').value}`); }
function syncBasketCount(val) { const n = Math.max(1, Math.min(4, parseInt(val || '1', 10) || 1)); el('inpHomeBasketCount').value = n; el('inpMaxOrders').value = n; updateRiskSummary(); updateModeLabels(); }
function onModeSelectorChanged() { saveAll(); updateModeLabels(); if (!isBooting) showToast(el('selBasketMode').options[el('selBasketMode').selectedIndex].text); }
function updateModeLabels() { const tf = el('selBotTf').value, bsk = el('selBasketMode').value, sym = el('inpHomePair').value.trim() || 'USTECm'; el('lblHomeActivePairPill').textContent = `${sym} • ${tf} • ChartHacker`; el('hudTitleTag').textContent = `CHARTHACKER PRO (${tf} • ${bsk === 'FIB_SCALE' ? '2+2 FIB' : '2 @ 23.6%'})`; }
function resolveBrokerSymbol(sym) { if (!mtSymbolsCache.length || mtSymbolsCache.includes(sym)) return sym; const base = sym.replace(/(m|c)$/i, '').toUpperCase(); return mtSymbolsCache.find(s => s.toUpperCase() === sym.toUpperCase()) || mtSymbolsCache.find(s => s.toUpperCase() === base + 'M') || mtSymbolsCache.find(s => s.toUpperCase() === base) || mtSymbolsCache.find(s => s.toUpperCase().startsWith(base)) || sym; }
function getDecimals(sym) { const clean = sym.replace(/(m|c)$/i, '').toUpperCase(); for (const k of Object.keys(PAIR_DEC)) if (clean.includes(k)) return PAIR_DEC[k]; return 4; }
function renderWatchlistBar() { const all = [...new Set(['USTECm','XAUUSDm','BTCUSDm','ETHUSDm','EURUSDm','GBPUSDm','USDJPYm','GBPJPYm',...checkedPairs])]; el('pairWatchlistBar').innerHTML = all.map(p => `<button onclick="toggleCheckedPair('${p}')" class="px-2.5 py-1 rounded-full text-[10px] font-bold border ${checkedPairs.includes(p) ? 'bg-amber-500 text-slate-950 border-amber-400' : 'bg-[#080c16] text-slate-300 border-white/15'}">${checkedPairs.includes(p) ? '✓ ' : ''}${p.replace(/m$/,'')}</button>`).join(''); }
function addCustomPairToList() { const p = prompt('Enter any broker symbol (e.g. XAGUSDm, US30m, EURJPYm, Volatility 75 Index):', el('inpHomePair').value); if (!p || !p.trim()) return; const sym = resolveBrokerSymbol(p.trim()); if (!checkedPairs.includes(sym)) checkedPairs.push(sym); safeSetLS('beast_checked_pairs', JSON.stringify(checkedPairs)); renderWatchlistBar(); selectPairPreset(sym); }
function toggleCheckedPair(p) { const r = resolveBrokerSymbol(p); if (checkedPairs.includes(p)) { if (checkedPairs.length > 1) checkedPairs = checkedPairs.filter(x => x !== p); } else checkedPairs.push(p); safeSetLS('beast_checked_pairs', JSON.stringify(checkedPairs)); renderWatchlistBar(); selectPairPreset(r); }
function selectPairPreset(val) { if (!val || !val.trim()) return; const sym = resolveBrokerSymbol(val.trim()); el('inpHomePair').value = sym; el('inpScanSymbol').value = sym; updateModeLabels(); saveAll(); loadLiveChart(); showToast(`Pair: ${sym}`); }
function onCustomSymbolChanged() { const sym = resolveBrokerSymbol(el('inpScanSymbol').value.trim()); el('inpScanSymbol').value = sym; el('inpHomePair').value = sym; updateModeLabels(); saveAll(); loadLiveChart(); }
function getSastInfo() {
  const p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Johannesburg', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date()), g = (t) => p.find(x => x.type === t)?.value || '', d = g('weekday'), hr = parseInt(g('hour') || '12', 10), mins = hr * 60 + parseInt(g('minute') || '0', 10);
  let session = 'Off-Killzone — steady ChartHacker swings or 24/7 BTC/V75';
  if (d === 'Sat' || d === 'Sun') session = 'Weekend — Forex & Gold closed, BTCUSD/ETHUSD/V75 run 24/7';
  else if (mins >= 540 && mins <= 720) session = 'London Killzone — prime NAS100, Gold & GBPUSD liquidity';
  else if (mins >= 900 && mins <= 1110) session = 'New York Killzone — high volatility & clean Fib pullbacks';
  el('lblSastSession').textContent = `${d} ${g('hour')}:${g('minute')} SAST`; return { d, hr, timeStr: `${g('hour')}:${g('minute')}`, session };
}
setInterval(getSastInfo, 15000);

function speakText(t, force = false) { if ((!voiceEnabled && !force) || !('speechSynthesis' in window) || !t) return; try { window.speechSynthesis.cancel(); setTimeout(() => { const u = new SpeechSynthesisUtterance(t.replace(/[*_`#✓↑↓]/g, '')); u.rate = 0.98; window.speechSynthesis.speak(u); }, 60); } catch (e) {} }
function stopSpeaking() { if ('speechSynthesis' in window) window.speechSynthesis.cancel(); }
function toggleVoice() { voiceEnabled = !voiceEnabled; safeSetLS('beast_voice', voiceEnabled ? '1' : '0'); el('btnVoiceToggle').textContent = voiceEnabled ? '🔊' : '🔇'; if (!voiceEnabled) stopSpeaking(); else speakText('Eric, Beast voice is active.', true); }
function beastSpeakGreeting(force = false) { const s = getSastInfo(), gr = s.hr >= 5 && s.hr < 12 ? 'Good morning' : s.hr >= 12 && s.hr < 17 ? 'Good afternoon' : 'Good evening'; el('lblBeastGreeting').textContent = `${gr}, Eric! I am Beast.`; speakText(`${gr}, Eric! I am Beast. It is ${s.timeStr} South Africa time. ${s.session}. Ask me anything anytime.`, force); }
function speakCurrentSignalReport() { if (!lastSignal) { beastSpeakGreeting(true); return; } const s = lastSignal; speakText(`${s.symbol} ${s.timeframe} is ${s.signal}. Entry ${s.entry_price || 'wait'}. SL ${s.stop_loss || 'none'}. TP1 ${s.tp1 || 'none'}. ${s.summary || ''}`, true); }
async function speakLiveBriefing() {
  const s = getSastInfo(), sym = el('inpHomePair').value.trim() || 'USTECm', st = lastChartHackerState[sym] || Object.values(lastChartHackerState)[0], posTxt = mtPositionsCache.length ? mtPositionsCache.map(p => `${p.symbol} ${String(p.side || p.type).includes('BUY') ? 'BUY' : 'SELL'} ${p.volume} lots, profit ${Number(p.profit || 0).toFixed(2)} dollars`).join('; ') : 'no open trades right now', key = el('inpGeminiKey').value.trim();
  if (key && st) {
    showToast('Beast preparing full briefing...');
    try { const reply = await callGemini(el('inpGeminiModel').value.trim(), key, `You are Beast, speaking directly to Eric.`, [{ role: 'user', parts: [{ text: `Speak naturally to Eric in 4-5 clear sentences covering: 1) Time ${s.timeStr} SAST (${s.session}). 2) ${sym} ChartHacker Pro state: ${JSON.stringify(st)}. 3) Open MT5: ${posTxt}. 4) Next 23.6%/38.2% entries or 50%/100% TPs.` }] }], false); logBeast(`🎙️ ${reply}`); speakText(reply, true); return; } catch (e) {}
  }
  const chTxt = st ? `On ${st.symbol} ${st.tf}, Trend Bias is ${st.upPct}% up and ${st.downPct}% down, RSI is ${st.rsi}, 23.6 entry is ${st.f236}, 38.2 entry is ${st.f382}, TP1 50% is ${st.f50}, and TP2 100% is ${st.f100}.` : `Watching ${sym} on ${el('selBotTf').value}.`;
  const msg = `Eric, Beast here. It is ${s.timeStr} South Africa time. ${chTxt} You have ${posTxt}.`; logBeast(`🎙️ ${msg}`); speakText(msg, true);
}
function scheduleOvertimeTalk() { if (voiceTimer) { clearInterval(voiceTimer); voiceTimer = null; } const ms = parseInt(el('selVoiceInterval').value || '0', 10); if (beastState === 'RUNNING' && ms > 0) voiceTimer = setInterval(() => { if (beastState === 'RUNNING') speakLiveBriefing(); }, ms); }

function startKeepAlive() {
  try { if ('wakeLock' in navigator && !wakeLockObj) navigator.wakeLock.request('screen').then(w => { wakeLockObj = w; }).catch(()=>{}); } catch (e) {}
  try { if (!audioCtx) { const AC = window.AudioContext || window.webkitAudioContext; if (AC) { audioCtx = new AC(); const o = audioCtx.createOscillator(), g = audioCtx.createGain(); g.gain.value = 0.0001; o.connect(g); g.connect(audioCtx.destination); o.start(); } } else if (audioCtx.state === 'suspended') audioCtx.resume(); } catch (e) {}
  if (!bgWorker) { bgWorker = new Worker(URL.createObjectURL(new Blob([`setInterval(() => postMessage('tick'), 15000);`], { type: 'application/javascript' }))); bgWorker.onmessage = () => { if (beastState === 'RUNNING' || beastState === 'PAUSED') runBotEngine(); }; }
}
function stopKeepAlive() { if (bgWorker) { bgWorker.terminate(); bgWorker = null; } if (audioCtx) { try { audioCtx.close(); } catch (e) {} audioCtx = null; } if (wakeLockObj && wakeLockObj.release) { try { wakeLockObj.release(); } catch (e) {} wakeLockObj = null; } }
document.addEventListener('visibilitychange', () => { saveAll(); if (document.visibilityState === 'visible' && (beastState === 'RUNNING' || beastState === 'PAUSED')) { if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(()=>{}); if (Date.now() - lastCycleAt > 12000) runBotEngine(); } });
window.addEventListener('pagehide', saveAll);

function setTradeDir(d) { tradeDir = d; safeSetLS('beast_dir', d); el('btnDirLong').className = d === 'BUY_ONLY' ? 'py-2 rounded-xl bg-amber-500 text-slate-950' : 'py-2 rounded-xl bg-white/10 text-slate-300'; el('btnDirBoth').className = d === 'BOTH' ? 'py-2 rounded-xl bg-amber-500 text-slate-950' : 'py-2 rounded-xl bg-white/10 text-slate-300'; el('btnDirShort').className = d === 'SELL_ONLY' ? 'py-2 rounded-xl bg-amber-500 text-slate-950' : 'py-2 rounded-xl bg-white/10 text-slate-300'; if (!isBooting) showToast(`Direction: ${d === 'BOTH' ? 'FOLLOW BIAS' : d}`); }
function updateStateUI() {
  el('hdrStateBadge').textContent = beastState; el('hudRunTag').textContent = beastState; const box = el('beastWallpaperBox');
  if (beastState === 'RUNNING') { el('hdrDot').className = 'w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping'; el('hdrStateBadge').className = 'px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300'; el('lblWallpaperStatus').textContent = `Status: RUNNING • ${el('chkMultiPair').checked ? checkedPairs.length + ' Pairs' : el('inpHomePair').value} (${el('selBotTf').value})`; box.classList.add('beast-active'); }
  else if (beastState === 'PAUSED') { el('hdrDot').className = 'w-2.5 h-2.5 rounded-full bg-blue-400'; el('hdrStateBadge').className = 'px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/20 text-blue-300'; el('lblWallpaperStatus').textContent = 'Status: PAUSED • Monitoring open trades'; box.classList.remove('beast-active'); }
  else { el('hdrDot').className = 'w-2.5 h-2.5 rounded-full bg-slate-400'; el('hdrStateBadge').className = 'px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/10 text-slate-300'; el('lblWallpaperStatus').textContent = 'Status: STOPPED • Tap START to trade'; box.classList.remove('beast-active'); }
  scheduleOvertimeTalk();
}
function startBeast() { eqStopHits = 0; beastState = 'RUNNING'; updateStateUI(); startKeepAlive(); logBeast(`▶ Beast ChartHacker Pro STARTED on ${el('selBotTf').value}.`); showToast('Beast Started'); speakText(`Eric, Beast started Chart Hacker Pro on ${el('selBotTf').value}.`); runBotEngine(); }
function pauseBeast() { beastState = 'PAUSED'; updateStateUI(); logBeast('⏸ Beast PAUSED.'); showToast('Beast Paused'); speakText('Eric, Beast paused new entries.'); }
function stopBeast() { beastState = 'STOPPED'; stopKeepAlive(); updateStateUI(); logBeast('■ Beast STOPPED.'); showToast('Beast Stopped'); speakText('Eric, Beast is now stopped.'); }

function makeIdemKey() { return (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : `beast-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`; }
async function taFetch(path, opt = {}) {
  const relay = el('inpRelayUrl').value.trim().replace(/\/+$/, ''), key = el('inpTaKey').value.trim();
  if (!relay) throw new Error('Paste Cloudflare Relay URL on MetaTrader page.'); if (!key) throw new Error('Paste TickerAll API key (cf_api_...) on MetaTrader page.');
  const headers = { 'Authorization': `Bearer ${key}`, ...(opt.headers || {}) }; if (opt.body) headers['Content-Type'] = 'application/json'; if (opt.method && opt.method !== 'GET') headers['Idempotency-Key'] = makeIdemKey();
  const res = await fetch(`${relay}${path}`, { ...opt, headers }), txt = await res.text(); let d = {}; try { d = txt ? JSON.parse(txt) : {}; } catch (e) {}
  if (!res.ok) throw new Error(d.message || d.error || d.code || `HTTP ${res.status}`); return d;
}
async function connectTickerAll(silent = false) {
  const relay = el('inpRelayUrl').value.trim(), key = el('inpTaKey').value.trim(), broker = el('selPlatform').value, server = el('inpMtServer').value.trim(), login = el('inpMtLogin').value.trim(), password = el('inpMtPassword').value;
  if (!relay || !key || !server || !login || !password) { if (!silent) showToast('Fill Relay URL, API key, Server, Login & Password'); return false; }
  saveAll(); if (!silent) el('btnConnectMt').textContent = 'Connecting...';
  try {
    const sess = await taFetch('/v1/sessions', { method: 'POST', body: JSON.stringify({ broker, server, account: /^\d+$/.test(login) ? Number(login) : login, password, terminalType: 'MOBILE' }) });
    taAccountId = sess.accountId; safeSetLS('beast_ta_accid', taAccountId); mtConnected = true;
    try {
      const sd = await taFetch(`/v1/accounts/${encodeURIComponent(taAccountId)}/symbols`), arr = Array.isArray(sd) ? sd : (sd.symbols || sd.data || []);
      mtSymbolsCache = arr.map(s => typeof s === 'string' ? s : s.symbol).filter(Boolean);
      if (mtSymbolsCache.length) { el('brokerSymList').innerHTML = mtSymbolsCache.slice(0, 220).map(s => `<option value="${s}"></option>`).join(''); el('inpHomePair').value = resolveBrokerSymbol(el('inpHomePair').value); el('inpScanSymbol').value = el('inpHomePair').value; }
    } catch (e) {}
    await refreshMtAccount();
    el('mtConnStatusPill').textContent = 'CONNECTED'; el('mtConnStatusPill').className = 'px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300';
    el('hdrMtBadge').textContent = `MT5: ${login}`; el('hdrMtBadge').className = 'px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30';
    el('mtLiveBox').classList.remove('hidden'); logBeast(`✅ Connected ${broker.toUpperCase()} ${login} (${mtSymbolsCache.length} symbols)`);
    if (!silent) speakText(`Eric, MetaTrader account ${login} is connected.`); loadLiveChart(); return true;
  } catch (e) { mtConnected = false; logBeast(`❌ Connect err: ${e.message}`); if (!silent) alert('TickerAll Connect Error: ' + e.message); return false; }
  finally { el('btnConnectMt').textContent = 'Connect MetaTrader'; }
}
function resetPeakEquity() { peakEquity = Math.max(mtBalance, mtEquity, 0); eqStopHits = 0; safeSetLS('beast_peak_eq', String(peakEquity)); safeSetLS('beast_peak_login', el('inpMtLogin').value.trim()); showToast('Peak Equity Reset!'); refreshMtAccount(); }
async function refreshMtAccount() {
  if (!taAccountId) return;
  try {
    const data = await taFetch(`/v1/accounts/${encodeURIComponent(taAccountId)}`); if (data.status === 'offline' || data.status === 'disconnected') mtConnected = false;
    const acc = data.account || data, rawBal = acc.balance ?? acc.Balance ?? data.balance, rawEq = acc.equity ?? acc.Equity ?? data.equity;
    mtBalance = Number(rawBal || 0); mtEquity = Number((rawEq !== undefined && rawEq !== null && !isNaN(Number(rawEq))) ? rawEq : mtBalance); mtPositionsCache = Array.isArray(data.positions) ? data.positions : [];
    const curLogin = el('inpMtLogin').value.trim(), savedPeakLogin = localStorage.getItem('beast_peak_login') || '';
    if (mtEquity > 0) { if ((curLogin && savedPeakLogin && curLogin !== savedPeakLogin) || peakEquity <= 0 || (mtBalance > 0 && peakEquity > mtBalance * 2.5 && mtPositionsCache.length === 0)) { peakEquity = Math.max(mtBalance, mtEquity); safeSetLS('beast_peak_eq', String(peakEquity)); safeSetLS('beast_peak_login', curLogin); } else if (mtEquity > peakEquity) { peakEquity = mtEquity; safeSetLS('beast_peak_eq', String(peakEquity)); safeSetLS('beast_peak_login', curLogin); } }
    const ddPct = (peakEquity > 0 && mtEquity > 0) ? Math.max(0, ((peakEquity - mtEquity) / peakEquity) * 100) : 0, eqLimit = Number(el('inpEqStopPct').value || 30);
    el('lblMtAccountInfo').textContent = `${curLogin || taAccountId} • Bal: $${mtBalance.toFixed(2)}`; el('lblMtEquity').textContent = `Eq: $${mtEquity.toFixed(2)}`; el('lblMtPeakDd').textContent = `Peak: $${peakEquity.toFixed(2)} | Drawdown: ${ddPct.toFixed(1)}% (Limit ${eqLimit}%)`; el('hudEqLine').textContent = `Equity: $${mtEquity.toFixed(2)} | Peak: $${peakEquity.toFixed(2)} | DD: ${ddPct.toFixed(1)}% (Limit ${eqLimit}%)`;
    el('mtOpenPositionsList').innerHTML = mtPositionsCache.length ? mtPositionsCache.map(p => { const pnl = Number(p.profit || 0), isB = String(p.side || p.type || '').toUpperCase().includes('BUY'); return `<div class="p-2.5 rounded-xl bg-[#080c16] border border-white/10 flex justify-between items-center"><div><div class="mono font-bold text-white">${p.symbol} <span class="${isB ? 'text-emerald-400' : 'text-rose-400'}">${isB ? 'BUY' : 'SELL'} ${p.volume}</span></div><div class="text-[10px] text-slate-400 mono">Open:${p.openPrice || '—'} SL:${p.stopLoss || '—'} TP:${p.takeProfit || '—'}</div></div><div class="text-right space-y-1"><div class="mono font-bold ${pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}">${pnl >= 0 ? '+' : ''}$${pnl.toFixed(2)}</div><button onclick="closeMtPosition('${p.ticket}')" class="px-2.5 py-0.5 rounded bg-rose-500/20 text-rose-300 text-[10px] font-bold">Close</button></div></div>`; }).join('') : '<div class="text-slate-500">No open MT4/MT5 positions.</div>';
    if (mtConnected && el('chkAutoBe').checked && mtPositionsCache.length) {
      for (const p of mtPositionsCache) {
        const openP = Number(p.openPrice || 0), sl = Number(p.stopLoss || 0), curP = Number(p.currentPrice || p.price || 0); if (!openP || !sl || !curP || beMovedTickets[p.ticket]) continue;
        const isB = String(p.side || p.type || '').toUpperCase().includes('BUY'), risk = Math.abs(openP - sl), alreadyBe = isB ? (sl >= openP) : (sl <= openP);
        if (!alreadyBe && risk > 0 && ((isB ? (curP - openP) : (openP - curP)) >= risk)) { beMovedTickets[p.ticket] = true; try { await taFetch(`/v1/accounts/${encodeURIComponent(taAccountId)}/positions/${encodeURIComponent(p.ticket)}`, { method: 'PATCH', body: JSON.stringify({ stopLoss: openP }) }); logBeast(`🛡️ Auto-BE locked on ${p.symbol} #${p.ticket}!`); speakText(`Eric, moved stop loss to breakeven on ${p.symbol}.`); } catch (e) {} }
      }
    }
    if (mtConnected && mtEquity > 0 && peakEquity > 0 && ddPct >= eqLimit && mtPositionsCache.length > 0 && (Date.now() - lastOrderOpenedAt) > 30000) { eqStopHits++; if (eqStopHits >= 2) { eqStopHits = 0; logBeast(`🛑 EQUITY STOP HIT (${ddPct.toFixed(1)}%)!`); speakText(`Eric, Equity Stop reached. Closing all trades.`, true); await closeAllMtPositions(true); stopBeast(); } } else eqStopHits = 0;
  } catch (e) { if (/NOT_HOT|409|404/i.test(e.message)) mtConnected = false; }
}
async function placeMtOrder(side, volume, symbol, sl = null, tp = null, reason = 'ChartHacker', skip = false) {
  if (!mtConnected || !taAccountId) { const ok = await connectTickerAll(true); if (!ok) throw new Error('MetaTrader offline'); }
  const body = { type: 'market', symbol, side, volume: Number(volume), comment: reason.slice(0, 28) }; if (sl && !isNaN(sl)) body.stopLoss = Number(sl); if (tp && !isNaN(tp)) body.takeProfit = Number(tp);
  const order = await taFetch(`/v1/accounts/${encodeURIComponent(taAccountId)}/orders`, { method: 'POST', body: JSON.stringify(body) });
  lastOrderOpenedAt = Date.now(); logBeast(`🔥 ${reason}: ${side} ${volume} ${symbol} SL:${sl||'—'} TP:${tp||'—'}`); if (!skip) { await refreshMtAccount(); drawTradeLinesAndCapture(symbol); } return order;
}
async function placeTwoFibOrders(side, lot, sym, sl, tp1, tp2, tag) {
  const maxO = Math.max(1, parseInt(el('inpMaxOrders').value, 10) || 4);
  await placeMtOrder(side, lot, sym, sl, tp1, `${tag} TP50`, maxO > 1);
  if (maxO > 1) await placeMtOrder(side, lot, sym, sl, tp2, `${tag} TP100`, false);
}
async function closeMtPosition(t) { if (!taAccountId) return; try { await taFetch(`/v1/accounts/${encodeURIComponent(taAccountId)}/positions/${encodeURIComponent(t)}`, { method: 'DELETE' }); logBeast(`Closed #${t}.`); showToast('Position Closed'); await refreshMtAccount(); drawTradeLinesAndCapture(); } catch (e) { alert('Close Error: ' + e.message); } }
async function closeAllMtPositions(silent = false) { if (!taAccountId || !mtPositionsCache.length) { if (!silent) showToast('No open positions'); return; } if (!silent && !confirm(`Close all ${mtPositionsCache.length} open MT5 positions?`)) return; for (const p of mtPositionsCache) { try { await taFetch(`/v1/accounts/${encodeURIComponent(taAccountId)}/positions/${encodeURIComponent(p.ticket)}`, { method: 'DELETE' }); } catch (e) {} } logBeast('🛑 All positions closed.'); await refreshMtAccount(); drawTradeLinesAndCapture(); }

function calcAtr(bars, len = 14) { if (bars.length < len + 1) return 0; let sum = 0; for (let i = bars.length - len; i < bars.length; i++) { const b = bars[i], p = bars[i - 1]; sum += Math.max(b.high - b.low, Math.abs(b.high - p.close), Math.abs(b.low - p.close)); } return sum / len; }
function calcRsi(closes, len = 14) { if (closes.length <= len) return 50; let g = 0, l = 0; for (let i = closes.length - len; i < closes.length; i++) { const d = closes[i] - closes[i - 1]; if (d >= 0) g += d; else l -= d; } if (l === 0) return 100; return 100 - 100 / (1 + (g / len) / (l / len)); }
function buildEmaSeries(bars, per) { const k = 2 / (per + 1); let e = bars[0].close; return bars.map((b, i) => { e = i ? b.close * k + e * (1 - k) : b.close; return { time: b.time, value: e }; }); }
function fitPolynomialCOG(bars, lookback = 140, deg = 3) {
  const slice = bars.slice(-Math.min(lookback, bars.length)), n = slice.length, m = Math.min(4, Math.max(2, deg)) + 1, A = Array.from({ length: m }, () => Array(m).fill(0)), B = Array(m).fill(0);
  for (let i = 0; i < n; i++) { const t = n > 1 ? i / (n - 1) : 0, y = slice[i].close; for (let r = 0; r < m; r++) { B[r] += Math.pow(t, r) * y; for (let c = 0; c < m; c++) A[r][c] += Math.pow(t, r + c); } }
  for (let i = 0; i < m; i++) { let maxR = i; for (let k = i + 1; k < m; k++) if (Math.abs(A[k][i]) > Math.abs(A[maxR][i])) maxR = k; [A[i], A[maxR]] = [A[maxR], A[i]]; [B[i], B[maxR]] = [B[maxR], B[i]]; const piv = A[i][i] || 1e-12; for (let k = i + 1; k < m; k++) { const f = A[k][i] / piv; for (let j = i; j < m; j++) A[k][j] -= f * A[i][j]; B[k] -= f * B[i]; } }
  const coeff = Array(m).fill(0); for (let i = m - 1; i >= 0; i--) { let s = B[i]; for (let j = i + 1; j < m; j++) s -= A[i][j] * coeff[j]; coeff[i] = s / (A[i][i] || 1e-12); }
  const mid = slice.map((b, i) => { const t = n > 1 ? i / (n - 1) : 0; let v = 0; for (let r = 0; r < m; r++) v += coeff[r] * Math.pow(t, r); return { time: b.time, value: v }; });
  return { mid, sd: Math.sqrt(slice.reduce((acc, b, i) => acc + Math.pow(b.close - mid[i].value, 2), 0) / n) };
}

function evaluateChartHackerPro(sym, tf, bars, dec) {
  const fibLen = Math.max(40, parseInt(el('inpFibLen').value, 10) || 200), cogLen = Math.max(40, parseInt(el('inpCogLen').value, 10) || 140), cogDeg = Math.max(2, Math.min(4, parseInt(el('inpCogDeg').value, 10) || 3));
  const fLen = Math.max(2, parseInt(el('inpEmaFast').value, 10) || 5), sLen = Math.max(4, parseInt(el('inpEmaSlow').value, 10) || 13), mLen = Math.max(10, parseInt(el('inpMeanEma').value, 10) || 34), stretchThr = Math.max(0.5, parseFloat(el('inpStretch').value) || 1.35);
  if (bars.length < 60) return { status: 'LOADING' };
  const c = bars[bars.length - 2], prev = bars[bars.length - 3], cur = bars[bars.length - 1], atr = calcAtr(bars, 14) || 1e-6, rsi = calcRsi(bars.map(x => x.close), 14);
  const cog = fitPolynomialCOG(bars, cogLen, cogDeg), midNow = cog.mid[cog.mid.length - 2].value, blueUp = midNow + 1.3 * cog.sd, blueLo = midNow - 1.3 * cog.sd, redUp = midNow + 1.85 * cog.sd, redLo = midNow - 1.85 * cog.sd;
  const fibBars = bars.slice(-Math.min(fibLen, bars.length)), swingHigh = Math.max(...fibBars.map(x => x.high)), swingLow = Math.min(...fibBars.map(x => x.low)), rng = Math.max(1e-9, swingHigh - swingLow);
  const pipSize = dec >= 4 ? 0.0001 : (dec === 3 && sym.includes('JPY')) ? 0.01 : 0.1, rangePips = Math.round(rng / pipSize);
  const eFast = buildEmaSeries(bars, fLen), eSlow = buildEmaSeries(bars, sLen), eMean = buildEmaSeries(bars, mLen), i2 = bars.length - 2, i3 = bars.length - 3;
  const bullCross = eFast[i2].value > eSlow[i2].value && eFast[i3].value <= eSlow[i3].value, bearCross = eFast[i2].value < eSlow[i2].value && eFast[i3].value >= eSlow[i3].value;
  const stretchDist = (c.close - eMean[i2].value) / atr, peakBear = Math.max(0, Number((stretchDist > stretchThr ? stretchDist - stretchThr : 0).toFixed(1))), peakBull = Math.max(0, Number((stretchDist < -stretchThr ? -stretchDist - stretchThr : 0).toFixed(1)));
  const cogSlopeUp = cog.mid[cog.mid.length - 1].value > cog.mid[Math.max(0, cog.mid.length - 10)].value, recent20 = bars.slice(-22, -2), prior20 = bars.slice(-42, -22), hhhl = Math.max(...recent20.map(x => x.high)) >= Math.max(...prior20.map(x => x.high));
  let upScore = 0; if (eFast[i2].value > eSlow[i2].value) upScore += 25; if (c.close > eMean[i2].value) upScore += 25; if (cogSlopeUp) upScore += 25; if (hhhl) upScore += 25;
  const upPct = upScore, downPct = 100 - upScore, isSellBias = downPct > upPct || (downPct === upPct && cur.close >= (swingHigh + swingLow) / 2);
  const fib0 = isSellBias ? swingHigh : swingLow, fib100 = isSellBias ? swingLow : swingHigh, dirSign = isSellBias ? -1 : 1;
  const f236 = Number((fib0 + dirSign * rng * 0.236).toFixed(dec)), f382 = Number((fib0 + dirSign * rng * 0.382).toFixed(dec)), f50 = Number((fib0 + dirSign * rng * 0.500).toFixed(dec)), f618 = Number((fib0 + dirSign * rng * 0.618).toFixed(dec)), f764 = Number((fib0 + dirSign * rng * 0.764).toFixed(dec)), f100 = Number(fib100.toFixed(dec));
  const slPrice = Number((isSellBias ? swingHigh + 0.35 * atr : swingLow - 0.35 * atr).toFixed(dec)), fibPos = isSellBias ? (swingHigh - cur.close) / rng : (cur.close - swingLow) / rng;

  const body = Math.abs(c.close - c.open), pBody = Math.abs(prev.close - prev.open), bodyOk = body >= 0.22 * atr;
  const bullEng = c.close > c.open && prev.close < prev.open && c.close >= prev.open && c.open <= prev.close, bearEng = c.close < c.open && prev.close > prev.open && c.close <= prev.open && c.open >= prev.close;
  const bullHar = c.close > c.open && prev.close < prev.open && body < pBody && c.open >= prev.close && c.close <= prev.open, bearHar = c.close < c.open && prev.close > prev.open && body < pBody && c.open <= prev.close && c.close >= prev.open;
  const bullPierce = c.close > c.open && prev.close < prev.open && c.open < prev.close && c.close > (prev.open + prev.close) / 2, bearDark = c.close < c.open && prev.close > prev.open && c.open > prev.close && c.close < (prev.open + prev.close) / 2;
  const touchDemand = c.low <= swingLow + 0.22 * rng, touchSupply = c.high >= swingHigh - 0.22 * rng, touchBandBull = c.low <= blueLo || c.low <= redLo, touchBandBear = c.high >= blueUp || c.high >= redUp;
  const touchCenterBull = el('chkCenterPull').checked && c.low <= midNow + 0.25 * atr && c.close >= midNow - 0.4 * atr, touchCenterBear = el('chkCenterPull').checked && c.high >= midNow - 0.25 * atr && c.close <= midNow + 0.4 * atr;
  const reqTouch = el('chkBandTouch').checked, bullTouchOk = !reqTouch || touchDemand || touchBandBull || touchCenterBull, bearTouchOk = !reqTouch || touchSupply || touchBandBear || touchCenterBear;
  const bullTrig = bodyOk && bullTouchOk && (bullCross || bullEng || bullHar || bullPierce), bearTrig = bodyOk && bearTouchOk && (bearCross || bearEng || bearHar || bearDark);
  const mktCond = (bullTouchOk || bearTouchOk) ? 'SAFE TRADE' : 'WAIT (MID-RANGE)';
  const state = { symbol: sym, tf, price: cur.close, swingHigh, swingLow, rng, rangePips, mktCond, peakBull, peakBear, upPct, downPct, rsi: Number(rsi.toFixed(1)), biasDir: isSellBias ? 'BEAR' : 'BULL', fib0, f236, f382, f50, f618, f764, f100, fibPos, slPrice, cog, bullTrig, bearTrig };
  lastChartHackerState[sym] = state;

  if (sym.toUpperCase() === el('inpScanSymbol').value.trim().toUpperCase()) {
    el('hudChLine1').textContent = `Condition: ${mktCond} | Range: ${rangePips} Pips | RSI(14): ${state.rsi}`;
    el('hudChLine2').textContent = `Trend Bias: ${upPct}% UP / ${downPct}% DOWN | Peak: B ${peakBull} | S ${peakBear}`;
    el('hudFibLine').textContent = `Fib: 23.6%:${f236} | 38.2%:${f382} | 50%:${f50} | 100%:${f100}`;
    el('cdTitle').textContent = `BEAST ChartHacker Pro (${sym} ${tf})`;
    el('cdRange').textContent = `Market Range = ${rangePips} Pips`;
    el('cdCond').textContent = `Market Condition : ${mktCond}`;
    el('cdPeak').textContent = `PeakBuySell : Bull ${peakBull} | Bear ${peakBear}`;
    el('cdBias').textContent = `Trend Bias : ${upPct}% UP / ${downPct}% DOWN`;
    el('cdRsi').textContent = `RSI(14) : ${state.rsi}`;
  }
  return { status: 'OK', state };
}

async function processPairChartHacker(rawSym) {
  const sym = resolveBrokerSymbol(rawSym), tf = el('selBotTf').value, dec = getDecimals(sym);
  let bars = []; try { bars = await fetchOhlcBars(sym, tf, 220); } catch (e) { el('hudLastCheck').textContent = `Status: ${sym} (${tf}) feed unavailable`; return; }
  const res = evaluateChartHackerPro(sym, tf, bars, dec); if (res.status !== 'OK') return;
  const st = res.state, symTrades = mtPositionsCache.filter(p => String(p.symbol).toUpperCase() === sym.toUpperCase()), maxO = Math.max(1, parseInt(el('inpMaxOrders').value, 10) || 4);
  if (beastState !== 'RUNNING') { el('hudLastCheck').textContent = `Status: PAUSED (${sym})`; el('cdStat').textContent = 'Status : PAUSED'; return; }
  if (!mtConnected || !taAccountId) { const ok = el('inpTaKey').value.trim() ? await connectTickerAll(true) : false; if (!ok) { el('hudLastCheck').textContent = `Status: Connect MetaTrader to trade ${sym}`; return; } }
  const curBarTime = bars[bars.length - 1].time, minGap = Math.max(1, parseInt(el('inpMinSignalBars').value, 10) || 8) * (TF_SECONDS[tf] || 900), side = st.biasDir === 'BULL' ? 'BUY' : 'SELL';
  if ((tradeDir === 'BUY_ONLY' && side !== 'BUY') || (tradeDir === 'SELL_ONLY' && side !== 'SELL')) { el('hudLastCheck').textContent = `Status: ${sym} ${side} blocked by ${tradeDir}`; return; }

  const fp = st.fibPos, in236Zone = fp >= 0.14 && fp <= 0.36, in382Zone = fp >= 0.37 && fp <= 0.45;
  const has236 = symTrades.some(t => String(t.comment || '').includes('23.6')), has382 = symTrades.some(t => String(t.comment || '').includes('38.2'));
  const totalFloat = symTrades.reduce((s, p) => s + Number(p.profit || 0), 0);

  if (el('selBasketMode').value === 'FIB_SCALE' && symTrades.length > 0 && symTrades.length <= 2 && maxO >= 4 && has236 && !has382 && in382Zone && totalFloat > 0) {
    const openSide = String(symTrades[0].side || symTrades[0].type || '').toUpperCase().includes('BUY') ? 'BUY' : 'SELL';
    if (openSide === side) {
      const lot = Math.max(0.01, parseFloat(el('inpInitLot').value) || 0.01);
      await placeTwoFibOrders(side, lot, sym, st.slPrice, st.f50, st.f100, 'CH 38.2');
      el('hudLastCheck').textContent = `Status: 🔥 ADDED 2 ORDERS @ 38.2% on ${sym}!`; el('cdStat').textContent = 'Status : 38.2% SCALE-IN';
      speakText(`Eric, ${sym} moved nicely in trend to 38.2 Fibonacci in profit. Beast added 2 more ${side} orders targeting 50 and 100 percent.`, true); return;
    }
  }
  if (symTrades.length > 0) { el('hudLastCheck').textContent = `Status: ${sym} ${symTrades.length}/${maxO} open (Fib ${(fp*100).toFixed(1)}% • P/L $${totalFloat.toFixed(2)})`; el('cdStat').textContent = `Status : ${symTrades.length} OPEN`; return; }

  const trigOk = side === 'BUY' ? st.bullTrig : st.bearTrig, barReady = (curBarTime - (lastSignalBarMap[sym] || 0)) >= minGap;
  if (trigOk && barReady && in236Zone) {
    lastSignalBarMap[sym] = curBarTime; const lot = Math.max(0.01, parseFloat(el('inpInitLot').value) || 0.01);
    await placeTwoFibOrders(side, lot, sym, st.slPrice, st.f50, st.f100, 'CH 23.6');
    renderSignal({ symbol: sym, timeframe: tf, signal: side, win_probability: 80, summary: `ChartHacker Pro ${side}: Opened 2 orders at 23.6% (${st.f236}) -> TP1 50% (${st.f50}) & TP2 100% (${st.f100}). Add-on armed at 38.2% (${st.f382}).`, entry_price: st.f236, stop_loss: st.slPrice, tp1: st.f50, tp2: st.f382, tp3: st.f100 }, false);
    el('hudLastCheck').textContent = `Status: 🔥 2 ORDERS OPENED @ 23.6% on ${sym}!`; el('cdStat').textContent = 'Status : 23.6% ENTRY';
    speakText(`Eric, Beast opened 2 ${side} orders at 23.6 Fibonacci on ${sym}, targeting 50 percent at ${st.f50} and 100 percent at ${st.f100}.`, true); return;
  }
  el('hudLastCheck').textContent = `Status: WAIT (${sym} ${tf} ${side} • Now ${(fp*100).toFixed(1)}% • 23.6%:${st.f236})`; el('cdStat').textContent = 'Status : WAIT FOR SETUP';
}

async function runBotEngine() {
  if (cycleRunning || (beastState !== 'RUNNING' && beastState !== 'PAUSED')) return;
  cycleRunning = true; lastCycleAt = Date.now();
  try { if (mtConnected && taAccountId) await refreshMtAccount(); if (beastState === 'STOPPED') return; const isMulti = el('chkMultiPair').checked, list = isMulti ? checkedPairs : [el('inpHomePair').value.trim()]; for (const pair of list) { if (beastState === 'STOPPED') break; await processPairChartHacker(pair); } }
  catch (e) { logBeast(`Engine err: ${e.message}`); } finally { cycleRunning = false; }
}

function initLiveChart() {
  if (lwChart || typeof LightweightCharts === 'undefined') return;
  lwChart = LightweightCharts.createChart(el('liveChartBox'), { width: el('liveChartBox').clientWidth || 340, height: 310, layout: { background: { color: '#000000' }, textColor: '#94a3b8' }, grid: { vertLines: { color: 'rgba(255,255,255,0.05)' }, horzLines: { color: 'rgba(255,255,255,0.05)' } }, timeScale: { timeVisible: true, secondsVisible: false }, rightPriceScale: { borderColor: 'rgba(255,255,255,0.12)' } });
  candleSeries = lwChart.addCandlestickSeries({ upColor: '#4ade80', downColor: '#ef4444', borderUpColor: '#4ade80', borderDownColor: '#ef4444', wickUpColor: '#4ade80', wickDownColor: '#ef4444' });
  cogSeries.mid = lwChart.addLineSeries({ color: '#e2e8f0', lineWidth: 1, lineStyle: 2, priceLineVisible: false, lastValueVisible: false });
  cogSeries.cyU = lwChart.addLineSeries({ color: '#06b6d4', lineWidth: 1, priceLineVisible: false, lastValueVisible: false });
  cogSeries.cyL = lwChart.addLineSeries({ color: '#06b6d4', lineWidth: 1, priceLineVisible: false, lastValueVisible: false });
  cogSeries.blU = lwChart.addLineSeries({ color: '#3b82f6', lineWidth: 1.5, priceLineVisible: false, lastValueVisible: false });
  cogSeries.blL = lwChart.addLineSeries({ color: '#3b82f6', lineWidth: 1.5, priceLineVisible: false, lastValueVisible: false });
  cogSeries.rdU = lwChart.addLineSeries({ color: '#ef4444', lineWidth: 1.5, priceLineVisible: false, lastValueVisible: false });
  cogSeries.rdL = lwChart.addLineSeries({ color: '#ef4444', lineWidth: 1.5, priceLineVisible: false, lastValueVisible: false });
  lwChart.timeScale().subscribeVisibleTimeRangeChange(() => requestAnimationFrame(drawChartOverlay));
}

function drawChartOverlay() {
  const cvs = el('chBoxCanvas'); if (!cvs || !lwChart || !candleSeries) return;
  const box = el('liveChartBox'), sym = el('inpScanSymbol').value.trim(), ch = lastChartHackerState[sym];
  cvs.width = box.clientWidth; cvs.height = box.clientHeight;
  const ctx = cvs.getContext('2d'); ctx.clearRect(0, 0, cvs.width, cvs.height);
  if (!ch) return;
  const ySupTop = candleSeries.priceToCoordinate(ch.swingHigh), ySupBot = candleSeries.priceToCoordinate(ch.swingHigh - 0.14 * ch.rng);
  const yDemTop = candleSeries.priceToCoordinate(ch.swingLow + 0.14 * ch.rng), yDemBot = candleSeries.priceToCoordinate(ch.swingLow);
  if (ySupTop !== null && ySupBot !== null) { ctx.fillStyle = 'rgba(239, 68, 68, 0.16)'; ctx.fillRect(0, ySupTop, cvs.width - 55, Math.max(4, ySupBot - ySupTop)); ctx.strokeStyle = 'rgba(239,68,68,0.45)'; ctx.strokeRect(0, ySupTop, cvs.width - 55, Math.max(4, ySupBot - ySupTop)); }
  if (yDemTop !== null && yDemBot !== null) { ctx.fillStyle = 'rgba(34, 197, 94, 0.16)'; ctx.fillRect(0, yDemTop, cvs.width - 55, Math.max(4, yDemBot - yDemTop)); ctx.strokeStyle = 'rgba(34,197,94,0.45)'; ctx.strokeRect(0, yDemTop, cvs.width - 55, Math.max(4, yDemBot - yDemTop)); }
  if (ch.cog && ch.cog.mid.length > 2) {
    const ts = lwChart.timeScale(), fillBand = (m1, m2, col) => {
      const pts1 = [], pts2 = [];
      for (const p of ch.cog.mid) {
        const x = ts.timeToCoordinate(p.time), y1 = candleSeries.priceToCoordinate(p.value + m1 * ch.cog.sd), y2 = candleSeries.priceToCoordinate(p.value + m2 * ch.cog.sd);
        if (x !== null && y1 !== null && y2 !== null) { pts1.push([x, y1]); pts2.push([x, y2]); }
      }
      if (pts1.length < 2) return;
      ctx.beginPath(); ctx.moveTo(pts1[0][0], pts1[0][1]);
      for (let i = 1; i < pts1.length; i++) ctx.lineTo(pts1[i][0], pts1[i][1]);
      for (let i = pts2.length - 1; i >= 0; i--) ctx.lineTo(pts2[i][0], pts2[i][1]);
      ctx.closePath(); ctx.fillStyle = col; ctx.fill();
    };
    fillBand(1.30, 1.85, 'rgba(239,68,68,0.14)'); fillBand(0.85, 1.30, 'rgba(59,130,246,0.14)');
    fillBand(-1.30, -0.85, 'rgba(59,130,246,0.14)'); fillBand(-1.85, -1.30, 'rgba(239,68,68,0.14)');
  }
}

function buildChartHackerMarkers(bars) {
  const markers = [], atr = calcAtr(bars, 14) || 1e-6, e5 = buildEmaSeries(bars, 5), e13 = buildEmaSeries(bars, 13);
  let lastSigI = -99;
  for (let i = 20; i < bars.length - 1; i++) {
    const c = bars[i], p = bars[i - 1], body = Math.abs(c.close - c.open);
    const bullEng = c.close > c.open && p.close < p.open && c.close >= p.open && c.open <= p.close;
    const bearEng = c.close < c.open && p.close > p.open && c.close <= p.open && c.open >= p.close;
    const bullCross = e5[i].value > e13[i].value && e5[i - 1].value <= e13[i - 1].value;
    const bearCross = e5[i].value < e13[i].value && e5[i - 1].value >= e13[i - 1].value;
    const bullHar = c.close > c.open && p.close < p.open && body < Math.abs(p.close - p.open) && c.open >= p.close && c.close <= p.open;
    const bearHar = c.close < c.open && p.close > p.open && body < Math.abs(p.close - p.open) && c.open <= p.close && c.close >= prevOpenFix(p);
    if (i - lastSigI >= 8 && body >= 0.22 * atr) {
      if (bullEng || bullCross || bullHar) { lastSigI = i; markers.push({ time: c.time, position: 'belowBar', color: '#22d3ee', shape: 'arrowUp', text: bullEng ? 'Bull Engulf' : bullCross ? 'Buy Trend' : 'Bull Harami' }); }
      else if (bearEng || bearCross || bearHar) { lastSigI = i; markers.push({ time: c.time, position: 'aboveBar', color: '#facc15', shape: 'arrowDown', text: bearEng ? 'Bear Engulf' : bearCross ? 'Sell Trend' : 'Bear Harami' }); }
    }
    const win = bars.slice(Math.max(0, i - 10), Math.min(bars.length, i + 11));
    if (c.high >= Math.max(...win.map(x => x.high))) markers.push({ time: c.time, position: 'aboveBar', color: '#ef4444', shape: 'circle', text: '' });
    else if (c.low <= Math.min(...win.map(x => x.low))) markers.push({ time: c.time, position: 'belowBar', color: '#22c55e', shape: 'circle', text: '' });
  }
  return markers.sort((a, b) => a.time - b.time);
}
function prevOpenFix(p) { return p.open; }

async function fetchOhlcBars(sym, tf, limit = 220) {
  if (mtConnected && taAccountId) {
    try {
      const hrs = ({ M1:12, M5:24, M15:48, M30:96, H1:240, H4:720, D1:2400 })[tf] || 48, cd = await taFetch(`/v1/accounts/${encodeURIComponent(taAccountId)}/candles?symbol=${encodeURIComponent(sym)}&timeframe=${encodeURIComponent(tf)}&hours=${hrs}`), raw = Array.isArray(cd) ? cd : (cd.candles || cd.bars || cd.data || []), m = new Map();
      for (const b of raw) { const tv = b.time ?? b.openTime ?? b.t ?? b.timestamp; let t = typeof tv === 'number' ? (tv > 1e12 ? Math.floor(tv / 1000) : tv) : Math.floor(Date.parse(tv) / 1000); if (!isNaN(t)) m.set(t, { time: t, open: Number(b.open ?? b.o), high: Number(b.high ?? b.h), low: Number(b.low ?? b.l), close: Number(b.close ?? b.c) }); }
      const arr = Array.from(m.values()).sort((a, b) => a.time - b.time); if (arr.length) return arr;
    } catch (e) {}
  }
  const clean = sym.replace(/(m|c)$/i, '').toUpperCase();
  if (DERIV_MAP[clean] || clean.includes('VOLATILITY')) {
    const dSym = DERIV_MAP[clean] || (clean.includes('100') ? 'R_100' : 'R_75');
    return await new Promise((res, rej) => { const ws = new WebSocket('wss://ws.derivws.com/websockets/v3?app_id=1089'), to = setTimeout(() => { try { ws.close(); } catch (e) {} rej(new Error('Deriv timeout')); }, 7000); ws.onopen = () => ws.send(JSON.stringify({ ticks_history: dSym, adjust_start_time: 1, count: limit, end: 'latest', granularity: TF_SECONDS[tf] || 900, style: 'candles' })); ws.onmessage = (evt) => { clearTimeout(to); try { const d = JSON.parse(evt.data); ws.close(); if (d.error) return rej(new Error(d.error.message)); res((d.candles || []).map(c => ({ time: Number(c.epoch), open: Number(c.open), high: Number(c.high), low: Number(c.low), close: Number(c.close) })).sort((a, b) => a.time - b.time)); } catch (e) { rej(e); } }; ws.onerror = () => { clearTimeout(to); rej(new Error('Deriv WS err')); }; });
  }
  const apiTf = TF_API[tf] || '15m';
  for (const al of (clean === 'USTEC' ? ['USTEC','NAS100','US100'] : clean === 'DE30' ? ['DE30','GER40'] : [clean])) {
    try { const r = await fetch(`https://biquote.io/api/${encodeURIComponent(al)}/ohlc?interval=${apiTf}&limit=${limit}`); if (r.ok) { const d = await r.json(), m = new Map(); for (const b of (d.bars || [])) { const t = Math.floor(Date.parse(b.openTime) / 1000); if (!isNaN(t)) m.set(t, { time: t, open: Number(b.open), high: Number(b.high), low: Number(b.low), close: Number(b.close) }); } const arr = Array.from(m.values()).sort((a, b) => a.time - b.time); if (arr.length) return arr; } } catch (e) {}
  }
  if (clean === 'BTCUSD' || clean === 'ETHUSD' || clean === 'SOLUSD' || clean === 'XRPUSD') { const r = await fetch(`https://api.binance.com/api/v3/klines?symbol=${clean.replace('USD','USDT')}&interval=${apiTf}&limit=${limit}`); if (r.ok) return (await r.json()).map(x => ({ time: Math.floor(x[0] / 1000), open: Number(x[1]), high: Number(x[2]), low: Number(x[3]), close: Number(x[4]) })); }
  throw new Error(`Feed unavailable for ${sym}`);
}
async function loadLiveChart(customSym = null) {
  const sym = customSym || el('inpScanSymbol').value.trim(), tf = el('selScanTf').value; if (!customSym && !isBooting) saveAll();
  el('lblLiveErr').classList.add('hidden'); el('lblChartTitle').textContent = `${sym} • ${tf} • ChartHacker Pro`; el('lblChartPrice').textContent = 'Loading...';
  try {
    liveBarsCache = await fetchOhlcBars(sym, tf, 220); if (!lwChart) initLiveChart();
    const dec = getDecimals(sym); candleSeries.applyOptions({ priceFormat: { type: 'price', precision: dec, minMove: Math.pow(10, -dec) } }); candleSeries.setData(liveBarsCache);
    const cog = fitPolynomialCOG(liveBarsCache, parseInt(el('inpCogLen').value, 10) || 140, parseInt(el('inpCogDeg').value, 10) || 3);
    cogSeries.mid.setData(cog.mid); cogSeries.cyU.setData(cog.mid.map(p => ({ time: p.time, value: p.value + 0.85 * cog.sd }))); cogSeries.cyL.setData(cog.mid.map(p => ({ time: p.time, value: p.value - 0.85 * cog.sd })));
    cogSeries.blU.setData(cog.mid.map(p => ({ time: p.time, value: p.value + 1.30 * cog.sd }))); cogSeries.blL.setData(cog.mid.map(p => ({ time: p.time, value: p.value - 1.30 * cog.sd })));
    cogSeries.rdU.setData(cog.mid.map(p => ({ time: p.time, value: p.value + 1.85 * cog.sd }))); cogSeries.rdL.setData(cog.mid.map(p => ({ time: p.time, value: p.value - 1.85 * cog.sd })));
    candleSeries.setMarkers(buildChartHackerMarkers(liveBarsCache));
    evaluateChartHackerPro(sym, tf, liveBarsCache, dec); lwChart.timeScale().fitContent();
    el('lblChartPrice').textContent = liveBarsCache[liveBarsCache.length - 1].close.toFixed(dec);
    drawTradeLinesAndCapture(sym); requestAnimationFrame(drawChartOverlay);
  } catch (e) { liveBarsCache = []; el('lblChartPrice').textContent = 'Offline'; el('lblLiveErr').textContent = e.message; el('lblLiveErr').classList.remove('hidden'); }
}
function drawTradeLinesAndCapture(targetSym = null) {
  if (!candleSeries) return; priceLines.forEach(l => candleSeries.removePriceLine(l)); priceLines = [];
  const rawSym = targetSym || el('inpScanSymbol').value.trim(), sym = rawSym.toUpperCase(), ch = lastChartHackerState[rawSym];
  if (ch) {
    priceLines.push(
      candleSeries.createPriceLine({ price: ch.fib0, color: '#ef4444', lineWidth: 1, lineStyle: 2, title: '0%' }),
      candleSeries.createPriceLine({ price: ch.f236, color: '#f97316', lineWidth: 2, lineStyle: 0, title: '23.6% ENTRY' }),
      candleSeries.createPriceLine({ price: ch.f382, color: '#fbbf24', lineWidth: 1, lineStyle: 2, title: '38.2% ADD 2' }),
      candleSeries.createPriceLine({ price: ch.f50,  color: '#34d399', lineWidth: 1, lineStyle: 2, title: '50% TP1' }),
      candleSeries.createPriceLine({ price: ch.f618, color: '#64748b', lineWidth: 1, lineStyle: 3, title: '61.8%' }),
      candleSeries.createPriceLine({ price: ch.f764, color: '#64748b', lineWidth: 1, lineStyle: 3, title: '76.4%' }),
      candleSeries.createPriceLine({ price: ch.f100, color: '#22c55e', lineWidth: 2, lineStyle: 0, title: '100% TP2' })
    );
  }
  mtPositionsCache.filter(p => String(p.symbol).toUpperCase() === sym).forEach(p => { const isB = String(p.side || p.type || '').toUpperCase().includes('BUY'); if (p.openPrice) priceLines.push(candleSeries.createPriceLine({ price: Number(p.openPrice), color: isB ? '#38bdf8' : '#f43f5e', lineWidth: 2, lineStyle: 0, title: `${isB ? 'BUY' : 'SELL'} ${p.volume}` })); });
  setTimeout(captureTradeScreenshot, 180);
}
function captureTradeScreenshot() {
  if (!lwChart) return;
  try {
    drawChartOverlay();
    const base = lwChart.takeScreenshot(), ov = el('chBoxCanvas'), out = document.createElement('canvas');
    out.width = base.width; out.height = base.height;
    const ctx = out.getContext('2d'); ctx.drawImage(base, 0, 0); if (ov) ctx.drawImage(ov, 0, 0, base.width, base.height);
    el('tradeScreenshotImg').src = out.toDataURL('image/png'); el('tradeScreenshotImg').classList.remove('hidden'); el('lblNoShot').classList.add('hidden');
    el('lblShotTime').textContent = `Updated ${getSastInfo().timeStr} SAST • ${mtPositionsCache.length} open trade(s)`;
  } catch (e) {}
}
function downloadTradeScreenshot() { const src = el('tradeScreenshotImg').src; if (!src || el('tradeScreenshotImg').classList.contains('hidden')) return showToast('Snap a chart first'); const a = document.createElement('a'); a.href = src; a.download = `beast-trades-${Date.now()}.png`; a.click(); }

async function callGemini(primary, key, sys, contents, jsonMode = true) {
  const cleanP = /^gemini-(1\.|2\.0|2\.5)/i.test(primary) ? '' : primary, cands = [...new Set([cleanP, 'gemini-3.5-flash-lite', 'gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3.5-flash'].filter(Boolean))];
  let lastErr = null;
  for (const m of cands) {
    const cfg = { temperature: 0.2, maxOutputTokens: 2048 }; if (jsonMode) cfg.responseMimeType = 'application/json';
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(m)}:generateContent?key=${encodeURIComponent(key)}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ systemInstruction: { parts: [{ text: sys }] }, contents, generationConfig: cfg }) });
    const d = await r.json(); if (!d.error) return d.candidates?.[0]?.content?.parts?.[0]?.text || '';
    lastErr = d.error.message || 'Error'; if (/api key|api_key_invalid|permission_denied/i.test(lastErr)) throw new Error(lastErr);
    if (d.error.code !== 404 && d.error.code !== 429 && d.error.code !== 503 && !/high demand|overloaded|quota|rate|429|503|404|not found|not supported|no longer available|deprecated|unavailable/i.test(lastErr)) throw new Error(lastErr);
  }
  throw new Error(lastErr || 'Gemini Busy');
}
async function testGeminiConnection() { const k = el('inpGeminiKey').value.trim(), b = el('lblGeminiStatus'); if (!k) return showToast('Paste Gemini API Key first'); b.classList.remove('hidden'); b.textContent = 'Testing...'; try { const t = await callGemini(el('inpGeminiModel').value.trim(), k, 'Reply OK', [{ role: 'user', parts: [{ text: 'OK' }] }], false); b.className = 'text-[11px] p-2 rounded-lg bg-emerald-950/50 text-emerald-300'; b.textContent = `✅ Connected! (${t.trim().slice(0, 20)})`; } catch (e) { b.className = 'text-[11px] p-2 rounded-lg bg-rose-950/50 text-rose-300'; b.textContent = `❌ ${e.message}`; } }
async function scanLiveChartWithAI(manual = false) {
  saveCustomStrategy(true); if (!liveBarsCache.length) await loadLiveChart(); if (!liveBarsCache.length) return null;
  const sym = el('inpScanSymbol').value.trim(), tf = el('selScanTf').value, dec = getDecimals(sym), chRes = evaluateChartHackerPro(sym, tf, liveBarsCache, dec), st = chRes.state || {}, sideLocal = st.biasDir === 'BULL' ? 'BUY' : 'SELL', localReady = (sideLocal === 'BUY' ? st.bullTrig : st.bearTrig) && st.fibPos >= 0.14 && st.fibPos <= 0.43;
  const localSig = { symbol: sym, timeframe: tf, signal: localReady ? sideLocal : 'NO TRADE', win_probability: localReady ? 80 : 40, summary: `ChartHacker Pro ${sym} ${tf}: Trend Bias ${st.upPct}% UP / ${st.downPct}% DOWN, RSI ${st.rsi}. At 23.6% (${st.f236}) open 2 orders -> TP1 50% (${st.f50}) & TP2 100% (${st.f100}). At 38.2% (${st.f382}) add 2 orders if moving in profit.`, entry_price: st.f236, stop_loss: st.slPrice, tp1: st.f50, tp2: st.f382, tp3: st.f100 };
  const key = el('inpGeminiKey').value.trim(); if (!key) { renderSignal(localSig, true); speakCurrentSignalReport(); return localSig; }
  if (manual) el('btnScanLiveNow').textContent = 'Scanning...';
  try {
    const ctx = el('txtRobotContext').value.trim() || DEFAULT_CONTEXT, strat = el('txtCustomStrategy').value.trim() || DEFAULT_STRAT, parts = [{ text: `Analyze LIVE ${sym} on ${tf} using ChartHacker Pro telemetry: ${JSON.stringify(st)}. Last 50 candles: ${liveBarsCache.slice(-50).map(b => `[O:${b.open},H:${b.high},L:${b.low},C:${b.close}]`).join(' ')}. Return entry_price=23.6%, stop_loss=beyond 0%, tp1=50%, tp2=38.2%, tp3=100%. Strict JSON.` }];
    if (lwChart) { try { parts.push({ inline_data: { mime_type: 'image/png', data: lwChart.takeScreenshot().toDataURL('image/png').split(',')[1] } }); } catch (e) {} }
    const raw = await callGemini(el('inpGeminiModel').value.trim(), key, `${ctx}\n\n${strat}\n\n${JSON_SCHEMA}`, [{ role: 'user', parts }], true), m = raw.match(/\{[\s\S]*\}/), p = m ? JSON.parse(m[0]) : localSig;
    renderSignal(p, true); speakCurrentSignalReport(); return p;
  } catch (e) { renderSignal(localSig, true); speakCurrentSignalReport(); return localSig; } finally { if (manual) el('btnScanLiveNow').textContent = '⚡ Scan With ChartHacker'; }
}
function renderSignal(s, go = false) {
  lastSignal = s; safeSetLS('pv_ict_scan', JSON.stringify(s)); const sig = String(s.signal || 'NO TRADE').toUpperCase();
  el('sigPairTf').textContent = `${s.symbol || el('inpScanSymbol').value} — ${s.timeframe || el('selScanTf').value}`;
  el('sigBadge').textContent = sig; el('sigBadge').className = 'px-3 py-1 rounded-full text-xs font-extrabold ' + (sig === 'BUY' ? 'bg-emerald-500/20 text-emerald-300' : sig === 'SELL' ? 'bg-rose-500/20 text-rose-300' : 'bg-amber-500/20 text-amber-300');
  el('sigSummary').textContent = s.summary || '—'; el('sigEntry').value = s.entry_price ?? ''; el('sigSL').value = s.stop_loss ?? ''; el('sigTP').value = s.tp1 ?? s.take_profit ?? '';
  el('sigTp23').textContent = (s.tp2 || s.tp3) ? `${s.tp2 || '—'} / ${s.tp3 || '—'}` : '—';
  if (s.skip_warning && String(s.skip_warning).trim()) { el('sigWarnBox').textContent = `⚠️ ${s.skip_warning}`; el('sigWarnBox').classList.remove('hidden'); } else el('sigWarnBox').classList.add('hidden');
  drawTradeLinesAndCapture(); if (go) switchPage('trades');
}
async function executeManualSignalOrder() {
  const sym = resolveBrokerSymbol(el('inpScanSymbol').value.trim()), sig = el('sigBadge').textContent; if (sig !== 'BUY' && sig !== 'SELL') return showToast('Need a BUY or SELL signal first');
  try { const lot = Math.max(0.01, parseFloat(el('inpInitLot').value) || 0.01), tp1 = Number(el('sigTP').value) || null, tp2 = Number(lastSignal?.tp3) || tp1; await placeTwoFibOrders(sig, lot, sym, Number(el('sigSL').value) || null, tp1, tp2, 'Manual 23.6'); speakText(`Eric, opened 2 ${sig} orders on ${sym} with TP at 50 and 100 percent.`, true); } catch (e) { alert('Trade Error: ' + e.message); }
}

function openAiModal() { el('aiModal').classList.remove('hidden'); }
function appendChat(role, text) { const box = el('chatMessages'), div = document.createElement('div'); div.className = role === 'user' ? 'ml-8 p-3 rounded-2xl bg-amber-500 text-slate-950 font-semibold' : 'mr-4 p-3 rounded-2xl bg-white/5 border border-white/10 text-slate-200 whitespace-pre-line'; div.innerHTML = role === 'user' ? text : `<strong class="text-amber-400 block mb-1">Beast</strong>${text}`; box.appendChild(div); box.scrollTop = box.scrollHeight; }
async function sendChatMessage(q) {
  const text = (q || el('inpChat').value).trim(); if (!text) return; const key = el('inpGeminiKey').value.trim(); if (!key) return showToast('Add Gemini Key on Scanner page');
  el('inpChat').value = ''; appendChat('user', text); chatHistory.push({ role: 'user', parts: [{ text }] });
  const s = getSastInfo(), ctx = el('txtRobotContext').value.trim() || DEFAULT_CONTEXT, strat = el('txtCustomStrategy').value.trim() || DEFAULT_STRAT;
  const sys = `Your name is Beast, Eric's intelligent trading partner. Answer EVERYTHING Eric asks clearly, honestly, and naturally in 3-6 sentences.\nLive State: ${beastState} on ${el('selBotTf').value}.\nChartHacker Data: ${JSON.stringify(lastChartHackerState)}.\nMT5: Balance $${mtBalance.toFixed(2)}, Equity $${mtEquity.toFixed(2)}, Peak $${peakEquity.toFixed(2)}, Positions: ${JSON.stringify(mtPositionsCache)}.\nSAST: ${s.timeStr} (${s.session}).\nStrategy: ${ctx}\n${strat}\nLast Scan: ${JSON.stringify(lastSignal)}.`;
  try { const r = await callGemini(el('inpGeminiModel').value.trim(), key, sys, chatHistory.slice(-10), false); chatHistory.push({ role: 'model', parts: [{ text: r }] }); appendChat('model', r); speakText(r, true); } catch (e) { appendChat('model', 'Error: ' + e.message); }
}
el('inpChat').addEventListener('keydown', (e) => { if (e.key === 'Enter') sendChatMessage(); });
(function setupMic() { const SR = window.SpeechRecognition || window.webkitSpeechRecognition; el('btnMic').addEventListener('click', () => { if (!SR) return showToast('Use Chrome for voice mic'); if (isListening && recognition) { recognition.stop(); return; } stopSpeaking(); recognition = new SR(); recognition.lang = 'en-US'; recognition.onstart = () => { isListening = true; el('micStatus').classList.remove('hidden'); el('btnMic').classList.add('bg-amber-500', 'text-slate-950'); }; recognition.onresult = (e) => { const t = e.results?.[0]?.[0]?.transcript; if (t) sendChatMessage(t); }; recognition.onerror = recognition.onend = () => { isListening = false; el('micStatus').classList.add('hidden'); el('btnMic').classList.remove('bg-amber-500', 'text-slate-950'); }; recognition.start(); }); })();

el('fileInput1').addEventListener('change', (e) => { const f = e.target.files[0]; if (!f) return; const r = new FileReader(); r.onload = (ev) => { uploadedPhotoB64 = ev.target.result.split(',')[1]; el('photoPreview1').src = ev.target.result; el('photoPreview1').classList.remove('hidden'); el('photoPrompt1').classList.add('hidden'); el('btnScanPhoto').disabled = false; }; r.readAsDataURL(f); });
async function scanUploadedPhoto() {
  const key = el('inpGeminiKey').value.trim(); if (!key || !uploadedPhotoB64) return showToast('Add Gemini Key & photo first');
  saveCustomStrategy(true); el('btnScanPhoto').textContent = 'Analyzing...';
  try { const ctx = el('txtRobotContext').value.trim() || DEFAULT_CONTEXT, strat = el('txtCustomStrategy').value.trim() || DEFAULT_STRAT, raw = await callGemini(el('inpGeminiModel').value.trim(), key, `${ctx}\n\nSTRICT SCANNER STRATEGY:\n${strat}\n\n${JSON_SCHEMA}`, [{ role: 'user', parts: [{ text: `Analyze this ${el('selScanTf').value} chart screenshot using ChartHacker Pro + Fib (entry_price=23.6%, stop_loss=beyond 0%, tp1=50%, tp2=38.2%, tp3=100%). Strict JSON.` }, { inline_data: { mime_type: 'image/png', data: uploadedPhotoB64 } }] }], true), m = raw.match(/\{[\s\S]*\}/); if (!m) throw new Error('Invalid AI JSON'); renderSignal(JSON.parse(m[0]), true); speakCurrentSignalReport(); } catch (e) { alert('Photo Scan Error: ' + e.message); } finally { el('btnScanPhoto').textContent = 'Analyze With ChartHacker Strategy'; }
}
function setScannerTabMode(m) { el('liveScannerBox').classList.toggle('hidden', m !== 'live'); el('photoScannerBox').classList.toggle('hidden', m !== 'photo'); el('btnScanModeLive').className = m === 'live' ? 'py-2 rounded-xl text-xs font-bold bg-amber-500 text-slate-950' : 'py-2 rounded-xl text-xs font-bold text-slate-300'; el('btnScanModePhoto').className = m === 'photo' ? 'py-2 rounded-xl text-xs font-bold bg-amber-500 text-slate-950' : 'py-2 rounded-xl text-xs font-bold text-slate-300'; }
function updateCharCounters() { el('lblContextCount').textContent = `${el('txtRobotContext').value.length}/1000`; el('lblStratCount').textContent = `${el('txtCustomStrategy').value.length}/2000`; }
function saveCustomStrategy(silent = false) { updateCharCounters(); const ctx = el('txtRobotContext').value, st = el('txtCustomStrategy').value; safeSetLS('beast_ch_context', ctx); safeSetLS('beast_ch_strategy', st); idbSet('beast_ch_context', ctx); idbSet('beast_ch_strategy', st); if (!silent) showToast('✅ ChartHacker AI Settings Saved!'); }
function resetCustomStrategy() { el('txtRobotContext').value = DEFAULT_CONTEXT; el('txtCustomStrategy').value = DEFAULT_STRAT; saveCustomStrategy(false); }

el('inpWallpaperUpload').addEventListener('change', (e) => { const f = e.target.files[0]; if (!f) return; const r = new FileReader(); r.onload = (ev) => { const img = new Image(); img.onload = () => { const s = Math.min(1, 720 / img.width), c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); const comp = c.toDataURL('image/jpeg', 0.75); safeSetLS('beast_wallpaper', comp); idbSet('beast_wallpaper', comp); el('customWallpaperImg').src = comp; el('customWallpaperImg').classList.remove('hidden'); el('defaultBeastSvg').classList.add('hidden'); el('btnResetWallpaper').classList.remove('hidden'); showToast('Wallpaper Saved!'); }; img.src = ev.target.result; }; r.readAsDataURL(f); });
function resetWallpaper() { localStorage.removeItem('beast_wallpaper'); idbSet('beast_wallpaper', null); el('customWallpaperImg').classList.add('hidden'); el('defaultBeastSvg').classList.remove('hidden'); el('btnResetWallpaper').classList.add('hidden'); }

function updateRiskSummary() { const lot = Math.max(0.01, parseFloat(el('inpInitLot').value) || 0.01), maxO = Math.max(1, parseInt(el('inpMaxOrders').value, 10) || 4), eqS = el('inpEqStopPct').value; el('simSummary').innerHTML = `2 Orders @ <strong>23.6%</strong> (TP 50% &amp; 100%) + 2 Add-On @ <strong>38.2%</strong> (TP 50% &amp; 100%) • Lot: <strong>${lot.toFixed(2)}</strong> • Max: <strong>${maxO}</strong> • Eq Stop: <strong class="text-rose-400">${eqS}%</strong>`; if (!isBooting) { saveAll(); updateModeLabels(); } }

const FIELD_IDS = ['inpRelayUrl','inpTaKey','selPlatform','inpMtServer','inpMtLogin','inpMtPassword','inpHomePair','inpScanSymbol','selScanTf','selBotTf','inpGeminiKey','inpGeminiModel','inpInitLot','inpMaxOrders','inpCogLen','inpCogDeg','inpFibLen','inpEmaFast','inpEmaSlow','inpMeanEma','inpStretch','inpEqStopPct','inpMinSignalBars','selVoiceInterval','selBasketMode'];
function collectFieldsObj() { const d = {}; FIELD_IDS.forEach(id => { if (el(id)) d[id] = el(id).value; }); d.chkMultiPair = el('chkMultiPair').checked; d.chkBandTouch = el('chkBandTouch').checked; d.chkCenterPull = el('chkCenterPull').checked; d.chkAutoBe = el('chkAutoBe').checked; d.tradeDir = tradeDir; d.checkedPairs = checkedPairs; d.txtRobotContext = el('txtRobotContext').value; d.txtCustomStrategy = el('txtCustomStrategy').value; return d; }
function saveAll() { if (isBooting) return; const d = collectFieldsObj(), ok = safeSetLS('beast_v12_cfg', JSON.stringify(d)); safeSetLS('beast_saved_relay', d.inpRelayUrl || ''); safeSetLS('beast_saved_takey', d.inpTaKey || ''); safeSetLS('beast_saved_login', d.inpMtLogin || ''); safeSetLS('beast_saved_pass', d.inpMtPassword || ''); safeSetLS('beast_saved_server', d.inpMtServer || ''); safeSetLS('beast_saved_gemini', d.inpGeminiKey || ''); idbSet('beast_v12_cfg', d); if (el('lblSaveStatus')) el('lblSaveStatus').textContent = ok ? `✓ Auto-saved at ${getSastInfo().timeStr}` : '⚠ Saved to backup DB'; scheduleOvertimeTalk(); }
function manualSaveNow() { isBooting = false; saveAll(); saveCustomStrategy(true); showToast('✅ All Details Saved!'); }
function exportBackup() { const c = JSON.stringify(collectFieldsObj()); if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(c).then(() => showToast('Backup copied!')).catch(() => prompt('Copy Backup:', c)); else prompt('Copy Backup:', c); }
function importBackup() { const raw = prompt('Paste Backup text:'); if (!raw) return; const d = safeJson(raw, null); if (!d) return alert('Invalid backup text.'); applySavedData(d); saveAll(); saveCustomStrategy(true); updateModeLabels(); showToast('✅ Backup Restored!'); }
function applySavedData(s) { if (!s || typeof s !== 'object') return; FIELD_IDS.forEach(id => { if (s[id] !== undefined && s[id] !== '' && el(id)) el(id).value = s[id]; }); ['chkMultiPair','chkBandTouch','chkCenterPull','chkAutoBe'].forEach(k => { if (s[k] !== undefined) el(k).checked = !!s[k]; }); if (s.tradeDir) tradeDir = s.tradeDir; if (Array.isArray(s.checkedPairs) && s.checkedPairs.length) checkedPairs = s.checkedPairs; if (s.txtRobotContext) el('txtRobotContext').value = s.txtRobotContext; if (s.txtCustomStrategy) el('txtCustomStrategy').value = s.txtCustomStrategy; }

async function initApp() {
  isBooting = true;
  const old = safeJson(localStorage.getItem('beast_v11_cfg'), null) || safeJson(localStorage.getItem('beast_v10_cfg'), null) || safeJson(localStorage.getItem('beast_v9_cfg'), null);
  if (old) { ['inpRelayUrl','inpTaKey','selPlatform','inpMtServer','inpMtLogin','inpMtPassword','inpGeminiKey','inpGeminiModel'].forEach(k => { if (old[k]) el(k).value = old[k]; }); }
  let saved = safeJson(localStorage.getItem('beast_v12_cfg'), null);
  if (!saved) { const idbS = await idbGet('beast_v12_cfg'); if (idbS) saved = idbS; }
  if (saved) applySavedData(saved);
  if (!el('inpRelayUrl').value.trim()) el('inpRelayUrl').value = localStorage.getItem('beast_saved_relay') || '';
  if (!el('inpTaKey').value.trim()) el('inpTaKey').value = localStorage.getItem('beast_saved_takey') || '';
  if (!el('inpMtLogin').value.trim()) el('inpMtLogin').value = localStorage.getItem('beast_saved_login') || localStorage.getItem('bp_mt5_login') || '';
  if (!el('inpMtPassword').value) el('inpMtPassword').value = localStorage.getItem('beast_saved_pass') || '';
  if (!el('inpMtServer').value.trim()) el('inpMtServer').value = localStorage.getItem('beast_saved_server') || localStorage.getItem('bp_mt5_server') || 'Exness-MT5Trial9';
  if (!el('inpGeminiKey').value.trim()) el('inpGeminiKey').value = localStorage.getItem('beast_saved_gemini') || localStorage.getItem('bp_apikey') || '';
  let gm = el('inpGeminiModel').value || 'gemini-3.5-flash-lite'; if (/^gemini-(1\.|2\.0|2\.5)/i.test(gm)) { gm = 'gemini-3.5-flash-lite'; el('inpGeminiModel').value = gm; }
  el('txtRobotContext').value = localStorage.getItem('beast_ch_context') || (await idbGet('beast_ch_context')) || DEFAULT_CONTEXT;
  el('txtCustomStrategy').value = localStorage.getItem('beast_ch_strategy') || (await idbGet('beast_ch_strategy')) || DEFAULT_STRAT;
  updateCharCounters();
  const wp = localStorage.getItem('beast_wallpaper') || await idbGet('beast_wallpaper') || localStorage.getItem('pv_hero_img');
  if (wp) { el('customWallpaperImg').src = wp; el('customWallpaperImg').classList.remove('hidden'); el('defaultBeastSvg').classList.add('hidden'); el('btnResetWallpaper').classList.remove('hidden'); }
  FIELD_IDS.forEach(id => { const n = el(id); if (n) ['input','change','blur'].forEach(ev => n.addEventListener(ev, saveAll)); });
  el('chkMultiPair').addEventListener('change', saveAll);
  el('inpHomeBasketCount').value = el('inpMaxOrders').value;
  el('btnVoiceToggle').textContent = voiceEnabled ? '🔊' : '🔇';
  renderWatchlistBar(); setTradeDir(tradeDir); updateRiskSummary(); updateModeLabels(); updateStateUI(); getSastInfo();
  if (lastSignal) renderSignal(lastSignal, false);
  isBooting = false; saveAll();
  document.body.addEventListener('click', () => beastSpeakGreeting(false), { once: true });
  if (el('inpRelayUrl').value.trim() && el('inpTaKey').value.trim() && el('inpMtLogin').value.trim()) connectTickerAll(true);
}
initApp();
