const FON_WEBP_YOLU = "images/masa/fon.webp";

// ---------- Neon hərflər ----------
function neonHerifleriQur() {
  document.querySelectorAll(".neon-sozu").forEach((el) => {
    if (el.hasChildNodes()) return;
    const t = el.dataset.text || "";
    el.innerHTML = [...t]
      .map((c, i) => `<span style="--d:${(i * 0.18).toFixed(2)}s">${c}</span>`)
      .join("");
  });
}
neonHerifleriQur();

// ---------- Yükləmə faizi ----------
function faiziYaz(f) {
  const b = document.getElementById("barDolu");
  const y = document.getElementById("faizYazi");
  if (b) b.style.width = f + "%";
  if (y) y.textContent = Math.round(f) + "%";
}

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

  faiziYaz(100);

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
    .then((m) => {
      if (typeof m.masaniBasla !== "function") {
        throw new Error(
          "masa.js içində masaniBasla yoxdur. Tapılan export-lar: [" +
          Object.keys(m).join(", ") + "]. Yəni brauzer/GitHub köhnə masa.js verir."
        );
      }
      return m.masaniBasla();
    })
    .catch((err) => {
      console.error("Masa xətası:", err);
      xetaQutusuGoster(
        "MASA XƏTASI: " + ((err && (err.stack || err.message)) || err) +
        "\n\n(bağlamaq üçün toxun)"
      );
    });

  return window.__masaBaslandi;
}

function masaHazirOlanaQeder(maksMs) {
  const gozle = new Promise((r) => setTimeout(r, maksMs));
  const masa = window.__masaBaslandi || Promise.resolve();
  return Promise.race([masa.catch(() => {}), gozle]);
}

(function yuklemeniBaslat() {
  let yoneldirilir = false;
  let kecidNoYukleme = false;
  try {
    yoneldirilir = sessionStorage.getItem("masaYoneldirilir") === "1";
    kecidNoYukleme = sessionStorage.getItem("masaKecidiNoYukleme") === "1";
  } catch (e) {}

  masaniBirDefeBasla();

  // Yükləmə ekranı oyunçu masada göründükdən sonra bağlanır (maksimum 5 saniyə gözləyir)
  let faiz = (yoneldirilir || kecidNoYukleme) ? 60 : 35;
  faiziYaz(faiz);

  timer = setInterval(() => {
    if (acildi) {
      clearInterval(timer);
      return;
    }
    faiz = Math.min(92, faiz + 6);
    faiziYaz(faiz);
  }, 120);

  masaHazirOlanaQeder(5000).then(() => oyunuAc());

  fallbackTimer = setTimeout(() => {
    oyunuAc();
  }, 6000);
})();
