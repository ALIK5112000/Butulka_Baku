import { masaniBasla } from "./masa.js";

// Fon naxışı (tək DOM əlavəsi ilə sürətli yaradılır)
const emojiler = ["🍾", "💋", "🎁", "👑", "🎵", "❤️"];
const naxis = document.getElementById("naxis");
if (naxis && !naxis.hasChildNodes()) {
  const frag = document.createDocumentFragment();
  for (let i = 0; i < 120; i++) {
    const s = document.createElement("span");
    s.textContent = emojiler[i % emojiler.length];
    frag.appendChild(s);
  }
  naxis.appendChild(frag);
}

let acildi = false;
let timer = null;
let fallbackTimer = null;

function yuklemeniSil() {
  const ye = document.getElementById("yuklemeEkrani");
  if (ye) {
    ye.classList.remove("aktiv");
    ye.style.display = "none";
    ye.remove(); // DOM-dan tam silinir, bir daha görünməz
  }
}

function oyunuAc() {
  if (acildi) return;
  acildi = true;
  window.__oyunYuklendi = true;

  try {
    sessionStorage.setItem("oyunYuklendi", "1");
  } catch (e) {}

  clearInterval(timer);
  clearTimeout(fallbackTimer);
  timer = null;
  fallbackTimer = null;

  const barDolu = document.getElementById("barDolu");
  if (barDolu) barDolu.style.width = "100%";

  const oe = document.getElementById("oyunEkrani");
  if (oe) oe.classList.add("aktiv");

  yuklemeniSil();
}

function masaniBirDefeBasla() {
  if (window.__masaBaslandi) return window.__masaBaslandi;
  window.__masaBaslandi = Promise.resolve()
    .then(() => masaniBasla())
    .catch(() => {});
  return window.__masaBaslandi;
}

(function yuklemeniBaslat() {
  // Artıq yüklənibsə: yükləmə ekranı heç göstərilmir
  let evvelYuklenib = false;
  try {
    evvelYuklenib = sessionStorage.getItem("oyunYuklendi") === "1";
  } catch (e) {}

  if (window.__oyunYuklendi || evvelYuklenib) {
    masaniBirDefeBasla();
    oyunuAc();
    return;
  }

  const barDolu = document.getElementById("barDolu");
  let faiz = 0;
  let masaHazirdir = false;

  if (barDolu) barDolu.style.width = "0%";

  masaniBirDefeBasla().then(() => {
    masaHazirdir = true;
  });

  timer = setInterval(() => {
    if (acildi) {
      clearInterval(timer);
      return;
    }

    // Masa hazırdırsa bar sürətlə 100%-ə dolur, deyilsə 92%-də gözləyir
    if (masaHazirdir) {
      faiz += 20;
    } else if (faiz < 92) {
      faiz += 6;
    }

    if (faiz > 100) faiz = 100;
    if (barDolu) barDolu.style.width = faiz + "%";

    if (faiz >= 100 && masaHazirdir) {
      clearInterval(timer);
      timer = null;
      setTimeout(oyunuAc, 160);
    }
  }, 70);

  // Təhlükəsizlik vaxtı: gecikmə olsa belə barı 100% edib oyunu açır
  fallbackTimer = setTimeout(() => {
    masaHazirdir = true;
    faiz = 100;
    if (barDolu) barDolu.style.width = "100%";
    setTimeout(oyunuAc, 120);
  }, 3800);
})();
