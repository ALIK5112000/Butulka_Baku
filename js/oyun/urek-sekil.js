(function () {
  const IMG = 'images/bonus/';
  const SIRA = ['premium', 'vip', 'sandiq', 'cellek', 'qazan', 'kise', 'hediyye', 'urekler'];
  function tut() {
    const cards = document.querySelectorAll('.hs-overlay:not(.hs-vipov) .hs-grid .hs-card');
    if (cards.length < SIRA.length) return false;
    cards.forEach((c, i) => {
      const box = c.querySelector('.hs-img');
      if (!box || !SIRA[i]) return;
      const yeniSrc = IMG + SIRA[i] + '.png?v=1';
      const movcudImg = box.querySelector('img');
      if (!movcudImg || movcudImg.getAttribute('src') !== yeniSrc) {
        box.innerHTML = '<img src="' + yeniSrc + '" alt="" decoding="async" draggable="false">';
      }
      if (i === 2) c.classList.add('big');
      if (i === 4) { const t = c.querySelector('.hs-tag'); if (t) t.remove(); }
    });
    return true;
  }
  if (!tut()) {
    let n = 0;
    const t = setInterval(() => { if (tut() || ++n > 20) clearInterval(t); }, 100);
  }
})();
