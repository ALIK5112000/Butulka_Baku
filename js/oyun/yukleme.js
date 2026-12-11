import { masaniBasla } from "./masa.js";

// Fon naxışı (tək DOM əlavəsi ilə sürətli yaradılır)
const emojiler = ["🍾", "💋", "🎁", "👑", "🎵", "❤️"];
const naxis = document.getElementById("naxis");
if (naxis && !naxis.hasChildNodes()) {
  const frag = document.createDocumentFragment();
  for (let i = 0; i < 60; i++) {
    const s = document.createElement("span");
    s.textContent = emojiler[i % emojiler.length];
    frag.appendChild(s);
  }
  naxis.appendChild(frag);
}

let acildi = false;
let timer = null;
let fallbackTimer = null;
let masaHazirdir = false;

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
    .then(() => {
      masaHazirdir = true;
    })
    .catch((err) => {
      console.error("Masa başlama xətası:", err);
      masaHazirdir = true;
    });

  return window.__masaBaslandi;
}

(function yuklemeniBaslat() {
  const barDolu = document.getElementById("barDolu");
  let faiz = 0;

  if (barDolu) barDolu.style.width = "0%";

  masaniBirDefeBasla();

  let evvelYuklenib = false;
  try {
    evvelYuklenib = sessionStorage.getItem("oyunYuklendi") === "1";
  } catch (e) {}

  // Əvvəl açılıbsa belə, masa məlumatı hazır olmadan ekranı yarımçıq açmırıq
  if (window.__oyunYuklendi || evvelYuklenib) {
    faiz = 70;
    if (barDolu) barDolu.style.width = "70%";
  }

  timer = setInterval(() => {
    if (acildi) {
      clearInterval(timer);
      return;
    }

    // Masa hazırdırsa bar sürətlə 100%-ə dolur, deyilsə 92%-də gözləyir
    if (masaHazirdir) {
      faiz += 25;
    } else if (faiz < 92) {
      faiz += 5;
    }

    if (faiz > 100) faiz = 100;
    if (barDolu) barDolu.style.width = faiz + "%";

    if (faiz >= 100 && masaHazirdir) {
      clearInterval(timer);
      timer = null;
      setTimeout(oyunuAc, 120);
    }
  }, 60);

  // Gecikmə olarsa barı 96%-də saxlayır; hazır olanda interval 100% edib açır
  fallbackTimer = setTimeout(() => {
    if (!acildi && !masaHazirdir && barDolu) {
      faiz = Math.max(faiz, 96);
      barDolu.style.width = faiz + "%";
    }
  }, 4500);
})();
