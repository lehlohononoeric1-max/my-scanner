window.onerror = function (msg, src, line) {
  const b = document.getElementById('errBanner');
  if (b) {
    b.textContent = `Error (line ${line}): ${msg}`;
    b.classList.remove('hidden');
  }
};

const el = (id) => document.getElementById(id);

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

let deferredPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e;
  el('btnInstallApp')?.classList.remove('hidden');
});

let currentBotPage = localStorage.getItem('eric_active_bot_page') || 'endgame';

function applyWallpapers() {
  const egWp = localStorage.getItem('eg_wallpaper_img');
  const pvWp = localStorage.getItem('pv_wallpaper_img');
  const egDiv = el('eg_bgWallpaper');
  const pvDiv = el('pv_bgWallpaper');
  if (egDiv) {
    egDiv.style.backgroundImage = egWp ? `url('${egWp}')` : '';
    egDiv.classList.toggle('hidden', !(egWp && currentBotPage === 'endgame'));
  }
  if (pvDiv) {
    pvDiv.style.backgroundImage = pvWp ? `url('${pvWp}')` : '';
    pvDiv.classList.toggle('hidden', !(pvWp && currentBotPage === 'villain'));
  }
}

function resizeAndSaveImage(file, maxW, storageKey, onDone) {
  const r = new FileReader();
  r.onload = (ev) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxW / img.width);
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      const compressed = c.toDataURL('image/jpeg', 0.8);
      try {
        localStorage.setItem(storageKey, compressed);
        onDone(compressed);
      } catch (e) {
        alert('Image too large. Try a smaller photo.');
      }
    };
    img.src = ev.target.result;
  };
  r.readAsDataURL(file);
}

function clearWallpaper(bot) {
  if (bot === 'endgame') localStorage.removeItem('eg_wallpaper_img');
  else localStorage.removeItem('pv_wallpaper_img');
  applyWallpapers();
  if (typeof showToast === 'function') showToast('Wallpaper Reset', 'Cleared');
}

function switchBotPage(page) {
  currentBotPage = page;
  localStorage.setItem('eric_active_bot_page', page);
  el('page-endgame')?.classList.toggle('hidden', page !== 'endgame');
  el('eg_bottomNav')?.classList.toggle('hidden', page !== 'endgame');
  el('page-villain')?.classList.toggle('hidden', page !== 'villain');
  if (page === 'endgame') {
    if (el('btnSwitchEndgame')) el('btnSwitchEndgame').className = 'py-1.5 rounded-lg bg-emerald-500 text-black';
    if (el('btnSwitchVillain')) el('btnSwitchVillain').className = 'py-1.5 rounded-lg text-slate-400';
    if (el('hdrDot')) el('hdrDot').className = 'w-2.5 h-2.5 rounded-full bg-emerald-400';
    if (el('hdrBrandLabel')) el('hdrBrandLabel').textContent = 'ENDGAME V2.0';
    el('metaThemeColor')?.setAttribute('content', '#10b981');
    egUpdateGreetingText();
    egSyncMt5Display();
  } else {
    if (el('btnSwitchVillain')) el('btnSwitchVillain').className = 'py-1.5 rounded-lg pv-bg text-white';
    if (el('btnSwitchEndgame')) el('btnSwitchEndgame').className = 'py-1.5 rounded-lg text-slate-400';
    if (el('hdrDot')) el('hdrDot').className = 'w-2.5 h-2.5 rounded-full pv-bg';
    if (el('hdrBrandLabel')) el('hdrBrandLabel').textContent = el('inpBrandName')?.value || 'VILLAIN PRO';
    el('metaThemeColor')?.setAttribute('content', localStorage.getItem('pv_hex') || '#ef4444');
  }
  applyWallpapers();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function openActiveAiModal() {
  if (currentBotPage === 'endgame') egOpenAiModal();
  else if (typeof openAiModal === 'function') openAiModal();
}

function getSastHour() {
  try {
    const p = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Africa/Johannesburg',
      hour: '2-digit',
      hour12: false
    }).formatToParts(new Date());
    return parseInt(p.find((x) => x.type === 'hour')?.value || '12', 10);
  } catch (e) {
    return new Date().getHours();
  }
}

function getTimeWord() {
  const h = getSastHour();
  if (h >= 5 && h < 12) return 'Good morning';
  if (h >= 12 && h < 17) return 'Good afternoon';
  return 'Good evening';
}

const EG_ASSETS = {
  EURUSD: { pip: 0.0001, dec: 5, start: 1.085 },
  GBPJPY: { pip: 0.01,   dec: 3, start: 192.5 },
  XAUUSD: { pip: 0.1,    dec: 2, start: 2650 },
  US30:   { pip: 1,      dec: 1, start: 43800 },
  BTCUSD: { pip: 1,      dec: 2, start: 95000 },
  V75:    { pip: 1,      dec: 2, start: 185000 }
};

const egState = {
  running: false,
  busy: false,
  viewSymbol: 'EURUSD',
  timer: null,
  balance: 1000,
  equity: 1000,
  mt5Positions: [],
  trades: [],
  nextId: 1,
  hourlyTs: [],
  rivers: {}
};

class ShadowRiverState {
  constructor(sym) {
    const c = EG_ASSETS[sym] || EG_ASSETS.EURUSD;
    this.sym = sym;
    this.pip = c.pip;
    this.dec = c.dec;
    this.price = c.start;
    this.drift = 0.7;
    this.zone = 1;
    this.anchor = c.start;
    this.extreme = c.start;
    this.macroZone = 1;
    this.macroExtreme = c.start;
    this.bricks = [];
    this.layers = { BoS: false, OB: false, FVG: false, LIQ: false, MTF: false };
    for (let i = 0; i < 24; i++) this.onTick(this.nextSimPrice());
  }

  nextSimPrice() {
    if (Math.random() < 0.07) {
      this.drift = (Math.random() < 0.5 ? -1 : 1) * (0.8 + Math.random() * 1.4);
    }
    const delta = (this.drift + (Math.random() - 0.5) * 3.2) * (this.pip * 2.5);
    this.price = Number((this.price + delta).toFixed(this.dec));
    return this.price;
  }

  onTick(mid) {
    this.price = Number(mid.toFixed(this.dec));
    const pipStep = Math.max(1, parseFloat(el('eg_pipStepInp')?.value || '8')) * this.pip;
    const revDist = Math.max(3, parseFloat(el('eg_revPipsInp')?.value || '20')) * this.pip;
    const macroRev = revDist * 2.5;

    if (this.macroZone === 1) {
      if (this.price > this.macroExtreme) this.macroExtreme = this.price;
      if (this.price <= this.macroExtreme - macroRev) {
        this.macroZone = -1;
        this.macroExtreme = this.price;
      }
    } else {
      if (this.price < this.macroExtreme) this.macroExtreme = this.price;
      if (this.price >= this.macroExtreme + macroRev) {
        this.macroZone = 1;
        this.macroExtreme = this.price;
      }
    }

    let moved = Math.abs(this.price - this.anchor) >= pipStep * 0.45;
    let yPct = 85;
    if (this.zone === 1) {
      if (this.price > this.extreme) this.extreme = this.price;
      const pull = this.extreme - this.price;
      if (pull >= revDist) {
        this.zone = -1;
        this.extreme = this.price;
        this.anchor = this.price;
        yPct = 14;
        moved = true;
      } else {
        yPct = 95 - Math.min(1, pull / revDist) * 21;
      }
    } else {
      if (this.price < this.extreme) this.extreme = this.price;
      const bounce = this.price - this.extreme;
      if (bounce >= revDist) {
        this.zone = 1;
        this.extreme = this.price;
        this.anchor = this.price;
        yPct = 86;
        moved = true;
      } else {
        yPct = 5 + Math.min(1, bounce / revDist) * 21;
      }
    }

    if (moved || this.bricks.length < 3) {
      this.anchor = this.price;
      this.bricks.push({ price: this.price, yPct: Number(yPct.toFixed(1)), dir: this.zone });
      if (this.bricks.length > 34) this.bricks.shift();
    }

    const rec = this.bricks.slice(-14);
    if (rec.length >= 8) {
      const last = rec[rec.length - 1];
      const prevP = rec.slice(0, -2).map((b) => b.price);
      this.layers = {
        BoS: this.zone === 1
          ? last.price >= Math.max(...prevP) - pipStep * 0.5
          : last.price <= Math.min(...prevP) + pipStep * 0.5,
        OB: rec.some((b) => b.dir !== this.zone),
        FVG: rec.slice(-3).every((b) => b.dir === this.zone),
        LIQ: this.zone === 1
          ? rec.slice(-4).some((b) => b.yPct < 82 && last.yPct > 84)
          : rec.slice(-4).some((b) => b.yPct > 18 && last.yPct < 16),
        MTF: this.zone === this.macroZone
      };
    }
  }
}

Object.keys(EG_ASSETS).forEach((s) => {
  egState.rivers[s] = new ShadowRiverState(s);
});

// Add BTCUSD to EndGame pair dropdowns if missing
['eg_pair1', 'eg_pair2'].forEach((id) => {
  const sel = el(id);
  if (sel && !Array.from(sel.options).some((o) => o.value === 'BTCUSD')) {
    sel.add(new Option(`${id === 'eg_pair1' ? 'P1' : 'P2'}: BTCUSD`, 'BTCUSD'));
  }
});

function egUpdateGreetingText() {
  const u = (el('inpUserName')?.value || localStorage.getItem('gv_user') || 'Eric').trim();
  if (el('eg_greetingBanner')) {
    el('eg_greetingBanner').textContent = `👋 ${getTimeWord()}, ${u}! I am EndGame V2.0.`;
  }
}

function egSpeakGreeting(force = false) {
  const u = (el('inpUserName')?.value || localStorage.getItem('gv_user') || 'Eric').trim();
  const msg = `${getTimeWord()}, ${u}! I am EndGame V2.0, created by you. My Shadow River and 5 Smart Money layers are online.`;
  egUpdateGreetingText();
  if (typeof speakText !== 'function') return;
  if (force) {
    const prev = window.voiceEnabled;
    window.voiceEnabled = true;
    speakText(msg);
    window.voiceEnabled = prev;
  } else {
    speakText(msg);
  }
}

function egLog(m) {
  const box = el('eg_logBox');
  if (!box) return;
  const t = new Date().toLocaleTimeString();
  box.innerHTML = `<div><span class="text-emerald-400">[${t}]</span> ${m}</div>` + box.innerHTML;
}

function egSelectView(sym) {
  egState.viewSymbol = sym;
  document.querySelectorAll('.eg-pair-tab').forEach((b) => {
    b.className = 'eg-pair-tab py-2 rounded-xl bg-white/5 border border-white/10 text-slate-400';
  });
  const tab = el(`eg_tab_${sym}`);
  if (tab) tab.className = 'eg-pair-tab py-2 rounded-xl bg-emerald-500/20 border border-emerald-500/60 text-emerald-300';
  egRenderDashboard();
}

function egDrawRiverSvg(river) {
  const svg = el('eg_riverSvg');
  if (!svg) return;
  const W = 340, H = 150, px = 14, py = 12;
  let html =
    `<rect x="0" y="0" width="${W}" height="${H * 0.32}" fill="rgba(16,185,129,0.13)"/>` +
    `<rect x="0" y="${H * 0.68}" width="${W}" height="${H * 0.32}" fill="rgba(239,68,68,0.13)"/>` +
    `<line x1="0" y1="${H * 0.5}" x2="${W}" y2="${H * 0.5}" stroke="rgba(255,255,255,0.12)" stroke-dasharray="4 4"/>`;
  const pts = river.bricks;
  if (pts.length >= 2) {
    const c = pts.map((b, i) => ({
      x: px + (i / (pts.length - 1)) * (W - px * 2),
      y: H - py - (b.yPct / 100) * (H - py * 2),
      dir: b.dir
    }));
    for (let i = 1; i < c.length; i++) {
      const p1 = c[i - 1], p2 = c[i];
      const col = p2.dir === 1 ? '#22c55e' : '#ef4444';
      html += `<path d="M ${p1.x} ${p1.y} Q ${(p1.x + p2.x) / 2} ${p1.y}, ${p2.x} ${p2.y}" fill="none" stroke="${col}" stroke-width="2.5"/>`;
      html += `<circle cx="${p2.x}" cy="${p2.y}" r="2.6" fill="${col}"/>`;
    }
  }
  svg.innerHTML = html;
}

function egRenderDashboard() {
  const sym = egState.viewSymbol;
  const r = egState.rivers[sym] || egState.rivers.EURUSD;
  if (el('eg_chartTitle')) el('eg_chartTitle').textContent = `${sym} · Pure Pip Shadow River`;
  if (el('eg_livePrice')) {
    el('eg_livePrice').textContent = r.price.toFixed(r.dec);
    el('eg_livePrice').className = `mono text-lg font-black ${r.zone === 1 ? 'text-emerald-400' : 'text-rose-400'}`;
  }
  const zb = el('eg_zoneBadge');
  if (zb) {
    zb.textContent = r.zone === 1 ? 'TOP GREEN AREA' : 'BOTTOM RED AREA';
    zb.className = `px-3 py-1 rounded-full text-[10px] font-extrabold border ${
      r.zone === 1
        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
        : 'bg-rose-500/15 border-rose-500/40 text-rose-300'
    }`;
  }
  if (el('eg_riverAdvice')) {
    const modeTag = el('eg_modeSel')?.value === 'LIVE_MT5' ? (window.metaRpcConn ? 'MT5 LIVE' : 'MT5 OFFLINE') : 'PAPER';
    el('eg_riverAdvice').textContent =
      `${r.zone === 1 ? '🟢 BUY' : '🔴 SELL'} bias on ${sym} (${modeTag})`;
  }
  egDrawRiverSvg(r);

  const ids = { BoS: 'eg_L1', OB: 'eg_L2', FVG: 'eg_L3', LIQ: 'eg_L4', MTF: 'eg_L5' };
  let ok = 0;
  Object.entries(ids).forEach(([k, id]) => {
    const p = r.layers[k];
    if (p) ok++;
    const card = el(id);
    if (!card) return;
    card.className = p
      ? 'p-2 rounded-xl bg-emerald-500/20 border border-emerald-500/60'
      : 'p-2 rounded-xl bg-black/60 border border-white/10';
    if (card.firstElementChild) {
      card.firstElementChild.className = `text-[11px] font-black ${p ? 'text-emerald-300' : 'text-slate-400'}`;
    }
  });
  if (el('eg_layerCount')) el('eg_layerCount').textContent = `${ok} / 5`;

  egState.hourlyTs = egState.hourlyTs.filter((ts) => Date.now() - ts < 3600000);
  if (el('eg_hrVal')) el('eg_hrVal').textContent = `${egState.hourlyTs.length} / ∞`;
  if (el('eg_balVal')) el('eg_balVal').textContent = `$${egState.balance.toFixed(2)}`;
  if (el('eg_eqVal')) el('eg_eqVal').textContent = `$${egState.equity.toFixed(2)}`;

  const isLive = el('eg_modeSel')?.value === 'LIVE_MT5' && window.metaRpcConn;
  const list = isLive ? egState.mt5Positions : egState.trades;
  if (el('eg_tradesBox')) {
    el('eg_tradesBox').innerHTML = list.length
      ? list.slice(0, 6).map((t) => {
          const side = t.side || ((t.type || '').includes('BUY') ? 'BUY' : 'SELL');
          const symName = t.symbol;
          const vol = t.lots || t.volume;
          const pnl = Number(t.pnl ?? t.profit ?? 0);
          const sc = side === 'BUY' ? 'text-emerald-400' : 'text-rose-400';
          const pc = pnl >= 0 ? 'text-emerald-400' : 'text-rose-400';
          return `<div class="p-2 rounded-xl bg-black/60 border border-white/10 flex justify-between">` +
            `<div><b class="text-white">${symName}</b> <span class="${sc}">${side}</span> ${vol}</div>` +
            `<div class="mono ${pc}">${pnl >= 0 ? '+' : ''}$${pnl.toFixed(2)}</div></div>`;
        }).join('')
      : `<div class="text-slate-500">${isLive ? 'No open MT5 positions.' : 'No paper trades yet.'}</div>`;
  }
}

async function egSyncMt5Display() {
  if (el('eg_modeSel')?.value !== 'LIVE_MT5') return;
  if (!window.metaRpcConn) {
    if ((localStorage.getItem('bp_meta_token') || '').trim() && typeof connectMt5 === 'function') {
      await connectMt5(true);
    }
    if (!window.metaRpcConn) return;
  }
  try {
    const [acc, pos] = await Promise.all([
      window.metaRpcConn.getAccountInformation(),
      window.metaRpcConn.getPositions()
    ]);
    egState.balance = Number(acc.balance);
    egState.equity = Number(acc.equity);
    egState.mt5Positions = Array.isArray(pos) ? pos : [];
    egRenderDashboard();
  } catch (e) {}
}

el('eg_modeSel')?.addEventListener('change', async () => {
  if (el('eg_modeSel').value === 'LIVE_MT5') {
    if (!window.metaRpcConn && !(localStorage.getItem('bp_meta_token') || '').trim()) {
      alert('Please connect your MT5 Broker in Villain Pro → MetaTrader first!');
      switchBotPage('villain');
      if (typeof switchTab === 'function') switchTab('metatrader');
      return;
    }
    await egSyncMt5Display();
  }
  egRenderDashboard();
});

function egResolveMt5Sym(sym) {
  if (typeof resolveBrokerSymbol === 'function') {
    const r = resolveBrokerSymbol(sym);
    if (r && r.symbol) return r.symbol;
  }
  return sym;
}

async function egFetchTick(sym) {
  if (el('eg_modeSel')?.value === 'LIVE_MT5' && window.metaRpcConn) {
    const brokerSym = egResolveMt5Sym(sym);
    try {
      const p = await window.metaRpcConn.getSymbolPrice(brokerSym);
      if (p?.bid && p?.ask) return (Number(p.bid) + Number(p.ask)) / 2;
    } catch (e) {}
  }
  return egState.rivers[sym].nextSimPrice();
}

async function egCycle() {
  if (!egState.running || egState.busy) return;
  egState.busy = true;
  try {
    const p1 = el('eg_pair1')?.value || 'EURUSD';
    const p2 = el('eg_pair2')?.value || 'XAUUSD';
    const pairs = [...new Set([p1, p2].filter((p) => p && p !== 'NONE'))].slice(0, 2);
    const lots = Math.max(0.01, parseFloat(el('eg_lotInp')?.value || '0.01'));
    const isLive = el('eg_modeSel')?.value === 'LIVE_MT5';

    if (isLive && window.metaRpcConn) await egSyncMt5Display();

    let flt = 0;
    for (const sym of pairs) {
      const r = egState.rivers[sym];
      const mid = await egFetchTick(sym);
      r.onTick(mid);
      const target = r.zone === 1 ? 'BUY' : 'SELL';
      const mt5Sym = egResolveMt5Sym(sym);

      if (isLive && window.metaRpcConn) {
        // Close opposite open MT5 trades on flip
        const openMt5 = egState.mt5Positions.filter((p) => p.symbol.toUpperCase() === mt5Sym.toUpperCase());
        for (const p of openMt5) {
          const pSide = (p.type || '').includes('BUY') ? 'BUY' : 'SELL';
          if (pSide !== target) {
            try {
              await window.metaRpcConn.closePosition(p.id);
              egLog(`Closed MT5 ${pSide} ${mt5Sym} (River flipped)`);
            } catch (e) { egLog(`Close err: ${e.message}`); }
          }
        }
        const hasSameMt5 = openMt5.some((p) => ((p.type || '').includes('BUY') ? 'BUY' : 'SELL') === target);
        const rule = el('eg_ruleSel')?.value || 'SRC_CORE';
        const pass = rule === 'STRICT_5'
          ? Object.values(r.layers).every(Boolean)
          : (r.layers.MTF && (r.layers.BoS || r.layers.OB));

        if (!hasSameMt5 && pass) {
          const rev = parseFloat(el('eg_revPipsInp')?.value || '20') * r.pip;
          const sl = Number((target === 'BUY' ? mid - rev : mid + rev).toFixed(r.dec));
          const tp = Number((target === 'BUY' ? mid + rev * 2.5 : mid - rev * 2.5).toFixed(r.dec));
          try {
            if (target === 'BUY') {
              await window.metaRpcConn.createMarketBuyOrder(mt5Sym, lots, sl, tp, { comment: 'EndGameV2' });
            } else {
              await window.metaRpcConn.createMarketSellOrder(mt5Sym, lots, sl, tp, { comment: 'EndGameV2' });
            }
            egState.hourlyTs.push(Date.now());
            egLog(`🔥 MT5 ${target} ${lots} ${mt5Sym} @ ${mid}`);
            if (typeof speakText === 'function') speakText(`Eric, EndGame opened MT5 ${target} on ${sym}.`);
            await egSyncMt5Display();
          } catch (e) { egLog(`MT5 Order Err: ${e.message}`); }
        }
      } else {
        // PAPER mode
        const open = egState.trades.filter((t) => t.symbol === sym && t.status === 'OPEN');
        for (const t of open) {
          t.pnl = Number((((t.side === 'BUY' ? (mid - t.entry) : (t.entry - mid)) / r.pip) * lots * 10).toFixed(2));
          flt += t.pnl;
          if (t.side !== target) {
            t.status = 'CLOSED';
            egState.balance = Number((egState.balance + t.pnl).toFixed(2));
            egLog(`Closed ${t.side} ${sym} (${t.pnl >= 0 ? '+' : ''}$${t.pnl})`);
          }
        }
        const hasSame = egState.trades.some((t) => t.symbol === sym && t.status === 'OPEN' && t.side === target);
        const rule = el('eg_ruleSel')?.value || 'SRC_CORE';
        const pass = rule === 'STRICT_5'
          ? Object.values(r.layers).every(Boolean)
          : (r.layers.MTF && (r.layers.BoS || r.layers.OB));
        if (!hasSame && pass) {
          egState.trades.unshift({ id: egState.nextId++, symbol: sym, side: target, entry: mid, lots, status: 'OPEN', pnl: 0 });
          egState.hourlyTs.push(Date.now());
          egLog(`⚡ ${target} ${lots} ${sym} @ ${mid}`);
          if (typeof speakText === 'function') speakText(`Eric, EndGame opened ${target} on ${sym}.`);
        }
      }
    }
    if (!isLive) egState.equity = Number((egState.balance + flt).toFixed(2));
    egRenderDashboard();
  } finally {
    egState.busy = false;
  }
}

async function egStartBot() {
  if (egState.running) return;
  if (el('eg_modeSel')?.value === 'LIVE_MT5' && !window.metaRpcConn) {
    await egSyncMt5Display();
    if (!window.metaRpcConn) {
      alert('Connect your MT5 account in Villain Pro → MetaTrader first!');
      return;
    }
  }
  egState.running = true;
  if (el('eg_statusBadge')) {
    el('eg_statusBadge').textContent = '● RUNNING';
    el('eg_statusBadge').className = 'px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-emerald-500/20 text-emerald-300 animate-pulse';
  }
  egLog('Started by Eric.');
  if (typeof speakText === 'function') speakText('EndGame V2.0 activated, Eric.');
  egCycle();
  egState.timer = setInterval(egCycle, 1500);
}

function egStopBot() {
  egState.running = false;
  clearInterval(egState.timer);
  egState.timer = null;
  if (el('eg_statusBadge')) {
    el('eg_statusBadge').textContent = '● PAUSED';
    el('eg_statusBadge').className = 'px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-white/5 text-slate-400';
  }
  egLog('Paused.');
}

el('eg_inpWallpaper')?.addEventListener('change', (e) => {
  const f = e.target.files[0];
  if (!f) return;
  resizeAndSaveImage(f, 1080, 'eg_wallpaper_img', () => {
    applyWallpapers();
    if (typeof showToast === 'function') showToast('Saved', 'EndGame wallpaper updated');
  });
});

let egChatHist = [];
function egOpenAiModal() {
  el('eg_aiModal')?.classList.remove('hidden');
}

async function egSendChat(q) {
  const txt = (q || el('eg_inpChat')?.value || '').trim();
  if (!txt) return;
  if (el('eg_inpChat')) el('eg_inpChat').value = '';
  if (el('eg_chatMessages')) {
    el('eg_chatMessages').innerHTML += `<div class="ml-8 p-3 rounded-2xl bg-emerald-500 text-black font-semibold">${txt}</div>`;
  }
  const r = egState.rivers[egState.viewSymbol];
  const u = (el('inpUserName')?.value || 'Eric').trim();
  const activeL = Object.entries(r.layers).filter((x) => x[1]).map((x) => x[0]).join(', ') || 'building';
  let rep = `${u}, ${egState.viewSymbol} is at ${r.price} inside the ${r.zone === 1 ? 'TOP GREEN (BUY)' : 'BOTTOM RED (SELL)'} area. Active layers: ${activeL}.`;

  const key = el('inpApiKey')?.value.trim();
  if (key && typeof callGemini === 'function') {
    egChatHist.push({ role: 'user', parts: [{ text: txt }] });
    const sys = `You are EndGame V2.0, created by ${u}. ${rep} Reply in 2-3 sentences.`;
    try {
      rep = await callGemini(el('inpModel')?.value.trim() || 'gemini-2.5-flash', key, sys, egChatHist.slice(-6), false);
      egChatHist.push({ role: 'model', parts: [{ text: rep }] });
    } catch (e) {}
  }

  if (el('eg_chatMessages')) {
    el('eg_chatMessages').innerHTML += `<div class="mr-4 p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/25"><strong class="text-emerald-400 block">EndGame V2.0</strong>${rep}</div>`;
    el('eg_chatMessages').scrollTop = 99999;
  }
  if (typeof speakText === 'function') speakText(rep);
}

el('eg_btnSendChat')?.addEventListener('click', () => egSendChat());
el('eg_inpChat')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') egSendChat(); });
el('eg_btnMic')?.addEventListener('click', () => {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return alert('Use Chrome for mic.');
  const r = new SR();
  r.onresult = (e) => egSendChat(e.results[0][0].transcript);
  r.start();
});
