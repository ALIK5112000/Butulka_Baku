// js/oyun/hediyye/topaz.js
// Topaz hədiyyəsi: hər atışda təsadüfi fərqli topaz, atanın şəklindən
// alıcının şəklinə uçur, şəkil üzərində təsadüfi yerə düşür.
// Yeni topaz atılanda həmin oyunçunun üstündəki köhnə topaz silinir.

// Şəkil qovluğu: aşağıdakı variantlardan ilk işləyəni avtomatik tapılır
const QOVLUQ_VARIANTLARI = [
  'images/hediyyeler/', 'images/hediyeler/', 'images/Hediyyeler/',
  'images/Hediyeler/', 'images/hediyyələr/', 'images/hediyyeler/'
];
let SEKIL_QOVLUQ = QOVLUQ_VARIANTLARI[0];
const SES_QOVLUQ = 'sesler/';
const SES_UCUS = 'topaz.mp3';        // atılanda
const SES_DUSME = 'topaz_dusme.mp3'; // şəklin üstünə düşəndə

const FORMALAR = ['dair', 'romb', 'urek'];
const RENGLER = ['benovse', 'firuze', 'mavi', 'pembe', 'qirmizi', 'yasil'];

// Videodan götürülmüş ölçülər
const OLCU = 0.30;        // topazın eni = alıcı şəklin enin 30%-i
const UCUS_MS = 3000;     // uçuş müddəti
const QOY_MS = 4000;      // şəkil üstündə qalma müddəti
const SOLMA_MS = 1500;    // yavaş-yavaş yox olma
const QOS_YUKSEKLIK = 0.12; // uçuşda yüngül qövs (ekran hündürlüyünə nisbətən)

const BUTUN = [];
FORMALAR.forEach(f => RENGLER.forEach(r => BUTUN.push(`topaz_${f}_${r}.png`)));

// Preload (qovluq tapıldıqdan sonra çağırılır)
const _cache = {};
function onYukle() {
  BUTUN.forEach(ad => { const i = new Image(); i.src = SEKIL_QOVLUQ + ad; _cache[ad] = i; });
}

function qovluguTap() {
  const test = 'topaz_dair_firuze.png';
  return new Promise(resolve => {
    let i = 0;
    const novbeti = () => {
      if (i >= QOVLUQ_VARIANTLARI.length) {
        console.error('topaz.js: şəkil qovluğu tapılmadı. Yoxlananlar:', QOVLUQ_VARIANTLARI);
        return resolve(false);
      }
      const yol = QOVLUQ_VARIANTLARI[i++];
      const img = new Image();
      img.onload = () => { SEKIL_QOVLUQ = yol; resolve(true); };
      img.onerror = novbeti;
      img.src = yol + test;
    };
    novbeti();
  });
}

let _sonSecilen = null;
function tesadufiTopaz() {
  let ad;
  do { ad = BUTUN[Math.floor(Math.random() * BUTUN.length)]; }
  while (ad === _sonSecilen && BUTUN.length > 1);
  _sonSecilen = ad;
  return SEKIL_QOVLUQ + ad;
}

function sesCal(fayl) {
  try {
    const a = new Audio(SES_QOVLUQ + fayl);
    a.volume = 1;
    a.play().catch(() => {});
  } catch (e) {}
}

// alıcı oyunçu üzərində qalan topaz: oyunçu başına yalnız biri
const _movcud = new Map(); // key -> {el, timers}

export function topazTemizle(key) {
  const m = _movcud.get(key);
  if (!m) return;
  m.timers.forEach(clearTimeout);
  if (m.raf) cancelAnimationFrame(m.raf);
  m.el.remove();
  _movcud.delete(key);
}

export function hamisiniTemizle() {
  Array.from(_movcud.keys()).forEach(topazTemizle);
}

/**
 * @param {HTMLElement} alanFoto  alıcının şəkil elementi (.foto)
 * @param {HTMLElement|null} atanFoto  atanın şəkli (yoxdursa ekranın altından uçur)
 * @param {string} key  alıcının unikal açarı (məs. yer nömrəsi və ya uid)
 * @param {{ses?:boolean, imgUrl?:string}} opts  imgUrl verilsə (başqa oyunçulara sinxron üçün) həmin şəkil işlənir
 * @returns {string} istifadə olunan şəklin yolu (Firebase-ə yazıb hamıya eyni topazı göstərmək üçün)
 */
export function topazAt(alanFoto, atanFoto, key, opts = {}) {
  if (!alanFoto) return null;
  topazTemizle(key); // köhnə topaz silinir

  const src = opts.imgUrl || tesadufiTopaz();
  const r = alanFoto.getBoundingClientRect();
  const boyut = r.width * OLCU;

  const baslangic = atanFoto
    ? (() => { const a = atanFoto.getBoundingClientRect(); return { x: a.left + a.width / 2, y: a.top + a.height / 2 }; })()
    : { x: r.left + r.width / 2, y: window.innerHeight + boyut };

  // şəkil üzərində təsadüfi nöqtə (kənarlardan boyut/2 içəridə)
  const pad = boyut / 2;
  const hx = r.left + pad + Math.random() * Math.max(1, r.width - boyut);
  const hy = r.top + pad + Math.random() * Math.max(1, r.height - boyut);

  const el = document.createElement('img');
  el.src = src;
  el.draggable = false;
  Object.assign(el.style, {
    position: 'fixed', left: '0', top: '0', width: boyut + 'px', height: boyut + 'px',
    pointerEvents: 'none', zIndex: '9999', willChange: 'transform, opacity',
    transform: `translate(${baslangic.x - boyut / 2}px, ${baslangic.y - boyut / 2}px) rotate(0deg)`
  });
  document.body.appendChild(el);

  const rec = { el, timers: [], raf: 0 };
  _movcud.set(key, rec);
  if (opts.ses !== false) sesCal(SES_UCUS);

  const bosluq = -window.innerHeight * QOS_YUKSEKLIK;
  const donus = (Math.random() < 0.5 ? -1 : 1) * (180 + Math.random() * 180);
  const t0 = performance.now();

  function addim(now) {
    let t = Math.min(1, (now - t0) / UCUS_MS);
    const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; // yumşaq başla/bit
    const x = baslangic.x + (hx - baslangic.x) * e;
    const y = baslangic.y + (hy - baslangic.y) * e + bosluq * Math.sin(Math.PI * e);
    const sc = 0.6 + 0.4 * e;
    el.style.transform =
      `translate(${x - boyut / 2}px, ${y - boyut / 2}px) rotate(${donus * e}deg) scale(${sc})`;
    if (t < 1) { rec.raf = requestAnimationFrame(addim); return; }
    // yerə düşdü: səs çalır, bir az qalır, sonra solur
    if (opts.ses !== false) sesCal(SES_DUSME);
    rec.timers.push(setTimeout(() => {
      el.style.transition = `opacity ${SOLMA_MS}ms linear`;
      el.style.opacity = '0';
      rec.timers.push(setTimeout(() => topazTemizle(key), SOLMA_MS + 50));
    }, QOY_MS));
  }
  rec.raf = requestAnimationFrame(addim);
  return src;
}

// Digər fayllardan çağırmaq üçün
window.TopazHediyye = { topazAt, topazTemizle, hamisiniTemizle, BUTUN };

// ---- Hədiyyə pəncərəsinə qeydiyyat (pencere.js -> HediyyeElaveEt) ----

function yerTap(uid) {
  if (uid == null) return null;
  return document.querySelector(`.yer.dolu[data-uid="${String(uid).replace(/"/g, '')}"]`);
}
function fotoTap(yer) {
  return yer ? (yer.querySelector('.foto') || yer) : null;
}
function menimUid() {
  try {
    const c = JSON.parse(localStorage.getItem('currentUser'));
    return c && c.docId ? String(c.docId) : null;
  } catch (e) { return null; }
}

export function topazGonder(oyuncu) {
  if (!oyuncu || oyuncu.uid == null) return;
  const alan = fotoTap(yerTap(oyuncu.uid));
  if (!alan) return;
  const atan = fotoTap(yerTap(menimUid()));
  topazAt(alan, atan && atan !== alan ? atan : null, String(oyuncu.uid));
}

function pencereyeQeydEt() {
  if (typeof window.HediyyeElaveEt !== 'function') {
    console.error('topaz.js: window.HediyyeElaveEt tapılmadı (pencere.js yüklənməyib?)');
    return;
  }
  window.HediyyeElaveEt({
    id: 'topaz',
    ad: 'Topaz',
    sekil: SEKIL_QOVLUQ + 'topaz_dair_firuze.png',
    qiymet: 1,
    sira: 11,
    gonder: (oyuncu /*, secimler */) => topazGonder(oyuncu)
  });
}

// əvvəl qeydiyyat (pəncərədə dərhal görünsün), qovluq tapılınca ikonu düzəlt
pencereyeQeydEt();
qovluguTap().then(ok => { if (ok) { pencereyeQeydEt(); onYukle(); } });
