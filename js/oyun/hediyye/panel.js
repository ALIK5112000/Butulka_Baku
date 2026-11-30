/* panel.js — hediyye.js-dən ayrılıb (js/oyun/hediyye/). Kod dəyişdirilməyib, yalnız import/export əlavə olunub. */
import { PREMIUM_HEDIYYELER, seviyye } from "../premium-hediyye.js";
import { doc, onSnapshot } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { fsdb } from "../../core/firebase.js";
import { BASMA_ARALIQ, BASMA_GECIKME, KLIP_QIYMETI, MAHNI_QIYMETI, SEKIL_PAPKA } from "./ayarlar.js";
import { GEM, MEN, STAR, UREK, gorsel, toast } from "./ortaq.js";
import { SADE_HEDIYYELER } from "./hediyyeler.js";
import { gonder, gonderPremium } from "./gonder.js";
import { meJeton, meXerc, oturacaqlar } from "./durum.js";

export const CSS = `
.hd-root{display:none}
.hd-root.open{display:block}
.hd-top{position:fixed;left:0;right:0;z-index:9990;background:#fff;display:flex;align-items:center;padding:0 3.9vw;box-sizing:border-box;font-family:Roboto,Arial,sans-serif}
.hd-av{width:7.4vw;height:7.4vw;border-radius:50%;background:#3b8fe0;border:0;padding:0;display:flex;align-items:center;justify-content:center;flex:none}
.hd-av svg{width:4.4vw;height:4.4vw}
.hd-ttl{flex:1;margin-left:3.2vw;min-width:0}
.hd-ttl b{display:block;font:700 4.2vw/1.15 Roboto,Arial,sans-serif;color:#8a8a8a;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.hd-ttl span{display:block;font:400 3.5vw/1.15 Roboto,Arial,sans-serif;color:#b5b5b5}
.hd-plus{width:7.3vw;height:7.3vw;border-radius:50%;background:#7cc92f;border:0;padding:0;display:flex;align-items:center;justify-content:center;flex:none}
.hd-plus svg{width:4.2vw;height:4.2vw}
.hd-main{position:fixed;left:0;right:0;bottom:0;z-index:9990;background:#fff;display:flex;flex-direction:column;font-family:Roboto,Arial,sans-serif}
.hd-ctl{background:#f3f0fa;padding:1.8vw 2.4vw 1.6vw;border-bottom:.3vw solid #e1dbf0}
.hd-r1{display:flex;justify-content:space-between;align-items:center}
.hd-seg{display:flex;border:.3vw solid #c9bfe6;border-radius:5vw;overflow:hidden;background:#fff}
.hd-seg button{border:0;background:none;padding:0 3.4vw;height:6.6vw;font:600 3.7vw/1 Roboto,Arial,sans-serif;color:#6c4fd6;border-left:.3vw solid #e1dbf0}
.hd-seg button:first-child{border-left:0}
.hd-seg button.on{background:#6c4fd6;color:#fff}
.hd-tabs{width:100%}
.hd-tabs button{flex:1}
.hd-pm-info{display:none;margin-top:1.8vw}
.hd-root.hd-prem .hd-pm-info{display:block}
.hd-root.hd-prem .hd-ctl{background:#fdf3dc;border-bottom-color:#f0dfb3}
.hd-pm-r1{display:flex;align-items:center;justify-content:flex-end;gap:1.4vw;font:600 3.8vw/1.2 Roboto,Arial,sans-serif;color:#6c4fd6}
.hd-pm-r1 svg{width:6vw;height:5.4vw;flex:none}
.hd-pm-r1 b{font-weight:700}
.hd-pm-r2{display:flex;align-items:center;gap:3vw;margin-top:1.6vw}
.hd-lv{flex:none;display:flex;align-items:center;gap:1.2vw;height:8vw;padding:0 3.4vw 0 2vw;border-radius:4vw;background:#7a5a3a;color:#fff;font:700 4vw/1 Roboto,Arial,sans-serif}
.hd-lv svg{width:4.4vw;height:4.4vw}
.hd-pm-nx{flex:1;min-width:0}
.hd-pm-nx div{display:flex;align-items:center;gap:1.2vw;font:700 4vw/1.2 Roboto,Arial,sans-serif;color:#5a3d1a}
.hd-pm-nx svg{width:5vw;height:4.6vw}
.hd-bar{height:2.4vw;border-radius:1.2vw;background:#e7dcc3;margin-top:1.2vw;overflow:hidden}
.hd-bar i{display:block;height:100%;width:0;border-radius:1.2vw;background:linear-gradient(90deg,#ff9a3d,#ff4f8b,#8b5cf6);transition:width .4s}
.hd-pv{position:fixed;left:0;right:0;bottom:0;z-index:9995;pointer-events:none;background:#000;overflow:hidden;opacity:0;transition:opacity .25s}
.hd-pv.on{opacity:1}
.hd-pv video{width:100%;height:100%;object-fit:cover;object-position:45% 50%;display:block}
.hd-pv-b{position:absolute;left:4vw;right:4vw;top:3vw;padding:2.2vw 3vw;border-radius:4vw;background:linear-gradient(#ffe29a,#f5b94c);color:#4a2b00;text-align:center;font:700 3.7vw/1.3 Roboto,Arial,sans-serif;box-shadow:0 .6vw 2vw rgba(0,0,0,.35)}
.hd-pv-b small{display:block;font:600 3.1vw/1.25 Roboto,Arial,sans-serif}
.hd-pv-b svg{width:3.8vw;height:3.5vw;vertical-align:-.5vw}
.hd-list{flex:1;overflow-y:auto;padding:1vw 0 22vw}
.hd-grid{display:grid;grid-template-columns:repeat(5,1fr)}
.hd-bos{grid-column:1/-1;text-align:center;padding:10vw 4vw;color:#9a9a9a;font:500 4vw/1.3 Roboto,Arial,sans-serif}
.hd-cell{display:flex;flex-direction:column;align-items:center;padding:2.4vw 0 2.4vw;border-radius:2vw;margin:.4vw;-webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;touch-action:manipulation}
.hd-cell:active{background:#efe9ff}
.hd-e{width:15vw;height:14vw;display:flex;align-items:center;justify-content:center;font-size:11.5vw;line-height:1}
.hd-e img{max-width:14vw;max-height:13vw;width:auto;height:auto;object-fit:contain;display:block;pointer-events:none;-webkit-user-drag:none}
.hd-pr{display:flex;align-items:center;gap:1.2vw;margin-top:1.4vw;font:700 4.4vw/1 Roboto,Arial,sans-serif;color:#333}
.hd-pr svg{width:5.2vw;height:5vw}
.hd-x{position:fixed;right:2vw;bottom:2.1vw;width:8.3vw;height:8.3vw;border-radius:50%;background:#7cc92f;border:0;padding:0;z-index:9991;display:flex;align-items:center;justify-content:center;box-shadow:0 .6vw 1.8vw rgba(0,0,0,.3)}
.hd-x svg{width:4.4vw;height:4.4vw}
.hd-tray{position:fixed;right:3.9vw;z-index:9992;display:none;gap:2.4vw;padding:1.6vw 2vw;background:#fff;border-radius:6vw;box-shadow:0 .6vw 2.4vw rgba(0,0,0,.3)}
.hd-tray.open{display:flex}
.hd-tray button{width:10vw;height:10vw;border-radius:50%;border:0;padding:0;display:flex;align-items:center;justify-content:center;font-size:6vw;line-height:1;color:#fff}
.hd-tb{background:#3b8fe0}.hd-tg{background:#f26aa6}.hd-tx{background:#e03d1c;font:700 5vw/1 Roboto,Arial,sans-serif}
.yer.hd-mk .foto{outline:.9vw solid #7cc92f;outline-offset:.2vw;box-shadow:0 0 3vw #7cc92f}
.hd-t{position:fixed;left:50%;bottom:24vw;transform:translateX(-50%);max-width:80vw;text-align:center;z-index:20000;background:rgba(35,35,35,.92);color:#fff;font:500 3.5vw/1.3 Roboto,Arial,sans-serif;padding:2.6vw 4.6vw;border-radius:3vw}
.hd-fxLayer{position:fixed;left:0;top:0;width:0;height:0;z-index:120;pointer-events:none}
.hd-fly{position:fixed;pointer-events:none;line-height:1;will-change:transform,opacity;font-size:11vw}
.hd-fly img{height:1em;width:auto;display:block}
.hd-fly i{position:absolute;right:-3vw;bottom:-2vw;font:700 4vw/1 Roboto,Arial,sans-serif;font-style:normal;color:#fff;background:#6c4fd6;border-radius:3vw;padding:.8vw 1.8vw}
.hd-stkLayer{position:fixed;left:0;top:0;width:0;height:0;z-index:110;pointer-events:none}
.hd-stk{position:fixed;pointer-events:none;line-height:1;will-change:transform;filter:drop-shadow(0 .5vw 1vw rgba(0,0,0,.35))}
.hd-stk img{height:1em;width:auto;display:block}
.hd-stk.hd-nosh{filter:none}
.hd-spark{position:fixed;pointer-events:none;font-size:3.8vw;line-height:1;margin:-1.9vw 0 0 -1.9vw}
.hd-yf{position:fixed;pointer-events:none;will-change:transform}
.hd-yf-r,.hd-yf-s{position:absolute;left:0;top:0;width:100%;height:100%;display:flex;align-items:center;justify-content:center;line-height:1;will-change:transform}
.hd-yf img,.hd-yig img{width:100%;height:100%;object-fit:contain;display:block}
.hd-yf i{position:absolute;right:-3vw;bottom:-2vw;font:700 4vw/1 Roboto,Arial,sans-serif;font-style:normal;color:#fff;background:#6c4fd6;border-radius:3vw;padding:.8vw 1.8vw}
.hd-yigQat{position:fixed;left:0;top:0;width:0;height:0;z-index:110;pointer-events:none}
.hd-yig{position:fixed;pointer-events:none;display:flex;align-items:center;justify-content:center;line-height:1;will-change:transform,opacity}
/* "Musiqi qoy" rejimi: yalnız klip və mahnı stikerləri, sadə başlıq (profil kartındakı musiqi düyməsindən açılır) */
.hd-root.hd-musiqi .hd-av,.hd-root.hd-musiqi .hd-plus,.hd-root.hd-musiqi .hd-ctl,.hd-root.hd-musiqi .hd-tray{display:none!important}
.hd-root.hd-musiqi .hd-ttl{margin-left:0}
`;

export const st = document.createElement("style");

st.textContent = CSS;

document.head.appendChild(st);

/* ---------- Panel ---------- */
export const root = document.createElement("div");

root.className = "hd-root";

root.innerHTML =
  '<div class="hd-top"><button class="hd-av" aria-label="Profil"><svg viewBox="0 0 24 24" fill="#fff"><circle cx="12" cy="8" r="4.2"/><path d="M3.5 21c0-4.6 3.8-7 8.5-7s8.5 2.4 8.5 7z"/></svg></button>' +
    '<div class="hd-ttl"><b id="hdAd">...</b><span id="hdSub">üçün hədiyyə göndər</span></div>' +
    '<button class="hd-plus" aria-label="Bonus ürək al"><svg viewBox="0 0 24 24"><path d="M12 4v16M4 12h16" stroke="#fff" stroke-width="4" stroke-linecap="round"/></svg></button></div>' +
  '<div class="hd-main"><div class="hd-ctl">' +
    '<div class="hd-r1"><div class="hd-seg hd-tabs"><button data-k="premium">Premium</button><button data-k="sade" class="on">Sadə</button></div></div>' +
    '<div class="hd-pm-info">' +
      '<div class="hd-pm-r1">' + GEM + '<b id="hdJeton">…</b><span>· alıcı qiymətin yarısını jeton kimi alır</span></div>' +
      '<div class="hd-pm-r2"><div class="hd-lv">' + STAR + '<span id="hdLv">1</span></div>' +
        '<div class="hd-pm-nx"><div><span id="hdNx"></span><span id="hdNxG">' + GEM + '</span></div><div class="hd-bar"><i id="hdBarI"></i></div></div></div>' +
    '</div>' +
  '</div><div class="hd-list"><div class="hd-grid"></div></div></div>' +
  '<div class="hd-tray"><button class="hd-tb" aria-label="Oğlanlar">👦</button><button class="hd-tg" aria-label="Qızlar">👧</button><button class="hd-tx" aria-label="Seçimi dayandır">✕</button></div>' +
  '<button class="hd-x" aria-label="Bağla"><svg viewBox="0 0 24 24"><path d="M5 5l14 14M19 5L5 19" stroke="#fff" stroke-width="3.4" stroke-linecap="round"/></svg></button>';

document.body.appendChild(root);

export const $ = s => root.querySelector(s);

export const grid = $(".hd-grid");

export let hedef = null, hedefAd = "...", tab = "sade", uUnsub = null, musiqiModu = false;

export const isaret = new Set();

export const tray = $(".hd-tray");

/* hədiyyənin göndəriləcəyi oyunçular: seçilmişlər varsa onlar, yoxsa paneli açdığım oyunçu */
export function alicilar() {
  return isaret.size ? [...isaret].filter(u => u !== MEN) : (hedef ? [hedef] : []);
}

/* ---------- Basıb saxlama (sadə hədiyyələr), ÇOXBARMAQ ----------
   Bir-bir basanda: hər basış 1 hədiyyə göndərir (neçə dəfə basılıbsa o qədər).
   Basıb saxlayanda: BASMA_GECIKME-dən sonra davamlı göndərir, əl çəkiləndə dayanır.
   Hər barmaq (pointerId) ayrıca izlənir: bir barmaq bir hədiyyəni saxlayıb davamlı göndərərkən başqa barmaqla başqa
   hədiyyələri də (bir-bir basaraq və ya saxlayaraq) eyni anda göndərmək olar, biri o birini kəsmir.
   Barmaq sürüşdürüb siyahını fırladanda (pointercancel) o barmaq heç nə göndərmir. */
export const basmalar = new Map();

export function basmaBitir(id, tekGonder) {
  const b = basmalar.get(id);
  if (!b) return;
  basmalar.delete(id);
  clearTimeout(b.t);
  clearInterval(b.iv);
  if (tekGonder && !b.davam) gonder(b.g, 1, b.alanlar);
}

export function basmaHamisiniBitir() {
  for (const id of [...basmalar.keys()]) basmaBitir(id, false);
}

export function basmaBasla(e, g) {
  if (e.pointerType === "mouse" && e.button !== 0) return;
  const id = e.pointerId;
  basmaBitir(id, false);
  const alanlar = alicilar();
  const b = { g, alanlar, davam: false, t: 0, iv: 0 };
  b.t = setTimeout(() => {
    b.davam = true;
    if (!gonder(g, 1, alanlar)) { basmaBitir(id, false); return; }
    b.iv = setInterval(() => { if (!gonder(g, 1, alanlar)) basmaBitir(id, false); }, BASMA_ARALIQ);
  }, BASMA_GECIKME);
  basmalar.set(id, b);
}

/* barmağı qaldıranda yalnız həmin barmağın basması bitir, qalan barmaqlar işləməyə davam edir */
window.addEventListener("pointerup", e => basmaBitir(e.pointerId, true));

window.addEventListener("pointercancel", e => basmaBitir(e.pointerId, false));

window.addEventListener("blur", basmaHamisiniBitir);

document.addEventListener("visibilitychange", () => { if (document.hidden) basmaHamisiniBitir(); });

export function ciz() {
  basmaHamisiniBitir();
  root.classList.toggle("hd-prem", tab === "premium" && !musiqiModu);
  premiumInfoYenile();
  grid.innerHTML = "";
  if (tab === "sade" || musiqiModu) {
    const musiqiKafel = (img, emoji, qiymet, ac) => {
      const m = document.createElement("div");
      m.className = "hd-cell";
      m.innerHTML = '<div class="hd-e">' + gorsel({ img, e: emoji }) + '</div><div class="hd-pr">' + UREK + qiymet + "</div>";
      m.onclick = ac;
      grid.appendChild(m);
    };
    musiqiKafel(SEKIL_PAPKA + "klip.png", "🎬", KLIP_QIYMETI, () => {
      const kimin = hedef;
      bagla();
      const bt = document.getElementById("musiqiBtn1");
      if (!bt) { if (window.MusiqiPanel) window.MusiqiPanel.open("popular"); return; }
      window.__klipHedef = (kimin && kimin !== MEN) ? kimin : null;
      bt.click();
      klipHedefIzle();
    });
    musiqiKafel(SEKIL_PAPKA + "mahni.png", "🎵", MAHNI_QIYMETI, () => {
      const kimin = hedef;
      bagla();
      const bt = document.getElementById("musiqiBtn2");
      window.__klipHedef = (kimin && kimin !== MEN) ? kimin : null;
      if (bt) { bt.click(); klipHedefIzle(); }
      else if (window.MusiqiPanel) window.MusiqiPanel.open("popular");
    });
  }
  /* "Musiqi qoy" rejimində hədiyyələr göstərilmir, yalnız klip və mahnı */
  if (musiqiModu) return;

  if (tab === "premium") {
    /* premium hədiyyələr premium-hediyye.js faylındadır; bir toxunuş = bir hədiyyə */
    if (!PREMIUM_HEDIYYELER.length) {
      const b = document.createElement("div");
      b.className = "hd-bos";
      b.textContent = "Premium hədiyyələr tezliklə əlavə olunacaq";
      grid.appendChild(b);
      return;
    }
    PREMIUM_HEDIYYELER.forEach(g => {
      const c = document.createElement("div");
      c.className = "hd-cell";
      c.innerHTML = '<div class="hd-e">' + gorsel(g) + '</div><div class="hd-pr">' + GEM + g.q + "</div>";
      c.onclick = () => { gonderPremium(g); };
      grid.appendChild(c);
    });
    return;
  }

  /* "Sadə" bölməsi: basıb saxlayanda davamlı, bir-bir basanda hər basışa 1 hədiyyə; çox barmaqla eyni anda */
  SADE_HEDIYYELER.forEach(g => {
    const c = document.createElement("div");
    c.className = "hd-cell";
    c.innerHTML = '<div class="hd-e">' + gorsel(g) + '</div><div class="hd-pr">' + UREK + g.q + "</div>";
    c.addEventListener("pointerdown", e => basmaBasla(e, g));
    c.addEventListener("contextmenu", e => e.preventDefault());
    grid.appendChild(c);
  });
}

root.querySelectorAll(".hd-tabs button").forEach(b => b.onclick = () => {
  tab = b.dataset.k;
  root.querySelectorAll(".hd-tabs button").forEach(x => x.classList.toggle("on", x === b));
  ciz();
});

export function klipHedefIzle() {
  const pen = document.getElementById("klipPenceresi");
  if (!pen) { setTimeout(() => { window.__klipHedef = null; }, 120000); return; }
  const mo = new MutationObserver(() => { if (pen.hidden) { mo.disconnect(); setTimeout(() => { window.__klipHedef = null; }, 10000); } });
  mo.observe(pen, { attributes: true, attributeFilter: ["hidden"] });
}

export function yerlesdir() {
  const u = document.getElementById("ustPanel"), c = document.getElementById("chatYeri");
  const ur = u ? u.getBoundingClientRect() : null, cr = c ? c.getBoundingClientRect() : null;
  const top = $(".hd-top"), main = $(".hd-main");
  top.style.top = (ur && ur.height > 0 ? ur.top : 0) + "px";
  top.style.height = (ur && ur.height > 0 ? ur.height : innerWidth * 0.124) + "px";
  main.style.top = (cr && cr.height > 0 ? cr.top : innerHeight * 0.55) + "px";
  tray.style.top = ((ur && ur.height > 0 ? ur.bottom : innerWidth * 0.124) + innerWidth * 0.01) + "px";
}

window.addEventListener("resize", () => { if (root.classList.contains("open")) yerlesdir(); });

/* musiqi=true: "Musiqi qoy" rejimi (yalnız klip + mahnı, həmin oyunçu adına). Öz kartından açılanda adına qoşulmur. */
export function ac(uid, musiqi) {
  if (!uid || (uid === MEN && !musiqi)) return;
  const my = document.getElementById("modalYer");
  if (my && getComputedStyle(my).display !== "none") return;
  if (uUnsub) { uUnsub(); uUnsub = null; }
  if (!root.classList.contains("open")) { isaret.clear(); tray.classList.remove("open"); }
  if (musiqi) { isaret.clear(); tray.classList.remove("open"); }
  musiqiModu = !!musiqi;
  root.classList.toggle("hd-musiqi", musiqiModu);
  hedef = uid;
  hedefAd = "..."; basliq();
  uUnsub = onSnapshot(doc(fsdb, "users", uid), s => { hedefAd = (s.data() || {}).username || "Oyunçu"; basliq(); }, () => {});
  yerlesdir(); ciz();
  root.classList.add("open");
}

export function bagla() {
  basmaHamisiniBitir();
  root.classList.remove("open");
  root.classList.remove("hd-musiqi");
  musiqiModu = false;
  if (uUnsub) { uUnsub(); uUnsub = null; }
  hedef = null;
  isaret.clear(); tray.classList.remove("open"); markYenile();
}

$(".hd-x").onclick = bagla;

$(".hd-av").onclick = () => { if (hedef && window.ProfilKart) window.ProfilKart.ac(hedef); };

$(".hd-plus").onclick = () => tray.classList.toggle("open");

export function basliq() {
  if (musiqiModu) {
    $("#hdAd").textContent = "Musiqi qoy";
    $("#hdSub").textContent = (hedef && hedef !== MEN) ? hedefAd + " adına" : "";
    return;
  }
  if (isaret.size) { $("#hdAd").textContent = "Seçilmiş: " + isaret.size; $("#hdSub").textContent = "oyunçuya hədiyyə göndər"; }
  else { $("#hdAd").textContent = hedefAd; $("#hdSub").textContent = "üçün hədiyyə göndər"; }
}

export function markYenile() {
  for (const u of [...isaret]) if (!Object.values(oturacaqlar).some(o => o && o.uid === u)) isaret.delete(u);
  const var_ = new Set();
  for (const k in oturacaqlar) { const o = oturacaqlar[k]; if (o && isaret.has(o.uid)) var_.add(k); }
  document.querySelectorAll("#masa .yer").forEach(el => {
    const m = /yer-(\d+)/.exec(el.className);
    el.classList.toggle("hd-mk", !!(m && var_.has(m[1])));
  });
  basliq();
}

setInterval(markYenile, 400);

export function isaretle(uid) {
  if (!uid || uid === MEN) return;
  if (isaret.has(uid)) isaret.delete(uid); else isaret.add(uid);
  markYenile();
}

export function toplu(qiz) {
  const l = [];
  for (const k in oturacaqlar) { const o = oturacaqlar[k]; if (o && o.uid && o.uid !== MEN && (o.cins === "q") === qiz) l.push(o.uid); }
  if (!l.length) { toast(qiz ? "Masada qız yoxdur" : "Masada oğlan yoxdur"); return; }
  const hamisi = l.every(u => isaret.has(u));
  l.forEach(u => (hamisi ? isaret.delete(u) : isaret.add(u)));
  markYenile();
}

$(".hd-tg").onclick = () => toplu(true);

$(".hd-tb").onclick = () => toplu(false);

$(".hd-tx").onclick = () => { isaret.clear(); tray.classList.remove("open"); markYenile(); };

window.HediyyePanel = { ac, bagla, hedef: () => hedef, modu: () => root.classList.contains("open") && tray.classList.contains("open"), isaretle, acMusiqi: uid => ac(uid, true) };

/* Premium paneli: jeton balansı + səviyyə (yalnız Premium bölməsində görünür) */
export function premiumInfoYenile() {
  const j = $("#hdJeton");
  if (!j) return;
  const sv = seviyye(meXerc || 0);
  j.textContent = meJeton === null ? "…" : meJeton;
  $("#hdLv").textContent = sv.no;
  $("#hdNx").textContent = sv.max ? "Maksimum səviyyə" : "Növbəti səviyyəyə " + sv.qalan;
  $("#hdNxG").style.display = sv.max ? "none" : "inline-flex";
  $("#hdBarI").style.width = sv.faiz + "%";
}
