(function () {
  const QOVLUQ = 'images/bonus/';
  const SLAYDLAR = [
    { f: 'vip1.png', c: 'VIP hədiyyələr' },
    { f: 'vip2.png', c: 'Gülərüzlər və söhbətdəki rəng' },
    { f: 'vip3.png', c: 'Xüsusi butulka' },
    { f: 'vip4.png', c: 'Profildə fərqlənmə' },
    { f: 'vip5.png', c: 'VIP jestlər və jetonlar' },
    { f: 'vip6.png', c: 'Təpik vur və qoru' }
  ];

  if (!document.getElementById('vp-car-style')) {
    const st = document.createElement('style');
    st.id = 'vp-car-style';
    st.textContent = `
.hs-vipov .vp-car{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;scroll-behavior:smooth;scrollbar-width:none;border-radius:14px;border:1px solid rgba(255,210,160,.16);background:#17131b;margin:8px 0 6px}
.hs-vipov .vp-car::-webkit-scrollbar{display:none}
.hs-vipov .vp-sl{flex:0 0 100%;width:100%;scroll-snap-align:start;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:10px 8px;box-sizing:border-box}
.hs-vipov .vp-sl img{max-width:100%;max-height:130px;object-fit:contain;display:block;border-radius:10px}
.hs-vipov .vp-cap{margin-top:6px;font:700 13px/1.3 Arial,sans-serif;color:#ead9bf;text-align:center}
.hs-vipov .vp-dots{display:flex;justify-content:center;gap:6px;margin:4px 0 10px}
.hs-vipov .vp-dots i{display:block;width:7px;height:7px;border-radius:50%;background:rgba(255,255,255,.25);transition:.2s}
.hs-vipov .vp-dots i.on{width:18px;border-radius:99px;background:#dfb67a}
.hs-vipov .vp-lbl img{width:18px;height:18px;object-fit:contain;vertical-align:-3px;margin-right:4px}
`;
    document.head.appendChild(st);
  }

  function baslat() {
    const ov = document.querySelector('.hs-vipov');
    if (!ov) { setTimeout(baslat, 100); return; }

    const car = document.createElement('div');
    car.className = 'vp-car';
    car.innerHTML = SLAYDLAR.map((s) =>
      '<div class="vp-sl"><img src="' + QOVLUQ + s.f + '?v=1" alt="" loading="lazy" decoding="async"><div class="vp-cap">' + s.c + '</div></div>'
    ).join('');

    const eskiCar = ov.querySelector('.vp-car');
    if (eskiCar) eskiCar.replaceWith(car);
    else ov.querySelector('.vp-aktiv')?.after(car);

    const dotBox = document.createElement('div');
    dotBox.className = 'vp-dots';
    dotBox.innerHTML = SLAYDLAR.map(() => '<i></i>').join('');

    const eskiDots = ov.querySelector('.vp-dots');
    if (eskiDots) eskiDots.replaceWith(dotBox);
    else car.after(dotBox);

    const dots = [...dotBox.querySelectorAll('i')];

    const nuqte = () => {
      const w = car.clientWidth || 1;
      const i = Math.max(0, Math.min(SLAYDLAR.length - 1, Math.round(car.scrollLeft / w)));
      dots.forEach((d, k) => d.classList.toggle('on', k === i));
    };
    car.addEventListener('scroll', nuqte, { passive: true });

    let timer = null;
    let dayan = false;
    let dayanT = null;
    const dur = () => { dayan = true; clearTimeout(dayanT); };
    const bur = () => {
      clearTimeout(dayanT);
      dayanT = setTimeout(() => { dayan = false; }, 3500);
    };

    car.addEventListener('pointerdown', dur);
    car.addEventListener('touchstart', dur, { passive: true });
    ['pointerup', 'pointercancel', 'touchend'].forEach((n) => car.addEventListener(n, bur));

    function baslatDon() {
      car.scrollLeft = 0;
      dayan = false;
      nuqte();
      clearInterval(timer);
      timer = setInterval(() => {
        if (dayan || !ov.classList.contains('open')) return;
        const w = car.clientWidth || 1;
        const i = (Math.round(car.scrollLeft / w) + 1) % SLAYDLAR.length;
        car.scrollTo({ left: i * w, behavior: 'smooth' });
      }, 3200);
    }

    function dayandir() {
      clearInterval(timer);
      timer = null;
    }

    let evvel = ov.classList.contains('open');
    if (evvel) baslatDon();

    new MutationObserver(() => {
      const indi = ov.classList.contains('open');
      if (indi && !evvel) baslatDon();
      if (!indi && evvel) dayandir();
      evvel = indi;
    }).observe(ov, { attributes: true, attributeFilter: ['class'] });

    ov.querySelectorAll('.vp-lbl svg').forEach((s) => {
      const im = document.createElement('img');
      im.src = QOVLUQ + 'coin.png?v=2';
      im.alt = '';
      im.decoding = 'async';
      s.replaceWith(im);
    });
    ov.querySelectorAll('.vp-buy svg.coin').forEach((s) => s.remove());

    nuqte();
  }

  baslat();
})();
