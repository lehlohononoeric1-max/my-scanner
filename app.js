window.switchTab = function (name) {
  ['home', 'metatrader', 'scanner', 'signals', 'settings'].forEach((t) => {
    document.getElementById('tab-' + t)?.classList.toggle('hidden', t !== name);
    const b = document.getElementById('nav-' + t);
    if (b) {
      b.className = t === name ? 'py-1.5 rounded-xl pv-text bg-white/10' : 'py-1.5 rounded-xl text-slate-400';
    }
  });
  window.scrollTo({ top: 0, behavior: 'smooth' });
};
window.SwitchTap = window.switchTab;

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.getRegistrations().then((r) => r.forEach((x) => x.unregister()));
}
if ('caches' in window) {
  caches.keys().then((k) => k.forEach((x) => caches.delete(x)));
}

(function loadBots() {
  const s1 = document.createElement('script');
  s1.src = './endgame.js?v=12';
  s1.onload = function () {
    const tryLoad = (names, idx) => {
      if (idx >= names.length) { alert('villian.js missing on GitHub!'); return; }
      const s = document.createElement('script');
      s.src = `./${names[idx]}?v=12`;
      s.onerror = () => tryLoad(names, idx + 1);
      s.onload = () => { if (typeof connectMt5 !== 'function') alert(`${names[idx]} cut off at bottom!`); };
      document.body.appendChild(s);
    };
    tryLoad(['villian.js', 'villain.js', 'Villain.js'], 0);
  };
  document.body.appendChild(s1);
})();
