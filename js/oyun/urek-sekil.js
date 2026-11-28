// Ürək mağazasının kart şəkillərini images/bonus/ qovluğundakı şəkillərlə əvəz edir.
// Kartların sırası: premium, vip, sandıq, çəllək, qazan, kisə, hədiyyə, ürəklər (bonus kartı)
(function () {
  const IMG = 'images/bonus/';
  const SIRA = ['premium', 'vip', 'sandiq', 'cellek', 'qazan', 'kise', 'hediyye', 'urekler'];
  function tut() {
    const cards = document.querySelectorAll('.hs-overlay:not(.hs-vipov) .hs-grid .hs-card');
    if (cards.length < SIRA.length) return false;
    cards.forEach((c, i) => {
      const box = c.querySelector('.hs-img');
      if (!box || !SIRA[i]) return;
      box.innerHTML = '<img src="' + IMG + SIRA[i] + '.png?v=1" alt="" draggable="false">';
      if (i === 2) c.classList.add('big');                       // "Ən yaxşı təklif" kartı: böyük şəkil, yazı yoxdur
      if (i === 4) { const t = c.querySelector('.hs-tag'); if (t) t.remove(); }  // qazan kartında etiket yoxdur
    });
    return true;
  }
  if (!tut()) {
    let n = 0;
    const t = setInterval(() => { if (tut() || ++n > 40) clearInterval(t); }, 100);
  }
})();
