const FON_WEBP_YOLU = "images/masa/fon.webp";

const emojiler = ["🍾", "💋", "🎁", "👑", "🎵", "❤️"];
const naxis = document.getElementById("naxis");
if (naxis && !naxis.hasChildNodes()) {
  const frag = document.createDocumentFragment();
  for (let i = 0; i < 24; i++) {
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
    ye.style.opacity = "0";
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
    sessionStorage.removeItem("masaKecidiNoYukleme");
  } catch (e) {}

  clearInterval(timer);
  clearTimeout(fallbackTimer);
  timer = null;
  fallbackTimer = null;

  const barDolu = document.getElementById("barDolu");
  if (barDolu) barDolu.style.width = "100%";

  const oe = document.getElementById("oyunEkrani");
  if (oe) {
    oe.style.opacity = "1";
    oe.style.visibility = "visible";
    oe.classList.add("aktiv");
  }

  yuklemeniSil();
}

function taxtaFonunuBaslat() {
  const taxta = document.getElementById("taxta");
  if (taxta && !taxta.style.backgroundImage) {
    taxta.style.backgroundImage = `url("${FON_WEBP_YOLU}")`;
  }
  const img = new Image();
  img.src = FON_WEBP_YOLU;
}

function xetaQutusuGoster(metn) {
  try {
    const d = document.createElement("div");
    d.style.cssText =
      "position:fixed;left:0;right:0;top:0;max-height:60%;overflow:auto;z-index:999999;" +
      "background:#b00020;color:#fff;font:12px monospace;padding:8px;white-space:pre-wrap";
    d.textContent = metn;
    d.addEventListener("click", () => d.remove());
    (document.body || document.documentElement).appendChild(d);
  } catch (e) {}
}

function masaniBirDefeBasla() {
  if (window.__masaBaslandi) return window.__masaBaslandi;

  const hasMasa = new URLSearchParams(location.search).has("masa");
  if (!hasMasa) {
    try { sessionStorage.setItem("masaYoneldirilir", "1"); } catch (e) {}
  }

  taxtaFonunuBaslat();

  // masa.js dinamik yüklənir: fayl və ya onun importları xətalı olsa belə
  // yükləmə ekranı donmur, xəta isə qırmızı qutuda göstərilir.
  window.__masaBaslandi = import("./masa.js")
    .then((m) => m.masaniBasla())
    .catch((err) => {
      console.error("Masa xətası:", err);
      xetaQutusuGoster(
        "MASA XƏTASI: " + ((err && (err.stack || err.message)) || err) +
        "\n\n(bağlamaq üçün toxun)"
      );
    });

  return window.__masaBaslandi;
}

(function yuklemeniBaslat() {
  let yoneldirilir = false;
  let kecidNoYukleme = false;
  try {
    yoneldirilir = sessionStorage.getItem("masaYoneldirilir") === "1";
    kecidNoYukleme = sessionStorage.getItem("masaKecidiNoYukleme") === "1";
  } catch (e) {}

  masaniBirDefeBasla();

  if (yoneldirilir || kecidNoYukleme) {
    const ye = document.getElementById("yuklemeEkrani");
    if (ye) ye.style.display = "none";
    const oe = document.getElementById("oyunEkrani");
    if (oe) {
      oe.style.opacity = "1";
      oe.style.visibility = "visible";
      oe.classList.add("aktiv");
    }
    oyunuAc();
    return;
  }

  const barDolu = document.getElementById("barDolu");
  let faiz = 35;
  if (barDolu) barDolu.style.width = faiz + "%";

  timer = setInterval(() => {
    if (acildi) {
      clearInterval(timer);
      return;
    }

    faiz += 22;
    if (faiz >= 100) {
      faiz = 100;
      if (barDolu) barDolu.style.width = "100%";
      clearInterval(timer);
      timer = null;
      oyunuAc();
      return;
    }

    if (barDolu) barDolu.style.width = faiz + "%";
  }, 14);

  fallbackTimer = setTimeout(() => {
    oyunuAc();
  }, 900);
})();
