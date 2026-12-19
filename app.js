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
  s1.src = './endgame.js?v=9';
  s1.onerror = () => alert('Missing file: endgame.js');
  s1.onload = function () {
    const s2 = document.createElement('script');
    s2.src = './villain.js?v=9';
    s2.onerror = function () {
      const s3 = document.createElement('script');
      s3.src = './villian.js?v=9';
      s3.onerror = function () {
        const s4 = document.createElement('script');
        s4.src = './Villain.js?v=9';
        s4.onerror = () => alert('Still missing! Please screenshot your GitHub file list.');
        document.body.appendChild(s4);
      };
      document.body.appendChild(s3);
    };
    document.body.appendChild(s2);
  };
  document.body.appendChild(s1);
})();
