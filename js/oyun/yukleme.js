const FON_WEBP_YOLU = "images/masa/fon.webp";
const YUKLEME_FON_YOLU = "images/yukleme.webp";

// ================== Yükləmə ekranını özü qurur (HTML/CSS lazım deyil) ==================
const YK_CSS = `
html body #yuklemeEkrani.yk{
  position:fixed;inset:0;z-index:99999;
  background:#12082b url("${YUKLEME_FON_YOLU}") center/cover no-repeat;
  display:flex;flex-direction:column;align-items:center;justify-content:space-between;
  padding:11vh 0 14vh;overflow:hidden;box-sizing:border-box;
  color:#fff;font-family:"Arial Black",Impact,Arial,sans-serif;
}
#yuklemeEkrani.yk *{box-sizing:border-box}

/* başlıq */
#yuklemeEkrani .yk-baslik{text-align:center;z-index:3;position:relative}
#yuklemeEkrani .neon-sozu{
  font-weight:900;font-size:min(16vw,80px);line-height:1;letter-spacing:.02em;
  display:flex;justify-content:center;margin:0;color:#fff;
}
#yuklemeEkrani .neon-sozu.kicik{font-size:min(13vw,66px);margin-top:.08em}
#yuklemeEkrani .neon-sozu span{
  display:inline-block;color:#fff;
  text-shadow:0 0 6px #fff,0 0 14px #d9b8ff,0 0 28px #b36bff,0 0 50px #8a3dff,0 0 80px #6a1fe0;
  animation:ykParilda 2.2s ease-in-out infinite,ykYellen 3.2s ease-in-out infinite;
  animation-delay:var(--d),var(--d);
}
#yuklemeEkrani .neon-sozu span:nth-child(3n){
  animation:ykParilda 2.2s ease-in-out infinite,ykYellen 3.2s ease-in-out infinite,ykTitre 5s linear infinite;
  animation-delay:var(--d),var(--d),var(--d);
}
@keyframes ykParilda{
  0%,100%{filter:brightness(1);text-shadow:0 0 6px #fff,0 0 14px #d9b8ff,0 0 28px #b36bff,0 0 50px #8a3dff}
  50%{filter:brightness(1.45);text-shadow:0 0 10px #fff,0 0 24px #f0d9ff,0 0 48px #c27dff,0 0 90px #9b4dff,0 0 130px #7a2cf0}
}
@keyframes ykYellen{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}
@keyframes ykTitre{0%,92%,100%{opacity:1}94%{opacity:.4}96%{opacity:1}98%{opacity:.55}}

/* ikonlar (kənarlarda üzən) */
#yuklemeEkrani .yk-naxis{position:absolute;inset:0;z-index:1;pointer-events:none}
#yuklemeEkrani .yk-naxis span{
  position:absolute;font-size:min(9vw,40px);opacity:.7;
  filter:saturate(.7) drop-shadow(0 0 8px #b36bff);
  animation:ykUz 4s ease-in-out infinite;animation-delay:var(--d);
}
@keyframes ykUz{0%,100%{transform:translateY(0) rotate(-4deg)}50%{transform:translateY(-10px) rotate(4deg)}}

/* butulka */
#yuklemeEkrani .yk-butulka{
  z-index:2;font-size:min(30vw,150px);line-height:1;
  filter:drop-shadow(0 0 18px #b36bff) drop-shadow(0 0 40px #8a3dff);
  animation:ykFir 6s ease-in-out infinite;
}
@keyframes ykFir{0%{transform:rotate(-25deg) scale(1)}50%{transform:rotate(25deg) scale(1.08)}100%{transform:rotate(-25deg) scale(1)}}

/* şüşə panel */
#yuklemeEkrani .yk-panel{
  width:76%;max-width:420px;padding:14px 18px 16px;border-radius:40px;z-index:3;
  background:rgba(255,255,255,.12);
  backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);
  border:1.5px solid rgba(255,255,255,.35);
  box-shadow:0 8px 30px rgba(0,0,0,.4),inset 0 0 12px rgba(255,255,255,.1);
}
#yuklemeEkrani .yk-yazi{
  display:flex;justify-content:space-between;color:#fff;
  font:700 14px Arial,sans-serif;letter-spacing:.08em;margin:0 6px 8px;
}
#yuklemeEkrani .yk-yazi #ykFaiz{color:#c58bff}
#yuklemeEkrani .yk-bar{
  height:22px;border-radius:20px;padding:3px;
  background:rgba(20,10,50,.7);border:1.5px solid rgba(255,255,255,.3);
}
#yuklemeEkrani #ykDolu{
  height:100%;width:0;border-radius:20px;
  background:linear-gradient(90deg,#5b6dff,#9b4dff,#d36bff);
  box-shadow:0 0 12px #b36bff;transition:width .25s ease;
}
`;

// emoji, sol%, yuxarı%
const YK_IKONLAR = [
  ["🍾", 6, 5], ["💋", 28, 6], ["🎁", 58, 5], ["👑", 82, 6],
  ["🎁", 5, 28], ["🍾", 5, 50], ["🎵", 6, 70],
  ["❤️", 85, 28], ["👑", 84, 50], ["💋", 84, 68], ["❤️", 85, 82],
];

function yukleEkraniniQur() {
  const ye = document.getElementById("yuklemeEkrani");
  if (!ye) return;

  if (!document.getElementById("ykStil")) {
    const st = document.createElement("style");
    st.id = "ykStil";
    st.textContent = YK_CSS;
    document.head.appendChild(st);
  }

  ye.classList.add("aktiv", "yk");
  ye.innerHTML = `
    <div class="yk-naxis">${YK_IKONLAR.map(
      ([e, x, y], i) =>
        `<span style="left:${x}%;top:${y}%;--d:${(i * 0.35).toFixed(2)}s">${e}</span>`
    ).join("")}</div>
    <div class="yk-baslik">
      <div class="neon-sozu" data-text="BUTULKA"></div>
      <div class="neon-sozu kicik" data-text="BAKU"></div>
    </div>
    <div class="yk-butulka">🍾</div>
    <div class="yk-panel">
      <div class="yk-yazi"><span>YÜKLƏNİR...</span><span id="ykFaiz">0%</span></div>
      <div class="yk-bar"><div id="ykDolu"></div></div>
    </div>
  `;

  ye.querySelectorAll(".neon-sozu").forEach((el) => {
    el.innerHTML = [...(el.dataset.text || "")]
      .map((c, i) => `<span style="--d:${(i * 0.18).toFixed(2)}s">${c}</span>`)
      .join("");
  });

  // fon şəklini əvvəlcədən yüklə
  const im = new Image();
  im.src = YUKLEME_FON_YOLU;
}
yukleEkraniniQur();

function faiziYaz(f) {
  const b = document.getElementById("ykDolu");
  const y = document.getElementById("ykFaiz");
  if (b) b.style.width = f + "%";
  if (y) y.textContent = Math.round(f) + "%";
}

// ================== Qalan məntiq ==================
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
