(function loadBots() {
  const s1 = document.createElement('script');
  s1.src = './endgame.js?v=7';
  s1.onerror = () => alert('endgame.js failed to load! Check filename.');
  s1.onload = function () {
    const s2 = document.createElement('script');
    s2.src = './villain.js?v=7';
    s2.onerror = () => alert('villain.js failed to load! Check filename is exact lowercase villain.js');
    document.body.appendChild(s2);
  };
  document.body.appendChild(s1);
})();
