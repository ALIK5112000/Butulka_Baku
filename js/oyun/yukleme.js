import { masaniBasla } from "./masa.js";

const FON_WEBP_YOLU = "images/masa/fon.webp";

// Fon naxışı
const emojiler = ["🍾", "💋", "🎁", "👑", "🎵", "❤️"];
const naxis = document.getElementById("naxis");
if (naxis && !naxis.hasChildNodes()) {
  const frag = document.createDocumentFragment();
  for (let i = 0; i < 40; i++) {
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
    ye.remove();
  }
}

function oyunuAc() {
  if (acildi) return;
  acildi = true;
  window.__oyunYuklendi = true;

  try {
    sessionStorage.setItem("oyunYuklendi", "1");
    sessionStorage.removeItem("masaYoneldirilir");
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

function taxtaFonunuGozle() {
  return new Promise((resolve) => {
    const taxta = document.getElementById("taxta");
    if (taxta && !taxta.style.backgroundImage) {
      taxta.style.backgroundImage = `url("${FON_WEBP_YOLU}")`;
    }

    const img = new Image();
    img.onload = img.onerror = () => resolve();
    img.src = FON_WEBP_YOLU;
  });
}

function masaniBirDefeBasla() {
  if (window.__masaBaslandi) return window.__masaBaslandi;

  const hasMasa = new URLSearchParams(location.search).has("masa");
  if (!hasMasa) {
    try { sessionStorage.setItem("masaYoneldirilir", "1"); } catch (e) {}
  }

  window.__masaBaslandi = Promise.all([
    Promise.resolve().then(() => masaniBasla()).catch((err) => console.error("Masa xətası:", err)),
    taxtaFonunuGozle()
  ]).then(() => {
    masaHazirdir = true;
  });

  return window.__masaBaslandi;
}

(function yuklemeniBaslat() {
  let yoneldirilir = false;
  try {
    yoneldirilir = sessionStorage.getItem("masaYoneldirilir") === "1";
  } catch (e) {}

  const barDolu = document.getElementById("barDolu");
  let faiz = yoneldirilir ? 90 : 15;
  if (barDolu) barDolu.style.width = faiz + "%";

  masaniBirDefeBasla();

  if (yoneldirilir) {
    const suretliYoxla = setInterval(() => {
      if (masaHazirdir) {
        clearInterval(suretliYoxla);
        oyunuAc();
      }
    }, 20);
    setTimeout(() => {
      clearInterval(suretliYoxla);
      oyunuAc();
    }, 1800);
    return;
  }

  timer = setInterval(() => {
    if (acildi) {
      clearInterval(timer);
      return;
    }

    if (masaHazirdir) {
      faiz += 30;
    } else if (faiz < 92) {
      faiz += 8;
    }

    if (faiz > 100) faiz = 100;
    if (barDolu) barDolu.style.width = faiz + "%";

    if (faiz >= 100 && masaHazirdir) {
      clearInterval(timer);
      timer = null;
      oyunuAc();
    }
  }, 18);

  fallbackTimer = setTimeout(() => {
    masaHazirdir = true;
    oyunuAc();
  }, 2200);
})();
