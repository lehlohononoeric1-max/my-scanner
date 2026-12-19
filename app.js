if ('serviceWorker' in navigator) {
  navigator.serviceWorker.getRegistrations().then((regs) => {
    regs.forEach((r) => r.unregister());
  });
}
if ('caches' in window) {
  caches.keys().then((keys) => keys.forEach((k) => caches.delete(k)));
}
(function loadBots() {
  const s1 = document.createElement('script');
  s1.src = './endgame.js?v=8';
  s1.onerror = () => alert('Missing file on GitHub: endgame.js');
  s1.onload = function () {
    const s2 = document.createElement('script');
    s2.src = './villain.js?v=8';
    s2.onerror = () => alert('Missing file on GitHub: villain.js');
    document.body.appendChild(s2);
  };
  document.body.appendChild(s1);
})();
