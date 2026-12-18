<!DOCTYPE html>
<html lang="en" class="dark">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <meta name="theme-color" content="#ef4444" />
  <link rel="manifest" href="./manifest.json" />
  <title>Villain Pro — Eric's AI Robot &amp; Scanner</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&family=Roboto+Mono:wght@500;700&display=swap" rel="stylesheet">
  <script src="https://cdn.tailwindcss.com"></script>
  <script src="https://unpkg.com/lightweight-charts@4.2.0/dist/lightweight-charts.standalone.production.js"></script>
  <script src="https://unpkg.com/metaapi.cloud-sdk"></script>
  <style>
    :root { --pv-accent: #ef4444; --pv-rgb: 239, 68, 68; }
    body { background-color: #050507; color: #f1f5f9; font-family: 'Inter', system-ui, sans-serif; padding-bottom: 108px; }
    .mono { font-family: 'Roboto Mono', ui-monospace, monospace; }
    .pv-text { color: var(--pv-accent); }
    .pv-bg { background-color: var(--pv-accent); }
    .pv-border { border-color: rgba(var(--pv-rgb), 0.55); }
    .pv-glow { box-shadow: 0 0 38px rgba(var(--pv-rgb), 0.30), inset 0 0 22px rgba(var(--pv-rgb), 0.08); }
    .pv-card { background: rgba(12, 13, 18, 0.86); border: 1px solid rgba(255, 255, 255, 0.10); backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px); }
    .pv-glass-nav { background: rgba(12, 14, 20, 0.90); backdrop-filter: blur(18px); border: 1px solid rgba(255, 255, 255, 0.10); }
    @keyframes laserSweep { 0% { top: 4%; opacity: 0.9; } 50% { top: 92%; opacity: 1; } 100% { top: 4%; opacity: 0.9; } }
    .laser-line { position: absolute; left: 0; right: 0; height: 3px; background: linear-gradient(90deg, transparent, var(--pv-accent), #fff, var(--pv-accent), transparent); box-shadow: 0 0 18px 4px rgba(var(--pv-rgb), 0.85); animation: laserSweep 1.6s ease-in-out infinite; }
    @keyframes pulseRing { 0%, 100% { box-shadow: 0 0 25px rgba(var(--pv-rgb), 0.55); } 50% { box-shadow: 0 0 50px rgba(var(--pv-rgb), 0.95); } }
    .bot-active-ring { animation: pulseRing 2s infinite; }
  </style>
</head>
<body class="min-h-screen relative overflow-x-hidden">

  <div id="toastBox" class="hidden fixed top-3 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-32px)] max-w-sm pv-card pv-border rounded-2xl px-4 py-2.5 shadow-2xl flex items-center gap-2.5">
    <span class="w-2.5 h-2.5 rounded-full pv-bg shrink-0"></span>
    <div><div id="toastTitle" class="text-xs font-bold text-white">Updated</div><div id="toastSub" class="text-[11px] text-slate-300">—</div></div>
  </div>

  <header class="sticky top-0 z-30 bg-[#050507]/85 backdrop-blur-md border-b border-white/5">
    <div class="max-w-md mx-auto px-4 py-2.5 flex items-center justify-between">
      <div class="flex items-center gap-2"><span class="w-2.5 h-2.5 rounded-full pv-bg"></span><span class="text-sm font-black italic tracking-wider uppercase text-white brand-name-text">VILLAIN PRO</span></div>
      <div class="flex items-center gap-2"><span id="hdrConnPill" class="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-white/5 border border-white/10 text-slate-300">● CONNECTING</span><button onclick="openAiModal()" class="px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-[11px] font-bold text-white">🎙️ AI</button></div>
    </div>
  </header>

  <main class="max-w-md mx-auto px-4 pt-3">
    <section id="tab-home" class="relative space-y-3">
      <div onclick="speakGreeting(true)" class="pv-card pv-border rounded-2xl px-4 py-2.5 flex items-center justify-between cursor-pointer">
        <div>
          <div id="lblGreetingBanner" class="text-xs font-bold text-white">Good evening, Eric! Villain is online.</div>
          <div class="text-[10px] text-slate-400">Tap here anytime for Villain voice briefing</div>
        </div>
        <span class="text-sm pv-text">🔊</span>
      </div>

      <div class="relative rounded-3xl overflow-hidden border border-white/15 bg-black min-h-[415px] flex flex-col justify-between p-4 pv-glow">
        <img id="heroCustomImg" class="hidden absolute inset-0 w-full h-full object-cover object-top opacity-75 pointer-events-none" />
        <svg id="heroDefaultSvg" class="absolute inset-0 w-full h-full opacity-80 pointer-events-none" viewBox="0 0 360 440" fill="none">
          <defs><radialGradient id="aura" cx="50%" cy="38%" r="52%"><stop offset="0%" stop-color="#ef4444" stop-opacity="0.55"/><stop offset="100%" stop-color="#050507" stop-opacity="0"/></radialGradient><linearGradient id="skullMetal" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#334155"/><stop offset="55%" stop-color="#0f172a"/><stop offset="100%" stop-color="#020617"/></linearGradient></defs>
          <rect width="360" height="440" fill="url(#aura)"/>
          <path d="M90 440 C95 340, 120 300, 150 285 L165 262 L195 262 L210 285 C240 300, 265 340, 270 440 Z" fill="url(#skullMetal)" stroke="#475569" stroke-width="1"/>
          <path d="M122 145 C122 85, 148 55, 180 55 C212 55, 238 85, 238 145 L228 220 C220 245, 200 258, 180 258 C160 258, 140 245, 132 220 Z" fill="url(#skullMetal)" stroke="#64748b" stroke-width="1.2"/>
          <path d="M140 155 L168 164 L164 173 L138 164 Z" fill="#ef4444"/><path d="M220 155 L192 164 L196 173 L222 164 Z" fill="#ef4444"/>
        </svg>
        <div class="absolute inset-0 bg-gradient-to-b from-black/50 via-transparent to-black/95 pointer-events-none"></div>

        <div class="relative z-10 space-y-2">
          <div class="flex justify-center gap-2 text-[10px] font-bold uppercase tracking-wider">
            <button id="btnViewSelected" onclick="toggleHomeSymbols('selected')" class="px-3.5 py-1.5 rounded-full pv-bg text-white shadow-lg">Selected Symbols</button>
            <button id="btnViewAllowed" onclick="toggleHomeSymbols('allowed')" class="px-3.5 py-1.5 rounded-full bg-black/60 border border-white/20 text-slate-200 backdrop-blur-md">Allowed Symbols</button>
          </div>
          <div id="selectedSymbolsBar" class="flex flex-wrap justify-center gap-1.5"></div>
          <div id="allowedSymbolsPanel" class="hidden bg-black/80 backdrop-blur-md border border-white/15 rounded-2xl p-3 text-center space-y-2">
            <div class="text-[10px] text-slate-300 uppercase font-bold">Tap Any Symbol to Configure</div>
            <div class="flex flex-wrap justify-center gap-1.5 text-[11px]">
              <button onclick="openConfigModal('XAUUSD')" class="px-2.5 py-1 rounded-full bg-white/10 border border-white/20 text-white font-semibold">XAUUSD</button>
              <button onclick="openConfigModal('USTEC')" class="px-2.5 py-1 rounded-full bg-white/10 border border-white/20 text-white font-semibold">USTEC</button>
              <button onclick="openConfigModal('US30')" class="px-2.5 py-1 rounded-full bg-white/10 border border-white/20 text-white font-semibold">US30</button>
              <button onclick="openConfigModal('DE30')" class="px-2.5 py-1 rounded-full bg-white/10 border border-white/20 text-white font-semibold">DE30</button>
              <button onclick="openConfigModal('GBPJPY')" class="px-2.5 py-1 rounded-full bg-white/10 border border-white/20 text-white font-semibold">GBPJPY</button>
              <button onclick="openConfigModal('EURUSD')" class="px-2.5 py-1 rounded-full bg-white/10 border border-white/20 text-white font-semibold">EURUSD</button>
              <button onclick="openConfigModal('BTCUSD')" class="px-2.5 py-1 rounded-full bg-white/10 border border-white/20 text-white font-semibold">BTCUSD</button>
              <button onclick="openConfigModal('V75')" class="px-2.5 py-1 rounded-full bg-white/10 border pv-border pv-text font-semibold">V75 (Deriv)</button>
              <button onclick="openConfigModal('V75(1s)')" class="px-2.5 py-1 rounded-full bg-white/10 border pv-border pv-text font-semibold">V75 (1s)</button>
              <button onclick="openConfigModal('V100')" class="px-2.5 py-1 rounded-full bg-white/10 border pv-border pv-text font-semibold">V100</button>
            </div>
          </div>
        </div>

        <div class="relative z-10 text-center space-y-3 pt-24">
          <div><h1 class="text-2xl font-black tracking-wider uppercase text-white drop-shadow-lg brand-name-text">VILLAIN PRO</h1><p class="text-[11px] text-slate-300">Eric's ICT + SMC + CRT Trading Robot</p></div>
          <div class="grid grid-cols-3 gap-2.5">
            <button id="btnStartBot" onclick="startAutoBot()" class="py-3 rounded-2xl pv-bg text-white flex flex-col items-center gap-0.5 font-extrabold text-xs shadow-lg active:scale-95 transition"><span>▶</span><span>START</span></button>
            <button onclick="switchTab('scanner')" class="py-3 rounded-2xl bg-black/70 border border-white/20 backdrop-blur-md text-white flex flex-col items-center gap-0.5 font-bold text-xs active:scale-95 transition"><span>📈</span><span>SCANNER</span></button>
            <button onclick="stopAutoBot()" class="py-3 rounded-2xl bg-black/70 border border-white/20 backdrop-blur-md text-slate-200 flex flex-col items-center gap-0.5 font-bold text-xs active:scale-95 transition"><span>■</span><span>STOP</span></button>
          </div>
          <div class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/70 border border-white/15 text-[10px] text-slate-300"><span>POWERED BY</span> <strong class="pv-text brand-name-text">VILLAIN</strong></div>
        </div>
      </div>

      <div class="pv-card pv-border rounded-2xl p-3.5 space-y-2.5 text-xs">
        <div class="flex items-center justify-between"><span class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Quick Strategy Controls</span><button onclick="openStrategyModal()" class="text-[10px] pv-text font-bold">📜 View/Edit Script</button></div>
        <div class="grid grid-cols-3 gap-1.5 text-[10px] font-extrabold">
          <button id="btnModeScalp" onclick="quickSetMode('SCALPING')" class="py-2 rounded-xl bg-white/5 border border-white/10 text-slate-300">SCALP (15m)</button>
          <button id="btnModeIntraday" onclick="quickSetMode('INTRADAY')" class="py-2 rounded-xl bg-white/5 border border-white/10 text-slate-300">INTRADAY (30m)</button>
          <button id="btnModeSwing" onclick="quickSetMode('SWING')" class="py-2 rounded-xl pv-bg text-white">SWING (1H/4H)</button>
        </div>
        <div class="grid grid-cols-3 gap-1.5 text-[10px] font-extrabold">
          <button id="btnDirBuy" onclick="quickSetDir('BUY_ONLY')" class="py-2 rounded-xl bg-white/5 border border-white/10 text-slate-300">BUY ONLY</button>
          <button id="btnDirBoth" onclick="quickSetDir('BOTH')" class="py-2 rounded-xl pv-bg text-white">BOTH (TREND)</button>
          <button id="btnDirSell" onclick="quickSetDir('SELL_ONLY')" class="py-2 rounded-xl bg-white/5 border border-white/10 text-slate-300">SELL ONLY</button>
        </div>
        <div class="grid grid-cols-2 gap-2 pt-0.5">
          <div class="bg-[#06070a] border border-white/10 rounded-xl px-2.5 py-1.5 flex items-center justify-between"><span class="text-[10px] text-slate-400 uppercase">Lot</span><input id="inpHomeLot" type="number" step="0.01" value="0.01" class="w-14 bg-transparent text-right mono font-bold text-white focus:outline-none" /></div>
          <div class="bg-[#06070a] border border-white/10 rounded-xl px-2.5 py-1.5 flex items-center justify-between"><span class="text-[10px] text-slate-400 uppercase">Simultaneous</span><input id="inpHomeTrades" type="number" min="1" max="10" value="2" class="w-12 bg-transparent text-right mono font-bold text-white focus:outline-none" /></div>
        </div>
      </div>

      <button id="btnInstallApp" class="hidden w-full py-3 px-4 rounded-2xl pv-bg text-white font-extrabold text-xs uppercase tracking-wider shadow-lg">📲 Install Villain App on Phone</button>
      <button onclick="switchTab('metatrader')" class="w-full py-3 px-4 rounded-2xl pv-card flex items-center justify-between hover:border-white/25 transition">
        <div class="flex items-center gap-3 text-left"><span class="w-8 h-8 rounded-xl bg-white/10 flex items-center justify-center text-white font-bold">+</span><div><div class="text-xs font-extrabold uppercase text-white">ADD BROKER / HOST ROBOT KEY</div><div id="lblHomeBrokerSummary" class="text-[10px] text-slate-400">Auto-connects on startup once saved</div></div></div><span class="pv-text text-sm">⚡</span>
      </button>
    </section>

    <div id="minimizedBotBar" onclick="el('botConsoleCard').classList.remove('hidden'); el('minimizedBotBar').classList.add('hidden');" class="hidden fixed bottom-20 left-1/2 -translate-x-1/2 w-[calc(100%-32px)] max-w-md z-30 pv-card pv-border rounded-2xl px-3.5 py-2 flex items-center justify-between cursor-pointer shadow-xl">
      <div class="flex items-center gap-2 text-xs"><span class="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span><span class="font-bold text-white">VILLAIN RUNNING</span><span id="lblMiniBotPair" class="mono text-[11px] pv-text">XAUUSD</span></div>
      <span class="text-[10px] font-bold text-slate-300 uppercase">Open Log ↑</span>
    </div>

    <div id="botConsoleCard" class="hidden fixed inset-0 z-40 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div class="pv-card pv-border rounded-3xl max-w-sm w-full p-4 space-y-3 pv-glow">
        <div class="flex items-center justify-between"><span class="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 animate-pulse">● ACTIVE</span><span class="text-xs font-black uppercase text-white brand-name-text">VILLAIN</span><button onclick="minimizeConsole()" class="px-2 py-0.5 rounded-lg bg-white/10 text-slate-200 text-[10px] font-bold">Minimize —</button></div>
        <div class="grid grid-cols-3 gap-2 text-[10px] font-bold"><button onclick="openStrategyModal()" class="py-2 rounded-xl bg-white/5 border border-white/10 text-slate-200">SCRIPT</button><button onclick="runAutoBotCycle()" class="py-2 rounded-xl bg-white/5 border border-white/10 pv-text">SCAN NOW</button><button onclick="stopAutoBot()" class="py-2 rounded-xl bg-rose-500/20 border border-rose-500/40 text-rose-300">STOP EA</button></div>
        <div id="autoBotLog" class="rounded-2xl bg-[#05060a] border border-white/10 p-3 text-[10px] mono text-slate-300 h-48 overflow-y-auto space-y-1"><div>Villain online...</div></div>
        <div class="flex items-center justify-center gap-1.5 text-[10px] text-emerald-300 font-semibold"><span class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span><span>RUNNING • MULTI-ORDER &amp; AUTO-BE ARMED</span></div>
      </div>
    </div>

    <!-- TAB 2: METATRADER -->
    <section id="tab-metatrader" class="hidden space-y-4">
      <div class="pv-card pv-border rounded-2xl p-4 space-y-3 text-xs">
        <div class="flex items-center justify-between"><h2 class="text-sm font-bold text-white">South African Broker Connector</h2><span id="mt5ConnBadge" class="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/15 text-rose-300 border border-rose-500/30">● OFFLINE</span></div>
        <div class="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#06070a] border border-white/10"><button id="btnPlatMt4" onclick="setPlatform('mt4')" class="py-1.5 rounded-lg text-xs font-bold text-slate-400">MT4</button><button id="btnPlatMt5" onclick="setPlatform('mt5')" class="py-1.5 rounded-lg text-xs font-bold pv-bg text-white">MT5</button></div>
        <div><label class="block text-[10px] text-slate-400 mb-1">Choose Any South African Broker</label><select id="mt5BrokerPreset" class="w-full bg-[#06070a] border border-white/10 rounded-xl px-3 py-2.5 text-white font-semibold"><option value="exness">Exness South Africa</option><option value="deriv">Deriv (Synthetics)</option><option value="weltrade">Weltrade SA (SyntX)</option><option value="hfm">HFM (HF Markets SA)</option><option value="xm">XM Global</option><option value="tickmill">Tickmill SA</option><option value="pepperstone">Pepperstone</option><option value="vantage">Vantage Markets</option><option value="fbs">FBS</option><option value="justmarkets">JustMarkets</option><option value="octa">Octa</option><option value="custom">Other Broker (Type Server)</option></select></div>
        <div class="grid grid-cols-2 gap-2"><div><label class="block text-[10px] text-slate-400 mb-1">Broker Login / ID</label><input id="mt5Login" type="text" inputmode="numeric" placeholder="e.g. 476534987" class="w-full bg-[#06070a] border border-white/10 rounded-xl px-3 py-2 mono text-white" /></div><div><label class="block text-[10px] text-slate-400 mb-1">Broker Password</label><input id="mt5Password" type="password" placeholder="••••••••" class="w-full bg-[#06070a] border border-white/10 rounded-xl px-3 py-2 mono text-white" /></div></div>
        <div><label class="block text-[10px] text-slate-400 mb-1">Broker Server Name</label><input id="mt5Server" type="text" list="saServerList" value="Exness-MT5Trial9" class="w-full bg-[#06070a] border border-white/10 rounded-xl px-3 py-2 mono text-white" /><datalist id="saServerList"></datalist></div>
        <div class="pt-1 border-t border-white/10 space-y-2"><div class="text-[10px] text-slate-400">Host Robot Key (MetaApi Token — auto-connects on app open):</div><input id="inpMetaToken" type="password" placeholder="Host Robot Key (MetaApi Token)" class="w-full bg-[#06070a] border border-white/10 rounded-xl px-3 py-2 mono text-white" /><input id="inpMetaAccountId" type="text" placeholder="MetaApi Account ID (auto-fills)" class="w-full bg-[#06070a] border border-white/10 rounded-xl px-3 py-2 mono text-slate-300 text-[11px]" /></div>
        <button id="btnConnectMt5" class="w-full py-2.5 rounded-xl pv-bg text-white font-extrabold uppercase tracking-wider">CONNECT TO BROKER</button>
        <div id="mt5ConnectedBox" class="hidden rounded-xl bg-[#06070a] border border-emerald-500/35 p-3 space-y-2">
          <div id="mt5LiveNotice" class="text-[11px] text-emerald-300 font-semibold">Connected!</div>
          <div id="mt5MetricsGrid" class="hidden grid grid-cols-3 gap-2 text-center"><div class="pv-card rounded-lg p-2"><div class="text-[10px] text-slate-400">Balance</div><div id="mt5Bal" class="mono font-bold text-white">—</div></div><div class="pv-card rounded-lg p-2"><div class="text-[10px] text-slate-400">Equity</div><div id="mt5Eq" class="mono font-bold pv-text">—</div></div><div class="pv-card rounded-lg p-2"><div class="text-[10px] text-slate-400">Free</div><div id="mt5Free" class="mono font-bold text-white">—</div></div></div>
          <div class="flex gap-2"><button id="btnViewAccInfo" class="flex-1 py-1.5 rounded-lg bg-white/5 border border-white/10 text-slate-200 font-semibold">Sync Trades</button><button id="btnMt5Logout" class="px-3 py-1.5 rounded-lg bg-rose-500/20 border border-rose-500/40 text-rose-300 font-semibold">Logout</button></div>
        </div>
      </div>
      <div class="pv-card rounded-2xl p-4 space-y-2.5"><div class="flex justify-between items-center"><h3 class="text-xs font-bold uppercase text-white">Live Open Positions</h3><button onclick="syncMt5Account()" class="text-[11px] pv-text">↻ Refresh</button></div><div id="mt5PositionsList" class="space-y-2 text-xs text-slate-400">Connect MT4/MT5 above to manage open trades.</div></div>
    </section>

    <!-- TAB 3: SCANNER -->
    <section id="tab-scanner" class="hidden space-y-3.5">
      <div class="grid grid-cols-2 gap-2 p-1 rounded-2xl pv-card"><button id="btnModeLive" onclick="setScanSubMode('live')" class="py-2 rounded-xl text-xs font-bold pv-bg text-white transition">📊 Live In-App Charts</button><button id="btnModePhoto" onclick="setScanSubMode('photo')" class="py-2 rounded-xl text-xs font-bold text-slate-400 transition">📷 Upload Screenshot</button></div>
      <div id="liveSection" class="pv-card pv-border rounded-2xl p-3.5 space-y-3">
        <div class="grid grid-cols-2 gap-2 text-xs">
          <div><label class="block text-[10px] text-slate-400 mb-1">Pair / Synthetic</label><select id="livePair" class="w-full bg-[#06070a] border border-white/10 rounded-xl px-2.5 py-2 text-white font-bold"><option value="XAUUSD">XAUUSD (Gold)</option><option value="USTEC">USTEC (NAS100)</option><option value="US30">US30 (Dow Jones)</option><option value="DE30">DE30 (GER30)</option><option value="GBPJPY">GBPJPY</option><option value="EURUSD">EURUSD</option><option value="GBPUSD">GBPUSD</option><option value="AUDUSD">AUDUSD</option><option value="BTCUSD">BTCUSD</option><option value="V75">Volatility 75 (Deriv)</option><option value="V75(1s)">Volatility 75 (1s)</option><option value="V100">Volatility 100 (Deriv)</option><option value="STEP">Step Index (Deriv)</option></select></div>
          <div><label class="block text-[10px] text-slate-400 mb-1">Timeframe</label><select id="liveTf" class="w-full bg-[#06070a] border border-white/10 rounded-xl px-2.5 py-2 text-white font-bold"><option value="5m">M5</option><option value="15m">M15</option><option value="30m">M30</option><option value="1h" selected>H1</option><option value="4h">H4</option><option value="1d">D1</option></select></div>
        </div>
        <div class="relative rounded-xl overflow-hidden border border-white/10 bg-[#06070a]">
          <div class="flex items-center justify-between px-3 py-1.5 bg-white/5 border-b border-white/5 text-[10px] mono"><span id="liveChartHeader" class="text-white font-bold">XAUUSD • H1 • EMA 50/200</span><span id="livePriceBadge" class="pv-text font-bold">Loading...</span></div>
          <div id="liveChartBox" class="w-full h-[265px]"></div>
          <div id="liveScanOverlay" class="hidden absolute inset-0 z-20 bg-black/65 backdrop-blur-[2px] flex flex-col justify-between p-3 pointer-events-none"><div class="laser-line"></div><div class="relative z-10 flex justify-between text-[10px] mono pv-text font-bold"><span>[ SCANNING LIVE FEED ]</span><span class="animate-pulse">● AI LOCKED</span></div><div class="relative z-10 bg-black/80 border pv-border rounded-xl p-2.5 text-center space-y-1"><div id="liveScanStep" class="text-xs font-bold text-white">Checking ICT + SMC + CRT...</div><div class="w-full h-1.5 rounded-full bg-white/10 overflow-hidden"><div id="liveScanBar" class="h-full pv-bg transition-all duration-300" style="width: 25%"></div></div></div></div>
        </div>
        <div class="grid grid-cols-3 gap-2"><button id="btnRefreshLive" type="button" class="py-2.5 rounded-xl bg-white/5 border border-white/15 text-xs font-semibold text-slate-200">↻ Refresh</button><button id="btnAnalyzeLive" type="button" class="col-span-2 py-2.5 rounded-xl pv-bg text-white text-xs font-extrabold uppercase tracking-wider shadow-lg">⚡ Analyze Live Chart</button></div>
        <p id="liveErrBox" class="hidden text-xs text-rose-300 bg-rose-950/50 border border-rose-500/40 rounded-xl p-2.5"></p>
      </div>
      <div id="photoSection" class="hidden pv-card pv-border rounded-2xl p-4 space-y-3">
        <div class="grid grid-cols-2 gap-2 text-xs"><input id="inpAssetHint" type="text" placeholder="Asset (Auto-detect)" class="bg-[#06070a] border border-white/10 rounded-xl px-2.5 py-2 text-white text-xs" /><select id="selTfHint" class="bg-[#06070a] border border-white/10 rounded-xl px-2.5 py-2 text-white text-xs"><option value="Auto-detect">TF: Auto-detect</option><option value="M5">M5</option><option value="M15">M15</option><option value="H1">H1</option><option value="H4">H4</option><option value="D1">D1</option></select></div>
        <div id="dropZone1" class="relative overflow-hidden border-2 border-dashed border-white/15 hover:border-red-500/60 rounded-xl p-3 text-center cursor-pointer bg-[#06070a]"><input id="fileInput1" type="file" accept="image/*" class="hidden" /><div id="dropPlaceholder1" class="py-4"><div class="text-xs font-bold pv-text uppercase">1. Entry Chart (Required)</div><p class="text-[11px] text-slate-300 mt-0.5">Weltrade FX Vol, MT5, or TradingView screenshot</p></div><div id="previewContainer1" class="hidden space-y-1.5"><div class="flex justify-between text-[11px]"><span class="pv-text font-semibold">Entry Chart ✓</span><button id="btnClearImg1" type="button" class="text-rose-400">Remove</button></div><img id="previewFull1" class="w-full max-h-48 object-contain rounded-lg bg-black" /></div><div id="photoScanOverlay" class="hidden absolute inset-0 z-20 bg-black/65 backdrop-blur-[2px] flex flex-col justify-between p-3 pointer-events-none"><div class="laser-line"></div><div class="relative z-10 flex justify-between text-[10px] mono pv-text font-bold"><span>[ SCANNING IMAGE ]</span><span class="animate-pulse">● VISION AI</span></div><div class="relative z-10 bg-black/80 border pv-border rounded-xl p-2.5 text-center space-y-1"><div id="photoScanStep" class="text-xs font-bold text-white">Reading Candlesticks...</div><div class="w-full h-1.5 rounded-full bg-white/10 overflow-hidden"><div id="photoScanBar" class="h-full pv-bg transition-all duration-300" style="width: 25%"></div></div></div></div></div>
        <div id="dropZone2" class="border-2 border-dashed border-white/15 hover:border-red-500/60 rounded-xl p-3 text-center cursor-pointer bg-[#06070a]"><input id="fileInput2" type="file" accept="image/*" class="hidden" /><div id="dropPlaceholder2" class="py-2"><div class="text-[11px] font-bold text-slate-200 uppercase">2. Higher Timeframe Bias (Optional • H4 / D1)</div></div><div id="previewContainer2" class="hidden space-y-1.5"><div class="flex justify-between text-[11px]"><span class="pv-text font-semibold">HTF Chart ✓</span><button id="btnClearImg2" type="button" class="text-rose-400">Remove</button></div><img id="previewFull2" class="w-full max-h-36 object-contain rounded-lg bg-black" /></div></div>
        <button id="btnScan" disabled class="w-full py-3 rounded-xl font-extrabold text-sm pv-bg disabled:opacity-40 text-white uppercase tracking-wider"><span id="scanBtnText">Analyze Photo</span></button>
        <p id="errorBox" class="hidden text-xs text-rose-300 bg-rose-950/50 border border-rose-500/40 rounded-xl p-3"></p>
      </div>
    </section>

    <!-- TAB 4: SIGNALS -->
    <section id="tab-signals" class="hidden space-y-4">
      <div class="pv-card pv-border rounded-2xl p-4 space-y-3">
        <div class="flex items-center justify-between gap-2"><div><div id="badgePairTf" class="text-base font-extrabold mono text-white">WAITING FOR SCAN</div><div id="lblTimeframesUsed" class="text-[10px] text-slate-400 mono">ICT + SMC + CRT Analysis</div></div><div class="flex items-center gap-2"><span id="badgeSignal" class="px-3.5 py-1 rounded-full text-xs font-extrabold tracking-wide bg-slate-800 text-slate-300 border border-white/10">WAIT</span><button onclick="speakCurrentSignal()" class="px-2.5 py-1 rounded-full text-[11px] font-bold pv-bg text-white">🔊</button></div></div>
        <div><div class="flex justify-between text-[10px] uppercase font-bold mb-1"><span class="text-slate-400">Win Probability</span><span id="lblProbPct" class="mono pv-text">0%</span></div><div class="w-full h-2 rounded-full bg-white/10 overflow-hidden"><div id="barProb" class="h-full pv-bg transition-all duration-500" style="width: 0%"></div></div></div>
        <p id="lblSummary" class="text-xs text-slate-200 leading-relaxed">Scan a pair in Scanner or start Villain on Home.</p>
        <div class="space-y-2 text-xs">
          <div class="bg-[#06070a] border border-white/10 rounded-xl p-3"><div class="text-[10px] font-bold uppercase tracking-wider pv-text mb-1">Trend &amp; Structure</div><ul id="listTrend" class="space-y-1 text-slate-300 text-[11px]"><li>—</li></ul></div>
          <div class="bg-[#06070a] border border-white/10 rounded-xl p-3"><div class="text-[10px] font-bold uppercase tracking-wider pv-text mb-1">Key Zones &amp; Triggers</div><ul id="listZones" class="space-y-1 text-slate-300 text-[11px]"><li>—</li></ul></div>
        </div>
        <div class="grid grid-cols-2 gap-2 text-xs">
          <div class="bg-[#06070a] border border-white/10 rounded-xl p-2.5"><div class="text-[10px] text-slate-400 uppercase">Entry</div><input id="outEntry" type="number" step="any" placeholder="—" class="w-full bg-transparent text-white mono font-bold text-sm focus:outline-none" /></div>
          <div class="bg-rose-950/30 border border-rose-500/40 rounded-xl p-2.5"><div class="text-[10px] text-rose-400 uppercase">Stop Loss</div><input id="outSL" type="number" step="any" placeholder="—" class="w-full bg-transparent text-rose-300 mono font-bold text-sm focus:outline-none" /></div>
          <div class="bg-emerald-950/30 border border-emerald-500/40 rounded-xl p-2.5"><div class="text-[10px] text-emerald-400 uppercase">Take Profit</div><input id="outTP" type="number" step="any" placeholder="—" class="w-full bg-transparent text-emerald-300 mono font-bold text-sm focus:outline-none" /></div>
          <div class="bg-[#06070a] border border-white/10 rounded-xl p-2.5"><div class="text-[10px] text-slate-400 uppercase">R:R / TP1 BE</div><div id="outRR" class="mono font-bold text-sm pv-text mt-0.5">—</div></div>
        </div>
        <div class="pt-2 border-t border-white/10 space-y-2">
          <div class="grid grid-cols-3 gap-2 text-xs">
            <input id="inpExecSymbol" type="text" list="brokerSymbolsList" value="XAUUSDm" class="col-span-1 bg-[#06070a] border border-white/10 rounded-lg px-2 py-1.5 mono text-white font-semibold" /><datalist id="brokerSymbolsList"></datalist>
            <input id="inpExecLot" type="number" step="0.01" value="0.01" title="Lot" class="bg-[#06070a] border border-white/10 rounded-lg px-2 py-1.5 mono text-white text-center" />
            <input id="inpExecCount" type="number" min="1" max="10" value="2" title="Orders" class="bg-[#06070a] border border-white/10 rounded-lg px-2 py-1.5 mono text-white text-center font-bold" />
          </div>
          <div id="lblSymbolMatchNote" class="hidden text-[10px] mono"></div>
          <button id="btnExecMt5" class="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 text-white text-xs font-bold">⚡ Execute Orders Simultaneously on MT5</button>
        </div>
      </div>
      <div class="pv-card rounded-2xl p-4 space-y-2"><div class="flex justify-between items-center"><h3 class="text-xs font-bold uppercase text-white">Recent Signals</h3><button id="btnClearHistory" class="text-[11px] text-slate-400">Clear</button></div><div id="historyList" class="space-y-1.5 text-xs text-slate-400">No scans yet.</div></div>
    </section>

    <!-- TAB 5: SETTINGS -->
    <section id="tab-settings" class="hidden space-y-4">
      <div class="pv-card pv-border rounded-2xl p-4 space-y-3 text-xs">
        <div class="flex justify-between items-center"><h2 class="text-sm font-bold text-white">📜 Villain Strategy Scripts</h2><button onclick="openStrategyModal()" class="pv-text font-bold text-[11px]">Open Script Editor ↗</button></div>
        <p class="text-[11px] text-slate-400">Full ICT + Full SMC + Full CRT rules are pre-loaded. Tap above to view or edit anytime.</p>
      </div>

      <div class="pv-card rounded-2xl p-4 space-y-3 text-xs">
        <h2 class="text-sm font-bold text-white">📲 Install App Icon Files</h2>
        <div class="grid grid-cols-2 gap-2">
          <button onclick="downloadAppIcon(192)" class="py-2 rounded-xl pv-bg text-white font-bold">1. Save icon-192.png</button>
          <button onclick="downloadAppIcon(512)" class="py-2 rounded-xl pv-bg text-white font-bold">2. Save icon-512.png</button>
        </div>
      </div>

      <div class="pv-card rounded-2xl p-4 space-y-3 text-xs">
        <div class="flex justify-between items-center"><h2 class="text-sm font-bold text-white">1. AI Engine &amp; Test</h2><button id="btnFetchModels" type="button" class="text-[11px] pv-text font-semibold">Fetch Models</button></div>
        <div class="grid grid-cols-2 gap-2"><select id="selProvider" class="bg-[#06070a] border border-white/10 rounded-xl px-2.5 py-2 text-white"><option value="gemini">Google Gemini</option><option value="openai">OpenAI</option></select><input id="inpModel" type="text" value="gemini-3.5-flash-lite" list="modelSuggestions" class="bg-[#06070a] border border-white/10 rounded-xl px-2.5 py-2 mono text-white" /><datalist id="modelSuggestions"><option value="gemini-3.5-flash-lite"></option><option value="gemini-3.7-flash"></option><option value="gemini-3.8-flash"></option><option value="gemini-3.6-flash"></option></datalist></div>
        <input id="inpApiKey" type="password" placeholder="Paste Gemini API Key (AIza...)..." class="w-full bg-[#06070a] border border-white/10 rounded-xl px-3 py-2 mono text-white" />
        <button id="btnTestApi" type="button" class="w-full py-2 rounded-xl pv-bg text-white font-bold text-xs">Test API Key Connection</button>
        <div id="lblApiTestStatus" class="hidden text-[11px] p-2 rounded-lg bg-[#06070a] border border-white/10"></div>
      </div>

      <div class="pv-card rounded-2xl p-4 space-y-3 text-xs">
        <h2 class="text-sm font-bold text-white">2. Theme Color, Avatar &amp; Your Name</h2>
        <div class="grid grid-cols-4 gap-2 text-center text-[10px]">
          <button onclick="setThemeColor('#ef4444')" class="p-2 rounded-xl bg-white/5 border border-white/10"><span class="block w-6 h-6 mx-auto rounded-full bg-[#ef4444] mb-1"></span>Red</button>
          <button onclick="setThemeColor('#ec4899')" class="p-2 rounded-xl bg-white/5 border border-white/10"><span class="block w-6 h-6 mx-auto rounded-full bg-[#ec4899] mb-1"></span>Pink</button>
          <button onclick="setThemeColor('#3b82f6')" class="p-2 rounded-xl bg-white/5 border border-white/10"><span class="block w-6 h-6 mx-auto rounded-full bg-[#3b82f6] mb-1"></span>Blue</button>
          <button onclick="setThemeColor('#10b981')" class="p-2 rounded-xl bg-white/5 border border-white/10"><span class="block w-6 h-6 mx-auto rounded-full bg-[#10b981] mb-1"></span>Green</button>
        </div>
        <div class="grid grid-cols-2 gap-2">
          <div class="bg-[#06070a] border border-white/10 rounded-xl px-3 py-2"><label class="text-[10px] text-slate-400 block">Bot Name</label><input id="inpBrandName" type="text" value="VILLAIN PRO" class="w-full bg-transparent text-white font-bold focus:outline-none" /></div>
          <div class="bg-[#06070a] border border-white/10 rounded-xl px-3 py-2"><label class="text-[10px] text-slate-400 block">Your Name</label><input id="inpUserName" type="text" value="Eric" class="w-full bg-transparent text-white font-bold focus:outline-none" /></div>
        </div>
        <div class="flex items-center justify-between bg-[#06070a] border border-white/10 rounded-xl px-3 py-2"><span class="text-slate-300">Custom Color</span><input id="inpCustomColor" type="color" value="#ef4444" class="w-10 h-7 bg-transparent border-0 cursor-pointer" /></div>
        <div class="flex items-center justify-between bg-[#06070a] border border-white/10 rounded-xl px-3 py-2"><span class="text-slate-300">Upload Hero Photo</span><label class="px-2.5 py-1 rounded-lg pv-bg text-white font-semibold cursor-pointer">Upload<input id="inpHeroUpload" type="file" accept="image/*" class="hidden" /></label></div>
        <div class="flex items-center justify-between"><span class="text-slate-300">Voice Readout</span><button id="btnToggleVoiceAcc" onclick="toggleVoice()" class="px-3 py-1 rounded-lg bg-white/10 text-white font-semibold">🔊 ON</button></div>
      </div>

      <div class="pv-card rounded-2xl p-4 space-y-2 text-xs">
        <div class="flex justify-between items-center"><h2 class="text-sm font-bold text-white">3. SAST Killzones &amp; News</h2><span id="lblSastClock" class="mono pv-text font-bold">--:-- SAST</span></div>
        <div id="lblSessionAdvice" class="text-[11px] text-white bg-[#06070a] p-2 rounded-lg">—</div>
        <div id="upcomingNewsList" class="space-y-1 text-[11px] text-slate-300">Loading calendar...</div>
      </div>
    </section>
  </main>

  <div id="configModal" class="hidden fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
    <div class="pv-card pv-border rounded-3xl max-w-sm w-full p-5 space-y-3.5 text-xs">
      <div class="flex justify-between items-center"><h3 id="cfgModalTitle" class="text-base font-black uppercase text-white tracking-wider">XAUUSD</h3><button onclick="el('configModal').classList.add('hidden')" class="text-slate-400 text-sm">✕</button></div>
      <div><label class="block text-[10px] uppercase text-slate-400 mb-1">Symbol</label><select id="cfgSymbol" class="w-full bg-[#06070a] border border-white/15 rounded-xl px-3 py-2.5 text-white font-bold"><option value="XAUUSD">XAUUSD (Gold)</option><option value="USTEC">USTEC (NAS100)</option><option value="US30">US30</option><option value="DE30">DE30 (GER30)</option><option value="GBPJPY">GBPJPY</option><option value="EURUSD">EURUSD</option><option value="GBPUSD">GBPUSD</option><option value="AUDUSD">AUDUSD</option><option value="BTCUSD">BTCUSD</option><option value="V75">V75 (Deriv)</option><option value="V75(1s)">V75 (1s)</option><option value="V100">V100 (Deriv)</option><option value="STEP">STEP (Step Index)</option></select></div>
      <div class="grid grid-cols-2 gap-2"><div><label class="block text-[10px] uppercase text-slate-400 mb-1">Lot Size</label><input id="cfgLot" type="number" step="0.01" value="0.01" class="w-full bg-[#06070a] border border-white/15 rounded-xl px-3 py-2.5 mono text-white font-bold" /></div><div><label class="block text-[10px] uppercase text-slate-400 mb-1">Simultaneous Trades</label><input id="cfgMaxTrades" type="number" min="1" max="10" value="2" class="w-full bg-[#06070a] border border-white/15 rounded-xl px-3 py-2.5 mono text-white font-bold" /></div></div>
      <div><label class="block text-[10px] uppercase text-slate-400 mb-1">Execution Type</label><select id="cfgExecType" class="w-full bg-[#06070a] border border-white/15 rounded-xl px-3 py-2.5 text-white font-bold"><option value="BOTH">BOTH (Follow True Trend)</option><option value="BUY_ONLY">BUY ONLY</option><option value="SELL_ONLY">SELL ONLY</option></select></div>
      <div><label class="block text-[10px] uppercase text-slate-400 mb-1">Trade Mode</label><select id="cfgTradeMode" class="w-full bg-[#06070a] border border-white/15 rounded-xl px-3 py-2.5 text-white font-bold"><option value="SCALPING">SCALP — 15m / 1H</option><option value="INTRADAY">INTRADAY — 30m / 4H</option><option value="SWING">SWING — 1H / 4H</option><option value="DAILY">DAILY — 4H / 1D</option></select></div>
      <label class="flex items-center justify-between bg-[#06070a] border border-white/10 rounded-xl p-2.5 text-[11px] cursor-pointer"><span class="text-slate-200">Auto-Move SL to Breakeven at +1R</span><input id="cfgAutoBe" type="checkbox" checked class="accent-red-500 scale-110" /></label>
      <button onclick="saveSymbolConfig()" class="w-full py-3 rounded-xl pv-bg text-white font-extrabold uppercase tracking-wider">CONFIGURE SYMBOL</button>
    </div>
  </div>

  <!-- EDITABLE SCRIPT MODAL -->
  <div id="strategyModal" class="hidden fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
    <div class="pv-card pv-border rounded-2xl max-w-md w-full p-4 space-y-3 text-xs">
      <div class="flex justify-between items-center"><h3 class="text-sm font-bold text-white">Villain's Active Strategy Script</h3><button onclick="el('strategyModal').classList.add('hidden')" class="text-slate-400">✕</button></div>
      <p class="text-[11px] text-slate-400">Combined Full ICT + Full SMC + Full CRT rules:</p>
      <textarea id="txtBotScript" rows="11" class="w-full bg-[#06070a] border border-white/15 rounded-xl p-2.5 mono text-[11px] text-slate-200 focus:outline-none"></textarea>
      <div class="flex justify-between items-center"><button onclick="resetBotScript()" class="text-amber-400 font-semibold">Reset Default</button><button onclick="saveBotScript()" class="px-4 py-2 rounded-xl pv-bg text-white font-bold">Save Script</button></div>
    </div>
  </div>

  <div id="aiModal" class="hidden fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
    <div class="pv-card pv-border rounded-2xl max-w-md w-full p-4 flex flex-col h-[78vh]">
      <div class="flex justify-between items-center pb-2 border-b border-white/10"><div><h3 class="text-sm font-bold text-white">Villain — Eric's AI Mentor</h3><p class="text-[10px] text-slate-400">Ask about NFP, FOMC, CPI, V75, Gold or Last Scan</p></div><div class="flex gap-2"><button onclick="stopSpeaking()" class="text-[10px] px-2 py-1 rounded bg-white/10 text-slate-300">Mute</button><button onclick="el('aiModal').classList.add('hidden')" class="text-slate-400 text-sm">✕</button></div></div>
      <div id="chatMessages" class="flex-1 overflow-y-auto py-3 space-y-2 text-xs"><div class="p-3 rounded-xl bg-white/5 border border-white/10 text-slate-200"><strong class="pv-text block mb-1">Villain</strong>Hey Eric! Ask me anything about NFP, FOMC, CPI, Gold, NAS100, Synthetics, entries, SLs, or TPs!</div></div>
      <div class="flex gap-2 pt-2 items-center"><button id="btnMic" type="button" class="w-10 h-10 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center">🎤</button><input id="inpChat" type="text" placeholder="Talk or type to Villain..." class="flex-1 bg-[#06070a] border border-white/15 rounded-xl px-3 py-2 text-xs text-white focus:outline-none" /><button id="btnSendChat" class="px-3.5 py-2 rounded-xl pv-bg text-white text-xs font-bold">Send</button></div>
      <div id="micStatus" class="hidden text-[10px] pv-text pt-1 text-center font-semibold">Listening...</div>
    </div>
  </div>

  <nav class="fixed bottom-3 left-1/2 -translate-x-1/2 w-[calc(100%-24px)] max-w-md z-40 pv-glass-nav rounded-2xl px-2 py-1.5 shadow-2xl">
    <div class="grid grid-cols-5 gap-1">
      <button id="nav-metatrader" onclick="switchTab('metatrader')" class="nav-btn flex flex-col items-center py-1.5 rounded-xl text-slate-400"><svg class="w-4 h-4 mb-0.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6"/></svg><span class="text-[10px] font-semibold">MetaTrader</span></button>
      <button id="nav-scanner" onclick="switchTab('scanner')" class="nav-btn flex flex-col items-center py-1.5 rounded-xl text-slate-400"><svg class="w-4 h-4 mb-0.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M4 8V6a2 2 0 012-2h2M4 16v2a2 2 0 002 2h2m8-16h2a2 2 0 012 2v2m-4 12h2a2 2 0 002-2v-2"/></svg><span class="text-[10px] font-semibold">Scanner</span></button>
      <button id="nav-home" onclick="switchTab('home')" class="nav-btn flex flex-col items-center py-1.5 rounded-xl pv-text bg-white/10"><svg class="w-4 h-4 mb-0.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"/></svg><span class="text-[10px] font-semibold">Home</span></button>
      <button id="nav-signals" onclick="switchTab('signals')" class="nav-btn flex flex-col items-center py-1.5 rounded-xl text-slate-400"><svg class="w-4 h-4 mb-0.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"/></svg><span class="text-[10px] font-semibold">Signals</span></button>
      <button id="nav-settings" onclick="switchTab('settings')" class="nav-btn flex flex-col items-center py-1.5 rounded-xl text-slate-400"><svg class="w-4 h-4 mb-0.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"/><circle cx="12" cy="12" r="3"/></svg><span class="text-[10px] font-semibold">Settings</span></button>
    </div>
  </nav>

  <script>
    if ('serviceWorker' in navigator) { navigator.serviceWorker.register('./sw.js').catch(()=>{}); }
    let deferredPrompt = null;
    window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredPrompt = e; document.getElementById('btnInstallApp').classList.remove('hidden'); });
    document.getElementById('btnInstallApp').addEventListener('click', async () => { if(!deferredPrompt)return; deferredPrompt.prompt(); await deferredPrompt.userChoice; deferredPrompt=null; document.getElementById('btnInstallApp').classList.add('hidden'); });

    function downloadAppIcon(size) {
      const canvas = document.createElement('canvas'); canvas.width = size; canvas.height = size;
      const ctx = canvas.getContext('2d'); const heroData = localStorage.getItem('pv_hero_img');
      const finish = () => { const a = document.createElement('a'); a.download = `icon-${size}.png`; a.href = canvas.toDataURL('image/png'); a.click(); showToast('Icon Saved', `icon-${size}.png downloaded`); };
      if (heroData) { const img = new Image(); img.onload = () => { ctx.drawImage(img, 0, 0, size, size); finish(); }; img.src = heroData; }
      else {
        ctx.fillStyle = '#050507'; ctx.fillRect(0, 0, size, size); ctx.strokeStyle = '#ef4444'; ctx.lineWidth = size * 0.06;
        ctx.beginPath(); ctx.arc(size/2, size/2, size*0.38, 0, Math.PI*2); ctx.stroke();
        ctx.fillStyle = '#ef4444'; ctx.font = `bold ${size*0.35}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('V', size/2, size/2); finish();
      }
    }

    const DEFAULT_SCRIPT = `I am Villain, Eric's disciplined Trend-Following ICT + SMC + CRT Trading Robot & Chart Scanner:

1. TREND & STRUCTURE LOCK:
- Follow active HTF & LTF EMA 50/200 trend and HH/HL (Bullish) or LH/LL (Bearish) structure. Never fight strong HTF trend unless a clear liquidity sweep + displacement CHoCH/MSS confirms a reversal.

2. FULL ICT (INNER CIRCLE TRADER):
- Liquidity: Track BSL/SSL, Equal Highs/Lows (EQH/EQL), Previous Day High/Low (PDH/PDL), and Asian/London session highs/lows.
- Power of 3 (PO3): Look for Accumulation -> Judas Sweep (Manipulation) -> Distribution, including Silver Bullet FVGs.
- PD Arrays & OTE: Trade Fair Value Gaps (FVG), Inversion FVGs (IFVG), Breaker Blocks, and Optimal Trade Entry (61.8%-70.5%-78.6% Fib) ONLY in Discount (<50%) for BUY or Premium (>50%) for SELL.

3. FULL SMC (SMART MONEY CONCEPTS):
- Confirm Break of Structure (BOS) for continuation or Change of Character (CHoCH) for reversals, Inducement (IDM) sweeps, fresh Order Blocks (OB), Mitigation Blocks, and Supply/Demand imbalances.

4. FULL CRT (CANDLE RANGE THEORY):
- Check single-candle and Consolidation Box Range Sweeps: when price wicks past the previous H1/H4 candle or Range High/Low (Turtle Soup) and closes back inside the range with displacement/engulfing.
- Target the 50% CRT midpoint for TP1 (early profit lock) and the opposite end of the CRT candle/range for TP2.

5. EXECUTION & RISK:
- Place SL safely outside the swept wick or Order Block. When opening 2+ trades simultaneously, Trade 1 banks at TP1 (55% of move / 50% CRT) and Trade 2+ rides to full TP2 with Auto-Breakeven at +1R.`;

    const JSON_SCHEMA = `Return ONLY valid JSON:
{
  "symbol": "string",
  "timeframe": "string",
  "timeframes_analyzed": "string",
  "signal": "BUY" | "SELL" | "WAIT",
  "win_probability": number (0-100),
  "summary": "2-3 sentence summary",
  "trend_and_structure": ["bullet 1", "bullet 2"],
  "key_zones": ["bullet 1", "bullet 2"],
  "entry_price": number | null,
  "stop_loss": number | null,
  "take_profit": number | null
}`;

    const SA_BROKERS = {
      exness:      { servers: ['Exness-MT5Real9', 'Exness-MT5Trial9', 'Exness-MT5Real', 'Exness-MT5Trial'], suffix: 'm' },
      deriv:       { servers: ['Deriv-Server', 'Deriv-Demo', 'Deriv-Server-02'], suffix: '' },
      weltrade:    { servers: ['Weltrade-Live', 'Weltrade-Demo'], suffix: '' },
      hfm:         { servers: ['HFMarketsSA-Live', 'HFMarketsSA-Demo', 'HFMarketsGlobal-Live'], suffix: '' },
      xm:          { servers: ['XMGlobal-MT5', 'XMGlobal-MT5 2', 'XMGlobal-MT5 3'], suffix: '' },
      tickmill:    { servers: ['Tickmill-Live', 'Tickmill-Demo'], suffix: '' },
      pepperstone: { servers: ['Pepperstone-MT5-Live01', 'Pepperstone-Demo'], suffix: '' },
      vantage:     { servers: ['VantageInternational-Live', 'VantageInternational-Demo'], suffix: '' },
      fbs:         { servers: ['FBS-Real', 'FBS-Demo'], suffix: '' },
      justmarkets: { servers: ['JustMarkets-Live', 'JustMarkets-Demo'], suffix: '' },
      octa:        { servers: ['OctaFX-Real', 'OctaFX-Demo'], suffix: '' },
      custom:      { servers: [], suffix: '' }
    };

    const DERIV_MAP = { V75: 'R_75', 'V75(1S)': '1HZ75V', V100: 'R_100', V50: 'R_50', V25: 'R_25', V10: 'R_10', STEP: 'STPUSD' };
    const TF_SECONDS = { '1m': 60, '5m': 300, '15m': 900, '30m': 1800, '1h': 3600, '4h': 14400, '1d': 86400 };
    const SYMBOL_ALIASES = {
      NAS100: ['USTECm', 'USTEC', 'NAS100m', 'NAS100', 'US100m', 'US100', 'USTECc'],
      USTEC:  ['USTECm', 'USTEC', 'NAS100m', 'NAS100', 'US100m', 'US100', 'USTECc'],
      US30:   ['US30m', 'US30', 'DJ30m', 'US30Cash', 'US30c'],
      DE30:   ['DE30m', 'DE30', 'GER40m', 'GER40', 'GER30m', 'GER30'],
      XAUUSD: ['XAUUSDm', 'XAUUSDc', 'XAUUSD', 'GOLDm', 'GOLD'],
      BTCUSD: ['BTCUSDm', 'BTCUSD', 'BTCUSDc'],
      V75:    ['Volatility 75 Index', 'Volatility 75', 'R_75'],
      'V75(1S)': ['Volatility 75 (1s) Index', '1HZ75V'],
      V100:   ['Volatility 100 Index', 'R_100'],
      STEP:   ['Step Index', 'STPUSD']
    };
    const FEED_ALIASES = { USTEC: ['USTEC', 'US100', 'NAS100', 'NDX'], DE30: ['DE30', 'GER40', 'GER30'], US30: ['US30', 'DJ30'] };

    const el = (id) => document.getElementById(id);
    let imgs = { 1: null, 2: null };
    let activeRobotConfig = JSON.parse(localStorage.getItem('gv_cfg2') || 'null') || { symbol: 'XAUUSD', lot: 0.01, maxTrades: 2, execType: 'BOTH', tradeMode: 'SWING', autoBe: true };
    let mt5Platform = localStorage.getItem('gv_plat') || 'mt5';
    let currentSignalDir = "WAIT", voiceEnabled = localStorage.getItem('pv_voice') !== '0';
    let lastScanData = JSON.parse(localStorage.getItem('pv_ict_scan') || 'null');
    let chatHistory = [], fetchedGeminiModels = JSON.parse(localStorage.getItem('bp_gemini_models') || '[]');
    let recognition = null, isListening = false;
    let lwChart = null, candleSeries = null, ema50Series = null, ema200Series = null, liveBarsCache = [], priceLines = [];
    let metaRpcConn = null, brokerSymbols = [], upcomingNewsCache = [], autoBotTimer = null, wakeLockObj = null;

    function getSastHour() {
      const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Johannesburg', hour: '2-digit', hour12: false }).formatToParts(new Date());
      return parseInt(parts.find(p => p.type === 'hour')?.value || '12', 10);
    }

    function getGreetingText() {
      const h = getSastHour(), user = (el('inpUserName')?.value || 'Eric').trim();
      if (h >= 5 && h < 12) return `Good morning ${user}! Villain is online and ready.`;
      if (h >= 12 && h < 17) return `Good afternoon ${user}! Villain is online and ready.`;
      return `Good evening ${user}! Villain is online and ready.`;
    }

    function speakGreeting(force = false) {
      const msg = getGreetingText();
      el('lblGreetingBanner').textContent = `👋 ${msg}`;
      if (force) { const p = voiceEnabled; voiceEnabled = true; speakText(msg); voiceEnabled = p; }
      else speakText(msg);
    }

    function syncHomeControls() {
      const c = activeRobotConfig;
      el('btnModeScalp').className    = c.tradeMode === 'SCALPING' ? 'py-2 rounded-xl pv-bg text-white' : 'py-2 rounded-xl bg-white/5 border border-white/10 text-slate-300';
      el('btnModeIntraday').className = c.tradeMode === 'INTRADAY' ? 'py-2 rounded-xl pv-bg text-white' : 'py-2 rounded-xl bg-white/5 border border-white/10 text-slate-300';
      el('btnModeSwing').className    = c.tradeMode === 'SWING' || c.tradeMode === 'DAILY' ? 'py-2 rounded-xl pv-bg text-white' : 'py-2 rounded-xl bg-white/5 border border-white/10 text-slate-300';
      el('btnDirBuy').className  = c.execType === 'BUY_ONLY'  ? 'py-2 rounded-xl pv-bg text-white' : 'py-2 rounded-xl bg-white/5 border border-white/10 text-slate-300';
      el('btnDirBoth').className = c.execType === 'BOTH'      ? 'py-2 rounded-xl pv-bg text-white' : 'py-2 rounded-xl bg-white/5 border border-white/10 text-slate-300';
      el('btnDirSell').className = c.execType === 'SELL_ONLY' ? 'py-2 rounded-xl pv-bg text-white' : 'py-2 rounded-xl bg-white/5 border border-white/10 text-slate-300';
      el('inpHomeLot').value = c.lot; el('inpHomeTrades').value = c.maxTrades; el('inpExecCount').value = c.maxTrades;
      el('lblMiniBotPair').textContent = `${c.symbol} (${c.tradeMode} ×${c.maxTrades})`;
      el('selectedSymbolsBar').innerHTML = `<button onclick="openConfigModal('${c.symbol}')" class="px-3.5 py-1.5 rounded-full bg-black/70 border pv-border text-[11px] mono text-white font-bold flex items-center gap-2 backdrop-blur-md"><span>${c.symbol}</span><span class="pv-text">•</span><span>${c.tradeMode}</span><span class="pv-text">•</span><span>×${c.maxTrades}</span><span class="pv-text">•</span><span>${c.lot}</span></button>`;
    }

    function quickSetMode(m) { activeRobotConfig.tradeMode = m; localStorage.setItem('gv_cfg2', JSON.stringify(activeRobotConfig)); syncHomeControls(); showToast('Mode Updated', m); }
    function quickSetDir(d)  { activeRobotConfig.execType  = d; localStorage.setItem('gv_cfg2', JSON.stringify(activeRobotConfig)); syncHomeControls(); showToast('Direction Updated', d); }
    el('inpHomeLot').addEventListener('input', () => { activeRobotConfig.lot = parseFloat(el('inpHomeLot').value)||0.01; localStorage.setItem('gv_cfg2', JSON.stringify(activeRobotConfig)); syncHomeControls(); });
    el('inpHomeTrades').addEventListener('input', () => { activeRobotConfig.maxTrades = Math.max(1, parseInt(el('inpHomeTrades').value||'1',10)); localStorage.setItem('gv_cfg2', JSON.stringify(activeRobotConfig)); syncHomeControls(); });

    function toggleHomeSymbols(which) {
      el('btnViewSelected').className = which === 'selected' ? 'px-3.5 py-1.5 rounded-full pv-bg text-white shadow-lg' : 'px-3.5 py-1.5 rounded-full bg-black/60 border border-white/20 text-slate-200';
      el('btnViewAllowed').className  = which === 'allowed'  ? 'px-3.5 py-1.5 rounded-full pv-bg text-white shadow-lg' : 'px-3.5 py-1.5 rounded-full bg-black/60 border border-white/20 text-slate-200';
      el('selectedSymbolsBar').classList.toggle('hidden', which !== 'selected');
      el('allowedSymbolsPanel').classList.toggle('hidden', which !== 'allowed');
    }

    function openConfigModal(sym) {
      el('cfgSymbol').value = sym || activeRobotConfig.symbol; el('cfgModalTitle').textContent = el('cfgSymbol').value;
      el('cfgLot').value = activeRobotConfig.lot; el('cfgMaxTrades').value = activeRobotConfig.maxTrades;
      el('cfgExecType').value = activeRobotConfig.execType; el('cfgTradeMode').value = activeRobotConfig.tradeMode;
      el('cfgAutoBe').checked = activeRobotConfig.autoBe !== false; el('configModal').classList.remove('hidden');
    }
    el('cfgSymbol').addEventListener('change', () => el('cfgModalTitle').textContent = el('cfgSymbol').value);
    function saveSymbolConfig() {
      activeRobotConfig = { symbol: el('cfgSymbol').value, lot: parseFloat(el('cfgLot').value)||0.01, maxTrades: Math.max(1, parseInt(el('cfgMaxTrades').value||'1',10)), execType: el('cfgExecType').value, tradeMode: el('cfgTradeMode').value, autoBe: el('cfgAutoBe').checked };
      localStorage.setItem('gv_cfg2', JSON.stringify(activeRobotConfig)); el('configModal').classList.add('hidden'); syncHomeControls(); showToast('Configured', `${activeRobotConfig.symbol}`);
    }

    function openStrategyModal() { el('strategyModal').classList.remove('hidden'); }
    function saveBotScript() { localStorage.setItem('gv_script2', el('txtBotScript').value); el('strategyModal').classList.add('hidden'); showToast('Saved', 'Villain script updated'); }
    function resetBotScript() { el('txtBotScript').value = DEFAULT_SCRIPT; }

    function fetchDerivCandles(derivSym, tf, limit = 160) {
      return new Promise((resolve, reject) => {
        const gran = TF_SECONDS[tf] || 900, ws = new WebSocket('wss://ws.derivws.com/websockets/v3?app_id=1089');
        const timeout = setTimeout(() => { try{ws.close();}catch(e){} reject(new Error('Deriv timeout')); }, 7000);
        ws.onopen = () => ws.send(JSON.stringify({ ticks_history: derivSym, adjust_start_time: 1, count: limit, end: 'latest', granularity: gran, style: 'candles' }));
        ws.onmessage = (evt) => {
          clearTimeout(timeout);
          try { const d = JSON.parse(evt.data); ws.close(); if(d.error)return reject(new Error(d.error.message)); resolve((d.candles||[]).map(c=>({time:Number(c.epoch),open:Number(c.open),high:Number(c.high),low:Number(c.low),close:Number(c.close)})).sort((a,b)=>a.time-b.time)); } catch(e){reject(e);}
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
            const data = await res.json(), map = new Map();
            for (const b of (data.bars || [])) { const t = Math.floor(Date.parse(b.openTime)/1000); if(!isNaN(t)) map.set(t,{time:t,open:Number(b.open),high:Number(b.high),low:Number(b.low),close:Number(b.close)}); }
            const arr = Array.from(map.values()).sort((a,b)=>a.time-b.time);
            if (arr.length) return arr;
          }
        } catch(e){}
      }
      if (clean === 'BTCUSD' || clean === 'ETHUSD') {
        const r = await fetch(`https://api.binance.com/api/v3/klines?symbol=${clean==='BTCUSD'?'BTCUSDT':'ETHUSDT'}&interval=${encodeURIComponent(tf)}&limit=${limit}`);
        if (r.ok) return (await r.json()).map(x=>({time:Math.floor(x[0]/1000),open:Number(x[1]),high:Number(x[2]),low:Number(x[3]),close:Number(x[4])}));
      }
      throw new Error(`Feed unavailable for ${clean}. Use Upload Screenshot.`);
    }

    function calcEmaVal(closes, period) { const k=2/(period+1); let e=closes[0]; for(let i=1;i<closes.length;i++)e=closes[i]*k+e*(1-k); return e; }
    function addAutoLog(msg) { const t = new Date().toLocaleTimeString(); el('autoBotLog').innerHTML = `<div><span class="pv-text">[${t}]</span> ${msg}</div>` + el('autoBotLog').innerHTML; }
    function minimizeConsole() { el('botConsoleCard').classList.add('hidden'); if (autoBotTimer) el('minimizedBotBar').classList.remove('hidden'); }
    async function requestKeepAwake() { try { if ('wakeLock' in navigator && !wakeLockObj) wakeLockObj = await navigator.wakeLock.request('screen'); } catch(e){} }

    function startAutoBot() {
      el('botConsoleCard').classList.remove('hidden'); el('minimizedBotBar').classList.add('hidden'); el('heroRing').classList.add('bot-active-ring');
      requestKeepAwake(); if (autoBotTimer) return;
      if (!metaRpcConn) addAutoLog('Note: Broker connecting or offline (check MetaTrader tab).');
      runAutoBotCycle(); autoBotTimer = setInterval(runAutoBotCycle, 60000);
      showToast('Villain Active', `${activeRobotConfig.symbol} ×${activeRobotConfig.maxTrades}`);
    }
    function stopAutoBot() {
      if (autoBotTimer) { clearInterval(autoBotTimer); autoBotTimer = null; }
      if (wakeLockObj) { try{wakeLockObj.release();}catch(e){} wakeLockObj = null; }
      el('heroRing').classList.remove('bot-active-ring'); el('minimizedBotBar').classList.add('hidden');
      addAutoLog('Villain stopped.'); showToast('Villain Stopped', 'Execution paused');
    }
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && autoBotTimer) { requestKeepAwake(); runAutoBotCycle(); } });

    async function executeParallelOrders(sym, lot, count, dir, entry, sl, tp) {
      const orders = [];
      const tp1Half = entry && tp ? Number((entry + (tp - entry) * 0.55).toFixed(Math.max(2, ((entry.toString().split('.')[1]||'').length)||2))) : tp;
      for (let i = 0; i < count; i++) {
        const thisTp = (count > 1 && i === 0) ? tp1Half : tp;
        orders.push(
          dir === 'BUY'
            ? metaRpcConn.createMarketBuyOrder(sym, lot, sl, thisTp, { comment: 'VillainBot' })
            : metaRpcConn.createMarketSellOrder(sym, lot, sl, thisTp, { comment: 'VillainBot' })
        );
      }
      return await Promise.all(orders);
    }

    async function runAutoBotCycle() {
      const key = el('inpApiKey').value.trim(); if (!key) { addAutoLog('Add Gemini Key under Settings first.'); return; }
      const cfg = activeRobotConfig;
      const [entryTf, biasTf, minRR, minProb] = cfg.tradeMode === 'SCALPING' ? ['15m', '1h', 1.2, 65] : cfg.tradeMode === 'INTRADAY' ? ['30m', '4h', 1.4, 68] : cfg.tradeMode === 'DAILY' ? ['4h', '1d', 1.6, 70] : ['1h', '4h', 1.5, 70];

      let sameSymbolPositions = [];
      if (metaRpcConn) {
        try {
          const allPos = (await metaRpcConn.getPositions()) || [], resolvedSym = resolveBrokerSymbol(cfg.symbol).symbol;
          sameSymbolPositions = allPos.filter(p => p.symbol.toUpperCase() === resolvedSym.toUpperCase());
          if (cfg.autoBe) {
            for (const p of sameSymbolPositions) {
              if (!p.stopLoss || !p.takeProfit) continue;
              const isBuy = (p.type || '').includes('BUY'), risk = Math.abs(p.openPrice - p.stopLoss);
              const slAlreadyBe = isBuy ? (p.stopLoss >= p.openPrice) : (p.stopLoss <= p.openPrice);
              if (!slAlreadyBe && risk > 0 && ((isBuy ? (p.currentPrice - p.openPrice) : (p.openPrice - p.currentPrice)) >= risk)) {
                await metaRpcConn.modifyPosition(p.id, p.openPrice, p.takeProfit);
                addAutoLog(`🛡️ Auto-Breakeven locked on ${p.symbol}!`);
              }
            }
          }
          if (sameSymbolPositions.length >= cfg.maxTrades) { addAutoLog(`Holding ${sameSymbolPositions.length}/${cfg.maxTrades} trades on ${resolvedSym}.`); return; }
        } catch(e){}
      }

      try {
        addAutoLog(`Scanning ${cfg.symbol} (${entryTf}/${biasTf} ${cfg.tradeMode})...`);
        const [entryBars, biasBars] = await Promise.all([fetchOhlcBars(cfg.symbol, entryTf, 210), fetchOhlcBars(cfg.symbol, biasTf, 210)]);
        const bCloses = biasBars.map(b=>b.close), eCloses = entryBars.map(b=>b.close);
        const bPrice = bCloses[bCloses.length-1], bEma50 = calcEmaVal(bCloses, 50), bEma200 = calcEmaVal(bCloses, 200);
        const ePrice = eCloses[eCloses.length-1], eEma50 = calcEmaVal(eCloses, 50);

        let allowedDir = 'NONE';
        if (bPrice > bEma50 && bEma50 > bEma200 && ePrice > eEma50) allowedDir = 'BUY';
        else if (bPrice < bEma50 && bEma50 < bEma200 && ePrice < eEma50) allowedDir = 'SELL';
        if (allowedDir === 'NONE') { addAutoLog(`Skipped ${cfg.symbol}: Waiting for clear ${biasTf} EMA 50/200 trend.`); return; }
        if (cfg.execType === 'BUY_ONLY' && allowedDir !== 'BUY') { addAutoLog(`Trend is SELL (blocked by BUY ONLY).`); return; }
        if (cfg.execType === 'SELL_ONLY' && allowedDir !== 'SELL') { addAutoLog(`Trend is BUY (blocked by SELL ONLY).`); return; }
        if (sameSymbolPositions.some(p => ((p.type||'').includes('BUY')?'BUY':'SELL') !== allowedDir)) { addAutoLog(`Blocked ${allowedDir}: Opposite trade open.`); return; }

        const scriptTxt = el('txtBotScript').value || DEFAULT_SCRIPT;
        const promptText = `Analyze LIVE ${cfg.symbol} (${entryTf} entry, ${biasTf} bias). LOCKED TREND = ${allowedDir} ONLY. Latest 30 ${entryTf} bars: ${entryBars.slice(-30).map(b=>`[O:${b.open},H:${b.high},L:${b.low},C:${b.close}]`).join(' ')}. Only output ${allowedDir} if clean ICT+SMC+CRT setup with R:R >= 1:${minRR}; else WAIT. Strict JSON.`;
        const rawText = await callGemini(el('inpModel').value.trim(), key, `${scriptTxt}\n\n${JSON_SCHEMA}`, [{role:'user',parts:[{text:promptText}]}], true);
        const match = rawText.match(/\{[\s\S]*\}/); if (!match) return;
        const parsed = JSON.parse(match[0]
