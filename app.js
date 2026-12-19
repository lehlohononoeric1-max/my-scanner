window.onerror = function (msg, src, line) {
  const b = document.getElementById('errBanner');
  const file = (src || 'page').split('/').pop().split('?')[0];
  if (b) {
    b.textContent = `${file} (line ${line}): ${msg}`;
    b.classList.remove('hidden');
  }
};
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.getRegistrations().then((r) => r.forEach((x) => x.unregister()));
}
if ('caches' in window) {
  caches.keys().then((k) => k.forEach((x) => caches.delete(x)));
}
(function loadBots() {
  const s1 = document.createElement('script');
  s1.src = './endgame.js?v=10';
  s1.onload = function () {
    const tryLoad = (names, idx) => {
      if (idx >= names.length) { alert('villain.js / villian.js missing on GitHub!'); return; }
      const s = document.createElement('script');
      s.src = `./${names[idx]}?v=10`;
      s.onerror = () => tryLoad(names, idx + 1);
      s.onload = () => {
        if (typeof switchTab !== 'function') {
          alert(`${names[idx]} loaded, but was cut off / has an error inside it!`);
        }
      };
      document.body.appendChild(s);
    };
    tryLoad(['villain.js', 'villian.js', 'Villain.js'], 0);
  };
  document.body.appendChild(s1);
})();
