// Klip seçim pəncərəsi: 🔥 populyar, ⭐ sevimli, 🕒 son qoşulanlar, 🔍 YouTube axtarışı + təsdiq pəncərəsi.
import { KLIP_QIYMETI } from "../core/config.js";
import { axtar, populyar, kicikSekil, isit, POPULYAR_SABIT } from "./klip-axtaris.js";
import { klipQos, klipDurumu, secimSesi } from "./klip.js";

const $ = (id) => document.getElementById(id);
const pen = $("klipPenceresi");
const siyahi = $("kpSiyahi");
const baslik = $("kpBaslik");
const axtarQutu = $("kpAxtarQutu");
const inp = $("kpAxtarInput");
const tesdiq = $("klipTesdiq");
const tablar = [...document.querySelectorAll(".kp-tab")];

// Pəncərə görünməsi və boz geri sayım düyməsi üçün dəqiq qaydalar
const gozleStil = document.createElement("style");
gozleStil.textContent = `
  #klipPenceresi[hidden], #klipTesdiq[hidden] { display: none !important; }
  #klipPenceresi:not([hidden]) { display: flex !important; z-index: 9500 !important; }
  #klipTesdiq:not([hidden]) { display: flex !important; z-index: 9600 !important; }
  #ktIfa.gozle {
    background: #c4c4c4 !important;
    border-color: #c4c4c4 !important;
    color: #fff !important;
    opacity: 1 !important;
    box-shadow: none !important;
  }
`;
document.head.appendChild(gozleStil);

const FAV = "bb_fav_clips";
const TAR = "bb_hist_clips";
const ID_RE = /^[\w-]{11}$/;
const BASLIQLAR = {
  popular: "Populyar bölməsindən musiqi seç",
  favorites: "Sevimli musiqilər",
  history: "Son qoşulan kliplər",
  search: "Musiqi axtar"
};

let aktivTab = "popular";
let sayac = 0;          // köhnə (gec gələn) cavablar yeni ekranı pozmasın
let axtarTimer = null;

const oxu = (a) => { try { const x = JSON.parse(localStorage.getItem(a) || "[]"); return Array.isArray(x) ? x : []; } catch (e) { return []; } };
const yaz = (a, v) => { try { localStorage.setItem(a, JSON.stringify(v)); } catch (e) {} };
const sade = (c) => ({ videoId: c.videoId, title: c.title, durationSec: c.durationSec || 0 });

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}
function dq(s) {
  s = Math.round(Number(s) || 0);
  if (s <= 0) return "";
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), n = s % 60;
  const ikirq = (x) => String(x).padStart(2, "0");
  return h ? `${h}:${ikirq(m)}:${ikirq(n)}` : `${ikirq(m)}:${ikirq(n)}`;
}

// ---------- siyahı ----------
function goster(items, bosYazi) {
  if (!siyahi) return;
  siyahi.textContent = "";
  const l = (items || []).filter((c) => c && ID_RE.test(String(c.videoId)));
  siyahi.classList.toggle("bos", !l.length);
  if (!l.length) { siyahi.textContent = bosYazi || "Hər hansı musiqi tapılmadı"; return; }

  const sevimliler = oxu(FAV);
  l.forEach((c) => {
    const kart = el("div", "kp-kart");
    const resim = el("div", "kp-resim");
    const img = new Image();
    img.src = kicikSekil(c.videoId);
    img.alt = "";
    img.loading = "lazy";
    const ulduz = el("button", "kp-ulduz", sevimliler.some((x) => x.videoId === c.videoId) ? "★" : "☆");
    ulduz.type = "button";
    resim.append(img, ulduz);
    if (dq(c.durationSec)) resim.append(el("span", "kp-muddet", dq(c.durationSec)));
    kart.append(resim, el("div", "kp-ad", c.title));

    ulduz.addEventListener("click", (e) => {
      e.stopPropagation();
      let f = oxu(FAV);
      if (f.some((x) => x.videoId === c.videoId)) { f = f.filter((x) => x.videoId !== c.videoId); ulduz.textContent = "☆"; }
      else { f.unshift(sade(c)); ulduz.textContent = "★"; }
      yaz(FAV, f.slice(0, 40));
    });
    kart.addEventListener("click", () => tesdiqAc(c));
    siyahi.appendChild(kart);
  });
}

function mesaj(metn) {
  if (!siyahi) return;
  siyahi.classList.add("bos");
  siyahi.textContent = metn;
}

// YouTube axtarışı cavab verməyəndə: səhv mesajı + yenidən cəhd + yerli (sevimli/tarixçə/populyar) uyğunluqlar
function axtarisXetasi(q) {
  if (!siyahi) return;
  siyahi.textContent = "";
  siyahi.classList.add("bos");
  siyahi.append(el("div", "kp-xeta", "YouTube axtarışı hazırda cavab vermir."));
  const yeniden = el("button", "kp-yeniden", "Yenidən cəhd et");
  yeniden.type = "button";
  yeniden.addEventListener("click", () => axtarIsle(q));
  siyahi.append(yeniden);

  const sozler = q.toLowerCase().split(/\s+/).filter(Boolean);
  const hovuz = [...oxu(FAV), ...oxu(TAR), ...POPULYAR_SABIT];
  const gordu = new Set();
  const yerli = hovuz.filter((c) => {
    if (!c || gordu.has(c.videoId)) return false;
    gordu.add(c.videoId);
    const t = String(c.title || "").toLowerCase();
    return sozler.every((w) => t.includes(w));
  });
  if (yerli.length) {
    const alt = el("div", "kp-yerli-baslik", "Yadda saxlanılanlardan tapılanlar:");
    const qutu = el("div", "kp-yerli-qutu");
    siyahi.append(alt, qutu);
    yerli.slice(0, 8).forEach((c) => {
      const kart = el("div", "kp-kart");
      const resim = el("div", "kp-resim");
      const img = new Image();
      img.src = kicikSekil(c.videoId); img.alt = ""; img.loading = "lazy";
      resim.append(img);
      kart.append(resim, el("div", "kp-ad", c.title));
      kart.addEventListener("click", () => tesdiqAc(c));
      qutu.append(kart);
    });
  }
}

// ---------- tablar ----------
async function tabGoster(tab) {
  aktivTab = tab;
  const n = ++sayac;
  tablar.forEach((b) => b.classList.toggle("aktiv", b.dataset.tab === tab));
  if (baslik) baslik.textContent = BASLIQLAR[tab] || "";
  if (axtarQutu) axtarQutu.hidden = tab !== "search";

  if (tab === "favorites") return goster(oxu(FAV));
  if (tab === "history") return goster(oxu(TAR));
  if (tab === "search") {
    if (inp && inp.value.trim().length >= 2) return axtarIsle(inp.value);
    mesaj("Mahnı və ya müğənni adını yaz");
    isit();
    if (inp) setTimeout(() => inp.focus(), 80);
    return;
  }
  mesaj("Yüklənir...");
  const l = await populyar();
  if (n === sayac && aktivTab === "popular") goster(l);
}

async function axtarIsle(q) {
  const n = ++sayac;
  mesaj("Axtarılır...");
  try {
    const l = await axtar(q);
    if (n === sayac && aktivTab === "search") goster(l);
  } catch (e) {
    if (n === sayac && aktivTab === "search") axtarisXetasi(String(q).trim());
  }
}

if (inp) {
  inp.addEventListener("input", () => {
    clearTimeout(axtarTimer);
    const q = inp.value.trim();
    if (q.length < 2) { sayac++; mesaj("Mahnı və ya müğənni adını yaz"); return; }
    axtarTimer = setTimeout(() => axtarIsle(q), 700);
  });
  inp.addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    clearTimeout(axtarTimer);
    if (inp.value.trim().length >= 2) { axtarIsle(inp.value); inp.blur(); }
  });
}
tablar.forEach((b) => b.addEventListener("click", () => tabGoster(b.dataset.tab)));

// ---------- aç / bağla ----------
function ac(tab) {
  if (!pen) return;
  pen.hidden = false;
  secimSesi(true);
  tabGoster(tab);
}
function bagla() {
  if (!pen) return;
  pen.hidden = true;
  sayac++;
  secimSesi(false);
}
if ($("kpBagla")) $("kpBagla").addEventListener("click", bagla);
if (pen) pen.addEventListener("click", (e) => { if (e.target === pen) bagla(); });
if ($("musiqiBtn1")) $("musiqiBtn1").addEventListener("click", () => ac("popular"));
if ($("musiqiBtn2")) $("musiqiBtn2").addEventListener("click", () => ac("search"));
if ($("klipAvatarQutu")) $("klipAvatarQutu").addEventListener("click", () => ac("popular"));

// ---------- təsdiq pəncərəsi ----------
let secilen = null;
let ifaTimer = null;

function ifaYenile() {
  const d = klipDurumu();
  const gozle = d.calir && !d.benim && d.qalan > 0;
  const b = $("ktIfa");
  if (!b) return;
  b.classList.toggle("gozle", gozle);
  b.disabled = gozle;
  b.textContent = gozle ? dq(d.qalan) : "İfa etdir";
  if ($("ktXeber")) $("ktXeber").hidden = !d.calir || gozle;
}

function tesdiqAc(c) {
  if (!tesdiq) return;
  secilen = c;
  const onizle = $("ktOnizle");
  if (onizle) {
    onizle.textContent = "";
    const fr = document.createElement("iframe");
    fr.src = "https://www.youtube-nocookie.com/embed/" + c.videoId + "?rel=0&playsinline=1&modestbranding=1";
    fr.allow = "encrypted-media; picture-in-picture";
    onizle.appendChild(fr);
  }
  if ($("ktQiymet")) $("ktQiymet").textContent = String(KLIP_QIYMETI);
  if ($("ktMetn")) $("ktMetn").textContent = ` üçün “${c.title}” musiqi hər kəs üçün ifa edilsin?`;
  ifaYenile();
  clearInterval(ifaTimer);
  ifaTimer = setInterval(ifaYenile, 500);
  tesdiq.hidden = false;
}
function tesdiqBagla() {
  clearInterval(ifaTimer);
  if (tesdiq) tesdiq.hidden = true;
  if ($("ktOnizle")) $("ktOnizle").textContent = "";
  secilen = null;
}
if ($("ktBagla")) $("ktBagla").addEventListener("click", tesdiqBagla);
if ($("ktLegv")) $("ktLegv").addEventListener("click", tesdiqBagla);
if (tesdiq) tesdiq.addEventListener("click", (e) => { if (e.target === tesdiq) tesdiqBagla(); });
if ($("ktIfa")) {
  $("ktIfa").addEventListener("click", async () => {
    const c = secilen;
    if (!c) return;
    const d = klipDurumu();
    if (d.calir && !d.benim && d.qalan > 0) return;
    $("ktIfa").disabled = true;
    const ok = await klipQos(c);
    tesdiqBagla();
    if (ok) {
      yaz(TAR, [sade(c), ...oxu(TAR).filter((x) => x.videoId !== c.videoId)].slice(0, 30));
      bagla();
    }
  });
}
