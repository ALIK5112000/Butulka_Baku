/* VIP statusu: slaydlar images/bonus/ qovluğundakı şəkillərdən oxunur.
   Şəkil adların fərqlidirsə yalnız aşağıdakı SLAYDLAR siyahısını dəyiş. */
const QOVLUQ = 'images/bonus/';
const SLAYDLAR = [
  { f: 'vip1.png', c: 'VIP hədiyyələr' },
  { f: 'vip2.png', c: 'Gülərüzlər və söhbətdəki rəng' },
  { f: 'vip3.png', c: 'Xüsusi butulka' },
  { f: 'vip4.png', c: 'Profildə fərqlənmə' },
  { f: 'vip5.png', c: 'VIP jestlər və jetonlar' },
  { f: 'vip6.png', c: 'Təpik vur və qoru' }
];

function baslat() {
  const ov = document.querySelector('.hs-vipov');
  if (!ov) { setTimeout(baslat, 100); return; }

  // köhnə karusel və nöqtələri yenisi ilə əvəz et (köhnə dinləyicilər itir)
  const car = document.createElement('div');
  car.className = 'vp-car';
  car.innerHTML = SLAYDLAR.map(s =>
    '<div class="vp-sl"><img src="' + QOVLUQ + s.f + '?v=1" alt=""><div class="vp-cap">' + s.c + '</div></div>').join('');
  ov.querySelector('.vp-car').replaceWith(car);

  const dotBox = document.createElement('div');
  dotBox.className = 'vp-dots';
  dotBox.innerHTML = SLAYDLAR.map(() => '<i></i>').join('');
  ov.querySelector('.vp-dots').replaceWith(dotBox);
  const dots = [...dotBox.querySelectorAll('i')];

  const nuqte = () => {
    const i = Math.round(car.scrollLeft / (car.clientWidth || 1));
    dots.forEach((d, k) => d.classList.toggle('on', k === i));
  };
  car.addEventListener('scroll', nuqte);

  let timer = null, dayan = false, dayanT = null;
  const dur = () => { dayan = true; clearTimeout(dayanT); };
  const bur = () => { clearTimeout(dayanT); dayanT = setTimeout(() => { dayan = false; }, 3500); };
  car.addEventListener('pointerdown', dur);
  car.addEventListener('touchstart', dur, { passive: true });
  ['pointerup', 'pointercancel', 'touchend'].forEach(n => car.addEventListener(n, bur));

  function baslatDon() {
    car.scrollLeft = 0; dayan = false; nuqte();
    clearInterval(timer);
    timer = setInterval(() => {
      if (dayan) return;
      const w = car.clientWidth, i = (Math.round(car.scrollLeft / w) + 1) % SLAYDLAR.length;
      car.scrollTo({ left: i * w, behavior: 'smooth' });
    }, 3200);
  }
  function dayandir() { clearInterval(timer); }

  // pəncərə açılıb-bağlananda idarə et
  let evvel = ov.classList.contains('open');
  new MutationObserver(() => {
    const indi = ov.classList.contains('open');
    if (indi && !evvel) baslatDon();
    if (!indi && evvel) dayandir();
    evvel = indi;
  }).observe(ov, { attributes: true, attributeFilter: ['class'] });

  nuqte();
}
baslat();
