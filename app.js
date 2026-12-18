(function loadBots() {
  const s1 = document.createElement('script');
  s1.src = './endgame.js?v=6';
  s1.onload = function () {
    const s2 = document.createElement('script');
    s2.src = './villain.js?v=6';
    document.body.appendChild(s2);
  };
  document.body.appendChild(s1);
})();
