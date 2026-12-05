import { masaniBasla } from "./masa.js";

// Fon naxışı (tək DOM əlavəsi ilə sürətli yaradılır)
const emojiler = ["🍾", "💋", "🎁", "👑", "🎵", "❤️"];
const naxis = document.getElementById("naxis");
if (naxis) {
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

function oyunuAc() {
  if (acildi || window.__oyunYuklendi) return;
  acildi = true;
  window.__oyunYuklendi = true;

  if (timer) {
    clearInterval(timer);
    timer = null;
  }
  if (fallbackTimer) {
    clearTimeout(fallbackTimer);
    fallbackTimer = null;
  }

  const barDolu = document.getElementById("barDolu");
  if (barDolu) barDolu.style.width = "100%";

  const ye = document.getElementById("yuklemeEkrani");
  const oe = document.getElementById("oyunEkrani");

  if (oe) oe.classList.add("aktiv");
  if (ye) {
    ye.classList.remove("aktiv");
    ye.style.display = "none";
  }
}

(function yuklemeniBaslat() {
  if (window.__oyunYuklendi) {
    oyunuAc();
    return;
  }

  const ye = document.getElementById("yuklemeEkrani");
  if (ye) ye.style.display = "";

  const bar = document.querySelector(".bar");
  if (bar) bar.style.display = "";

  const barDolu = document.getElementById("barDolu");
  let faiz = 0;
  let masaHazirdir = false;

  if (barDolu) barDolu.style.width = "0%";

  masaniBasla().then(
    () => {
      masaHazirdir = true;
    },
    () => {
      masaHazirdir = true;
    }
  );

  timer = setInterval(() => {
    if (acildi) {
      clearInterval(timer);
      return;
    }

    // Masa hazırdırsa bar daha sürətli 100%-ə dolur, deyilsə 92%-də gözləyir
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
