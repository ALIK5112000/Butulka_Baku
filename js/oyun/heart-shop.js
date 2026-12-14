import { fsdb } from "../core/firebase.js";
import { cariOyuncu } from "./yardimci.js";
import { doc, runTransaction, getDoc, updateDoc } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const IMG = "images/bonus/";
const JETON_ALANI = null;
const ADAYLAR = ["jeton", "jetonlar", "jetons", "coins", "coin", "tokens", "token"];
const BONUS_SANIYE = 2400;
const ODUL = [200, 300, 400, 500, 600, 700, 800, 900, 1000];
const BONUS_PAKET = { hearts: 105, cost: 100 };

const PACKS = [
  { top: "PREMIUM<br>İCAZƏNAMƏ", icon: "🎟️", img: "premium.png", btn: "Təfərrüatlar", color: "blue" },
  { top: "<b>VIP</b><small>STATUS</small>", icon: "👑", img: "vip.png", btn: "Təfərrüatlar", color: "blue", vip: true },
  { hearts: 14000, bonus: 40, cost: 10000, icon: "🧰", img: "sandiq.png", btn: "10000", color: "green", tag: ["Ən yaxşı təklif", "pink"], big: true },
  { hearts: 6500, bonus: 30, cost: 5000, icon: "🛢️", img: "cellek.png", btn: "5000", color: "green" },
  { hearts: 1200, bonus: 20, cost: 1000, icon: "🏺", img: "qazan.png", btn: "1000", color: "green", tag: ["Ən yaxşı", "purple"] },
  { hearts: 575, bonus: 15, cost: 500, icon: "👝", img: "kise.png", btn: "500", color: "green" },
  { hearts: 270, bonus: 8, cost: 250, icon: "🎁", img: "hediyye.png", btn: "250", color: "green" },
  { bonusKart: true, icon: "❤️", img: "urekler.png", color: "cyan", tag: ["Pulsuz", "purple"], free: true }
];

if (!document.getElementById("hs-style")) {
  const st = document.createElement("style");
  st.id = "hs-style";
  st.textContent = `
body .hs-overlay{position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;max-width:100vw!important;left:0!important;right:0!important;top:0!important;bottom:0!important;margin:0!important;z-index:99999!important;display:none!important;align-items:center!important;justify-content:center!important;background:rgba(0,0,0,.62)!important;box-sizing:border-box!important;padding:10px!important}
body .hs-overlay.open{display:flex!important;opacity:1!important;visibility:visible!important;pointer-events:auto!important}
body .hs-overlay .hs-modal{position:relative!important;left:auto!important;right:auto!important;top:auto!important;bottom:auto!important;margin:0 auto!important;width:min(94vw,420px)!important;max-width:100%!important;max-height:90vh!important;display:flex!important;flex-direction:column!important;box-sizing:border-box!important;padding:12px 10px 13px!important;border-radius:22px!important;border:2px solid #6e5646!important;
  background:radial-gradient(120% 60% at 15% 0%,rgba(150,105,70,.18),transparent 60%),radial-gradient(90% 50% at 100% 80%,rgba(150,105,70,.14),transparent 60%),linear-gradient(165deg,#1f1b21,#121014)!important;
  box-shadow:0 10px 40px rgba(0,0,0,.7),inset 0 0 0 1px rgba(255,210,160,.10)!important;transform:none!important}
body .hs-overlay .hs-close{position:absolute!important;top:-14px!important;right:-6px!important;width:44px!important;height:44px!important;padding:0!important;border:0!important;background:url(${IMG}baglamaq.png?v=1) center/contain no-repeat!important;font-size:0!important;color:transparent!important;cursor:pointer!important;z-index:5!important;box-shadow:none!important}
body .hs-overlay .hs-title{text-align:center!important;font:700 21px/1.2 Arial,sans-serif!important;color:#ead9bf!important;margin:2px 0 10px!important;text-shadow:0 2px 3px rgba(0,0,0,.6)!important}
body .hs-overlay .hs-scroll{width:100%!important;overflow-y:auto!important;overflow-x:hidden!important;-webkit-overflow-scrolling:touch!important;padding-top:12px!important;margin-top:-4px!important;box-sizing:border-box!important}
body .hs-overlay .hs-grid{display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:8px!important;width:100%!important;box-sizing:border-box!important}
body .hs-overlay .hs-card{position:relative!important;min-width:0!important;width:100%!important;display:flex!important;flex-direction:column!important;align-items:center!important;box-sizing:border-box!important;aspect-ratio:285/445!important;padding:8px 5px 7px!important;border-radius:14px!important;border:2px solid #8b6c58!important;
  background:linear-gradient(180deg,#27232b,#16131a)!important;box-shadow:inset 0 0 0 1px rgba(255,205,160,.12),0 3px 8px rgba(0,0,0,.5)!important;overflow:visible!important}
body .hs-overlay .hs-top{min-height:2.4em!important;max-width:100%!important;text-align:center!important;color:#f2e4cf!important;font:700 19px/1.1 Arial,sans-serif!important;display:flex!important;flex-direction:column!important;align-items:center!important;justify-content:center!important;white-space:nowrap!important}
body .hs-overlay .hs-top small{display:block!important;font-size:11px!important;font-weight:700!important;color:#e3d3bb!important;margin-top:3px!important;letter-spacing:.1px!important}
body .hs-overlay .hs-top .hs-h{width:.8em!important;height:.8em!important;margin-right:4px!important;vertical-align:-1px!important}
body .hs-overlay .hs-top.gold{color:#dfb67a!important;font-size:11px!important;letter-spacing:.2px!important;text-transform:uppercase!important}
body .hs-overlay .hs-top.gold b{font-size:16px!important}
body .hs-overlay .hs-top.gold small{color:#dfb67a!important;font-size:12px!important;margin-top:0!important}
body .hs-overlay .hs-card.big .hs-top{visibility:hidden!important}
body .hs-overlay .hs-img{flex:1!important;min-height:0!important;width:100%!important;display:flex!important;align-items:center!important;justify-content:center!important;font-size:40px!important;overflow:hidden!important}
body .hs-overlay .hs-img img{max-width:100%!important;max-height:100%!important;width:auto!important;height:auto!important;object-fit:contain!important;display:block!important;pointer-events:none!important}
body .hs-overlay .hs-card.big .hs-img{margin-top:-14px!important}
body .hs-overlay .hs-card.big .hs-img img{transform:scale(1.12)!important}
body .hs-overlay .hs-btn{width:100%!important;max-width:100%!important;box-sizing:border-box!important;padding:6px 2px!important;border-radius:9px!important;font:700 15px Arial,sans-serif!important;cursor:pointer!important;margin-top:4px!important}
body .hs-overlay .hs-btn.blue{background:linear-gradient(#f3d9a8,#cf9f62)!important;border:1px solid #f7e4be!important;color:#4b3120!important;font-size:13px!important;box-shadow:0 2px 4px rgba(0,0,0,.5)!important}
body .hs-overlay .hs-btn.green,body .hs-overlay .hs-btn.cyan{background:linear-gradient(#5d5d69,#2c2c37)!important;border:2px solid #cfcfda!important;color:#f4ead8!important;outline:2px dotted rgba(255,255,255,.35)!important;outline-offset:-5px!important;box-shadow:0 2px 4px rgba(0,0,0,.55)!important}
body .hs-overlay .hs-card.big .hs-btn.green{background:linear-gradient(#2d7d5a,#15513a)!important;border:2px solid #c9a47a!important;color:#fff!important;outline:0!important}
body .hs-overlay .hs-tag{position:absolute!important;top:-2px!important;left:50%!important;transform:translateX(-50%)!important;max-width:96%!important;width:max-content!important;box-sizing:border-box!important;text-align:center!important;padding:3px 6px 5px!important;font:700 10px Arial,sans-serif!important;color:#f1e2c4!important;
  background:linear-gradient(#21614a,#143a2d)!important;border:1px solid #b79266!important;border-radius:4px 4px 12px 12px!important;z-index:2!important;white-space:nowrap!important}
body .hs-overlay .hs-tag.purple{display:none!important}
body .hs-overlay .hs-card.free .hs-tag.purple{display:block!important;top:-12px!important;width:auto!important;padding:3px 8px!important;background:#2b2731!important;border:1px solid #6f6470!important;border-radius:8px!important;color:#e8dccb!important}
body .hs-overlay .hs-sellers{position:relative!important;margin-top:12px!important;padding:12px 36px 12px 12px!important;text-align:center!important;font:700 19px Arial,sans-serif!important;color:#e4d1b3!important;border-radius:12px!important;border:2px solid #7e6454!important;
  background:linear-gradient(#5f4e46,#3a2e29)!important;box-shadow:0 2px 6px rgba(0,0,0,.5)!important;cursor:pointer!important;box-sizing:border-box!important;width:100%!important}
body .hs-overlay .hs-sellers::after{content:'›'!important;position:absolute!important;right:18px!important;top:50%!important;transform:translateY(-52%)!important;font-size:28px!important;line-height:1!important}
body .hs-toast{position:fixed!important;left:50%!important;bottom:24px!important;transform:translateX(-50%)!important;max-width:82vw!important;text-align:center!important;z-index:100000!important;
  background:rgba(28,24,30,.95)!important;color:#f4ead8!important;border:1px solid #8b6c58!important;font:700 14px/1.35 Arial,sans-serif!important;padding:9px 15px!important;border-radius:10px!important;
  opacity:0!important;pointer-events:none!important;transition:opacity .2s!important}
body .hs-toast.show{opacity:1!important}
body .hs-fly{position:fixed!important;z-index:100001!important;width:24px!important;height:24px!important;pointer-events:none!important;will-change:transform,opacity!important}
body .hs-fly svg{width:100%!important;height:100%!important;filter:drop-shadow(0 2px 4px rgba(0,0,0,.45))!important}
`;
  document.head.appendChild(st);
}

const HEART = '<svg class="hs-h" viewBox="0 0 24 24"><path fill="#e63946" d="M12 21s-8-5.2-8-11a4.6 4.6 0 0 1 8-3 4.6 4.6 0 0 1 8 3c0 5.8-8 11-8 11z"/><path fill="#ff9aa2" opacity=".7" d="M7 8.2a2.3 2.3 0 0 1 3-1.3c-1.6-.2-2.8.5-3 1.3z"/></svg>';

const ov = document.createElement("div");
ov.className = "hs-overlay";
ov.innerHTML = '<div class="hs-modal"><button type="button" class="hs-close">×</button><div class="hs-title">Ürəklər satın al</div><div class="hs-scroll"><div class="hs-grid"></div><div class="hs-sellers">Satıcılardan al</div></div></div>';
const grid = ov.querySelector(".hs-grid");

const toastEl = document.createElement("div");
toastEl.className = "hs-toast";
document.body.appendChild(ov);
document.body.appendChild(toastEl);

let toastTimer = null;
function toast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2600);
}

function jetonAlani(p) {
  if (JETON_ALANI) return JETON_ALANI;
  for (const k of ADAYLAR) {
    if (p[k] !== undefined && p[k] !== null && isFinite(Number(p[k]))) return k;
  }
  return null;
}

function yaz(n) {
  try { localStorage.setItem("son_urek_sayi", String(n)); } catch (_) {}
  if (typeof window.urekYaz === "function") window.urekYaz(n);
  else {
    const el = document.getElementById("urekSayi");
    if (el) el.textContent = n;
  }
}

function pulse() {
  const h = document.getElementById("urekBtn");
  if (h && h.animate) {
    h.animate([{ transform: "scale(1)" }, { transform: "scale(1.3)" }, { transform: "scale(1)" }], { duration: 240 });
  }
}

function uc(sx, sy, evvel, qazanc, bitdi) {
  const hb = document.getElementById("urekBtn");
  if (!hb) { yaz(evvel + qazanc); bitdi(); return; }
  const rect = hb.getBoundingClientRect();
  const tx = rect.left + rect.width / 2;
  const ty = rect.top + rect.height / 2;
  const N = 8;
  let gelen = 0;

  for (let i = 0; i < N; i++) {
    const h = document.createElement("div");
    h.className = "hs-fly";
    h.innerHTML = HEART;
    h.style.left = (sx - 12) + "px";
    h.style.top = (sy - 12) + "px";
    document.body.appendChild(h);

    const dx = tx - sx;
    const dy = ty - sy;
    const ox = (Math.random() - 0.5) * 80;
    const oy = -Math.random() * 40;

    const anim = h.animate([
      { transform: "translate(0,0) scale(.6)", opacity: 0 },
      { transform: `translate(${dx * 0.45 + ox}px,${dy * 0.45 + oy}px) scale(1)`, opacity: 1, offset: 0.45 },
      { transform: `translate(${dx}px,${dy}px) scale(.55)`, opacity: 1 }
    ], { duration: 820, delay: i * 65, easing: "ease-in", fill: "both" });

    anim.onfinish = () => {
      h.remove();
      gelen++;
      yaz(Math.round(evvel + (qazanc * gelen) / N));
      pulse();
      if (gelen === N) bitdi();
    };
  }
}

let mesgul = false;
async function satinAl(btn, islem) {
  if (mesgul) return;
  const cari = cariOyuncu();
  if (!cari || !cari.docId) {
    toast("Hesaba giriş edilməyib");
    return;
  }
  mesgul = true;
  const br = btn.getBoundingClientRect();
  const sx = br.left + br.width / 2;
  const sy = br.top + br.height / 2;
  const evvel = parseInt(document.getElementById("urekSayi")?.textContent, 10) || 0;

  window.__urekHold = true;
  const sigorta = setTimeout(() => { window.__urekHold = false; }, 8000);
  const buraxdir = () => {
    clearTimeout(sigorta);
    window.__urekHold = false;
    if (window.__urekSon != null) yaz(window.__urekSon);
  };

  let qazanc;
  try {
    qazanc = await islem(doc(fsdb, "users", cari.docId));
  } catch (e) {
    buraxdir();
    mesgul = false;
    if (e.message === "YETMIR") toast("Kifayət qədər jetonunuz yoxdur");
    else if (e.message === "HELE") toast("Bonus hələ hazır deyil");
    else if (e.message === "ALAN") toast("Jeton sahəsi tapılmadı. Sahələr: " + e.acarlar);
    else {
      console.error(e);
      toast("Xəta baş verdi, yenidən cəhd edin");
    }
    return;
  }

  close();
  uc(sx, sy, evvel, qazanc, () => {
    buraxdir();
    mesgul = false;
  });
}

function al(p, btn) {
  return satinAl(btn, (ref) => runTransaction(fsdb, async (tx) => {
    const s = await tx.get(ref);
    const d = s.data() || {};
    const sahe = jetonAlani(d);
    if (!sahe) {
      const e = new Error("ALAN");
      e.acarlar = Object.keys(d).join(", ");
      throw e;
    }
    const jeton = Number(d[sahe]) || 0;
    if (jeton < p.cost) throw new Error("YETMIR");
    tx.update(ref, {
      [sahe]: jeton - p.cost,
      hearts: (Number(d.hearts) || 0) + p.hearts
    });
    return p.hearts;
  }));
}

const bonus = { yuklendi: true, qalan: BONUS_SANIYE, seviyye: 0 };
const B = {};
const fmt = (s) => String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");
const lk = () => "bonus_qalan_" + ((cariOyuncu() || {}).docId || "qonaq");

function bonusGuncelle() {
  if (!B.tag || !B.btn || !B.num || !B.sub) return;
  const l = bonus.seviyye % ODUL.length;
  const hazir = bonus.yuklendi && bonus.qalan <= 0;
  B.num.textContent = BONUS_PAKET.hearts;
  B.sub.textContent = "🎁 +" + ODUL[l] + " ürək";
  B.tag.textContent = hazir ? "Hazırdır" : fmt(bonus.qalan);
  B.btn.textContent = hazir ? "Götür" : String(BONUS_PAKET.cost);
  B.btn.className = "hs-btn " + (hazir ? "cyan" : "green");
}

function saxlaLocal() {
  try { localStorage.setItem(lk(), JSON.stringify({ q: bonus.qalan, l: bonus.seviyye })); } catch (_) {}
}

function yazFs() {
  const cari = cariOyuncu();
  if (!cari || !cari.docId || !bonus.yuklendi) return;
  updateDoc(doc(fsdb, "users", cari.docId), { bonusQalan: bonus.qalan }).catch(() => {});
}

async function bonusAl() {
  if (!bonus.yuklendi) return;
  if (bonus.qalan > 0) {
    toast("Bonus üçün hələ " + fmt(bonus.qalan) + " qalıb");
    return;
  }
  return satinAl(B.btn, async (ref) => {
    await updateDoc(ref, { bonusQalan: 0 }).catch(() => {});
    const odul = await runTransaction(fsdb, async (tx) => {
      const d = (await tx.get(ref)).data() || {};
      if (Number.isFinite(d.bonusQalan) && d.bonusQalan > 0) throw new Error("HELE");
      const l = (Number.isFinite(d.bonusSeviyye) ? d.bonusSeviyye : 0) % ODUL.length;
      tx.update(ref, {
        hearts: (Number(d.hearts) || 0) + ODUL[l],
        bonusQalan: BONUS_SANIYE,
        bonusSeviyye: (l + 1) % ODUL.length
      });
      return ODUL[l];
    });
    bonus.seviyye = (bonus.seviyye + 1) % ODUL.length;
    bonus.qalan = BONUS_SANIYE;
    saxlaLocal();
    bonusGuncelle();
    return odul;
  });
}

function lokalBonusOxu() {
  try {
    const l = JSON.parse(localStorage.getItem(lk()) || "null");
    if (l && Number.isFinite(l.q)) {
      bonus.seviyye = Number.isFinite(l.l) ? l.l : 0;
      bonus.qalan = Math.max(0, Math.min(BONUS_SANIYE, l.q));
      bonusGuncelle();
    }
  } catch (_) {}
}

async function bonusBasla(yalnizLokal = false) {
  lokalBonusOxu();
  if (yalnizLokal) return;

  const cari = cariOyuncu();
  if (!cari || !cari.docId) return;
  try {
    const d = (await getDoc(doc(fsdb, "users", cari.docId))).data() || {};
    bonus.seviyye = Number.isFinite(d.bonusSeviyye) ? d.bonusSeviyye : 0;
    let q = Number.isFinite(d.bonusQalan) ? d.bonusQalan : BONUS_SANIYE;
    try {
      const l = JSON.parse(localStorage.getItem(lk()) || "null");
      if (l && l.l === bonus.seviyye && Number.isFinite(l.q) && l.q < q) q = l.q;
    } catch (_) {}
    bonus.qalan = Math.max(0, Math.min(BONUS_SANIYE, q));
    bonusGuncelle();
  } catch (e) {
    console.error(e);
  }
}

let sonTik = Date.now();
let tikSay = 0;
setInterval(() => {
  const indi = Date.now();
  const dt = Math.min(5, Math.round((indi - sonTik) / 1000));
  if (dt < 1) return;
  sonTik = indi;
  if (!bonus.yuklendi || bonus.qalan <= 0 || document.visibilityState !== "visible") return;
  const oe = document.getElementById("oyunEkrani");
  if (!oe || !oe.classList.contains("aktiv")) return;
  bonus.qalan = Math.max(0, bonus.qalan - dt);
  saxlaLocal();
  bonusGuncelle();
  tikSay += dt;
  if (bonus.qalan <= 0 || tikSay >= 20) {
    tikSay = 0;
    yazFs();
  }
}, 1000);

document.addEventListener("visibilitychange", () => {
  sonTik = Date.now();
  if (document.visibilityState === "hidden") yazFs();
});
window.addEventListener("pagehide", yazFs);

/* ===== VIP pəncərəsi =====
   Shadow DOM-da qurulur: layihədəki başqa CSS faylları bunun görünüşünü poza bilmir.
   Bütün şəkillər VIP_QOVLUQ qovluğundan götürülür. Fayl adları yalnız bu sabitlərdə dəyişdirilir.
   Şəkil tapılmasa boş yer qalmır, əvəzinə emoji göstərilir. */
const VIP_QOVLUQ = IMG;
const VIP_SLAYDLAR = [
  { f: "vip1.png", c: "VIP hədiyyələr" },
  { f: "vip2.png", c: "Gülərüzlər və söhbətdəki rəng" },
  { f: "vip3.png", c: "Xüsusi butulka" },
  { f: "vip4.png", c: "Profildə fərqlənmə" },
  { f: "vip5.png", c: "VIP jestlər və jetonlar" },
  { f: "vip6.png", c: "Təpik vur və qoru" }
];
const VIP_TAC = "vip-tac.png";
const VIP_JETON = "coin.png";
const VIP_BAGLA = "baglamaq.png";

function vipResim(ad, emoji) {
  const im = document.createElement("img");
  im.alt = "";
  im.decoding = "async";
  im.onerror = () => {
    if (!emoji) { im.remove(); return; }
    const sp = document.createElement("span");
    sp.className = "em";
    sp.textContent = emoji;
    im.replaceWith(sp);
  };
  im.src = VIP_QOVLUQ + ad + "?v=1";
  return im;
}

const vipHost = document.createElement("div");
vipHost.style.cssText = "position:fixed;inset:0;z-index:99999;display:none";
const vipRoot = vipHost.attachShadow({ mode: "open" });
vipRoot.innerHTML = `
<style>
*{box-sizing:border-box;margin:0;padding:0;-webkit-tap-highlight-color:transparent}
.ov{all:initial;box-sizing:border-box;position:fixed;inset:0;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(0,0,0,.62);font-family:Roboto,"Segoe UI",Arial,sans-serif;font-size:14px;line-height:normal;letter-spacing:normal;text-align:left;color:#f4ead8}
.box{position:relative;width:min(82vw,360px);max-height:92vh;display:flex;flex-direction:column;border-radius:22px;border:2px solid #6e5646;background:radial-gradient(120% 60% at 15% 0%,rgba(150,105,70,.18),transparent 60%),radial-gradient(90% 50% at 100% 80%,rgba(150,105,70,.14),transparent 60%),linear-gradient(165deg,#1f1b21,#121014);box-shadow:0 10px 40px rgba(0,0,0,.7),inset 0 0 0 1px rgba(255,210,160,.10)}
.x{position:absolute;top:-14px;right:-6px;z-index:3;width:44px;height:44px;padding:0;border:0;background:none;cursor:pointer;display:flex;align-items:center;justify-content:center}
.x img{width:100%;height:100%;object-fit:contain;display:block}
.x .em{width:34px;height:34px;border-radius:50%;background:#3a2e29;border:2px solid #8b6c58;color:#ead9bf;display:flex;align-items:center;justify-content:center;font-size:17px;line-height:1}
.top{flex:1 1 auto;min-height:0;overflow-y:auto;padding:20px 14px 10px;text-align:center}
.ttl{font-size:17px;font-weight:700;color:#ead9bf;margin-bottom:8px;text-shadow:0 2px 3px rgba(0,0,0,.6)}
.dsc{font-size:12.5px;line-height:1.45;color:#cbb89b;padding:0 4px}
.car{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;margin:12px -14px 0}
.car::-webkit-scrollbar{display:none}
.sl{flex:0 0 100%;min-width:0;scroll-snap-align:center;display:flex;flex-direction:column;align-items:center;padding:0 14px}
.pic{width:100%;height:112px;display:flex;align-items:center;justify-content:center}
.pic img{max-width:80%;max-height:100%;object-fit:contain;display:block}
.pic .em{font-size:60px;line-height:1}
.cap{margin-top:8px;font-size:13px;font-weight:700;color:#ead9bf;line-height:1.3}
.dots{display:flex;justify-content:center;align-items:center;gap:6px;margin:10px 0 8px}
.dots i{display:block;width:7px;height:7px;border-radius:50%;background:rgba(255,255,255,.25);transition:.2s}
.dots i.on{width:18px;border-radius:99px;background:#dfb67a}
.akt{min-height:16px;font-size:12.5px;font-weight:700;color:#7bd856}
.bot{flex:0 0 auto;padding:4px 16px 12px;border-top:1px solid rgba(255,210,160,.14);background:rgba(0,0,0,.2);border-radius:0 0 20px 20px}
.row{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:9px 0}
.row+.row{border-top:1px solid rgba(255,210,160,.08)}
.lbl{display:flex;align-items:center;gap:9px;min-width:0;font-size:16px;font-weight:700;color:#f2e4cf;white-space:nowrap}
.lbl img{width:32px;height:32px;object-fit:contain;flex:0 0 auto;display:block}
.lbl .em{font-size:26px;line-height:1}
.buy{flex:0 0 auto;display:flex;align-items:center;justify-content:center;gap:6px;min-width:120px;height:38px;padding:0 12px;border:1px solid #c9a47a;border-radius:10px;cursor:pointer;font:700 18px/1 Roboto,Arial,sans-serif;color:#fff;background:linear-gradient(#2d7d5a,#15513a);box-shadow:0 2px 4px rgba(0,0,0,.5)}
.buy img{width:22px;height:22px;object-fit:contain;display:block}
.buy:active{transform:translateY(1px)}
</style>
<div class="ov">
  <div class="box">
    <button type="button" class="x" aria-label="Bağla"></button>
    <div class="top">
      <div class="ttl">VIP statusu</div>
      <div class="dsc">VIP oyunçular başqalarından unikal profil və xüsusi hədiyyə dəsti ilə fərqlənirlər.</div>
      <div class="car"></div>
      <div class="dots"></div>
      <div class="akt"></div>
    </div>
    <div class="bot">
      <div class="row">
        <div class="lbl"><span class="tac"></span><span>VIP həftəlik</span></div>
        <button type="button" class="buy" data-gun="7" data-cost="500"><span>500</span></button>
      </div>
      <div class="row">
        <div class="lbl"><span class="tac"></span><span>VIP aylıq</span></div>
        <button type="button" class="buy" data-gun="30" data-cost="1200"><span>1200</span></button>
      </div>
    </div>
  </div>
</div>`;
document.body.appendChild(vipHost);

const vOv = vipRoot.querySelector(".ov");
const vCar = vipRoot.querySelector(".car");
const vDots = vipRoot.querySelector(".dots");
const vAktiv = vipRoot.querySelector(".akt");

vipRoot.querySelector(".x").appendChild(vipResim(VIP_BAGLA, "✕"));
vipRoot.querySelectorAll(".tac").forEach((t) => t.replaceWith(vipResim(VIP_TAC, "👑")));
vipRoot.querySelectorAll(".buy").forEach((b) => b.appendChild(vipResim(VIP_JETON, "")));

VIP_SLAYDLAR.forEach((s) => {
  const sl = document.createElement("div");
  sl.className = "sl";
  const pic = document.createElement("div");
  pic.className = "pic";
  pic.appendChild(vipResim(s.f, "🎁"));
  const cp = document.createElement("div");
  cp.className = "cap";
  cp.textContent = s.c;
  sl.append(pic, cp);
  vCar.appendChild(sl);
  vDots.appendChild(document.createElement("i"));
});
const vDotEls = [...vDots.children];

function vNuqte() {
  const w = vCar.clientWidth || 1;
  const i = Math.max(0, Math.min(VIP_SLAYDLAR.length - 1, Math.round(vCar.scrollLeft / w)));
  vDotEls.forEach((d, k) => d.classList.toggle("on", k === i));
}
vCar.addEventListener("scroll", vNuqte, { passive: true });

let vTimer = null;
let vDayan = false;
let vDayanT = null;
const vDur = () => { vDayan = true; clearTimeout(vDayanT); };
const vBur = () => {
  clearTimeout(vDayanT);
  vDayanT = setTimeout(() => { vDayan = false; }, 3500);
};
vCar.addEventListener("pointerdown", vDur);
vCar.addEventListener("touchstart", vDur, { passive: true });
["pointerup", "pointercancel", "touchend"].forEach((n) => vCar.addEventListener(n, vBur));

function vBasla() {
  vCar.scrollLeft = 0;
  vDayan = false;
  vNuqte();
  clearInterval(vTimer);
  vTimer = setInterval(() => {
    if (vDayan) return;
    const w = vCar.clientWidth || 1;
    const i = (Math.round(vCar.scrollLeft / w) + 1) % VIP_SLAYDLAR.length;
    vCar.scrollTo({ left: i * w, behavior: "smooth" });
  }, 3200);
}

function vDayandir() {
  clearInterval(vTimer);
  vTimer = null;
}

function vStatus(bitis) {
  const pill = document.getElementById("vipPill");
  if (bitis) {
    vAktiv.textContent = "VIP aktivdir: " + Math.max(1, Math.ceil((bitis - Date.now()) / 864e5)) + " gün qalıb";
  } else if (pill && pill.style.display !== "none" && pill.textContent) {
    vAktiv.textContent = "VIP aktivdir: " + pill.textContent + " qalıb";
  } else {
    vAktiv.textContent = "";
  }
}

let openedAt = 0;
function vipAc() {
  vStatus();
  openedAt = Date.now();
  vipHost.style.display = "block";
  vBasla();
}

function vipBagla() {
  if (vipHost.style.display === "none") return;
  vipHost.style.display = "none";
  vDayandir();
}

vipRoot.querySelector(".x").onclick = vipBagla;
vOv.addEventListener("click", (e) => {
  if (e.target === vOv && Date.now() - openedAt > 350) vipBagla();
});

async function vipAl(gun, cost) {
  if (mesgul) return;
  const cari = cariOyuncu();
  if (!cari || !cari.docId) {
    toast("Hesaba giriş edilməyib");
    return;
  }
  mesgul = true;
  try {
    const ref = doc(fsdb, "users", cari.docId);
    const bitis = await runTransaction(fsdb, async (tx) => {
      const d = (await tx.get(ref)).data() || {};
      const sahe = jetonAlani(d);
      if (!sahe) {
        const e = new Error("ALAN");
        e.acarlar = Object.keys(d).join(", ");
        throw e;
      }
      const jeton = Number(d[sahe]) || 0;
      if (jeton < cost) throw new Error("YETMIR");
      const indi = Date.now();
      const baza = (d.vip && Number(d.vipUntil) > indi) ? Number(d.vipUntil) : indi;
      const son = baza + gun * 864e5;
      tx.update(ref, { [sahe]: jeton - cost, vip: true, vipUntil: son });
      return son;
    });
    vStatus(bitis);
    toast("VIP aktiv oldu! " + Math.ceil((bitis - Date.now()) / 864e5) + " gün");
  } catch (e) {
    if (e.message === "YETMIR") toast("Kifayət qədər jetonunuz yoxdur");
    else if (e.message === "ALAN") toast("Jeton sahəsi tapılmadı. Sahələr: " + e.acarlar);
    else {
      console.error(e);
      toast("Xəta baş verdi, yenidən cəhd edin");
    }
  }
  mesgul = false;
}

vipRoot.querySelectorAll(".buy").forEach((b) => {
  b.onclick = () => vipAl(+b.dataset.gun, +b.dataset.cost);
});

PACKS.forEach((p) => {
  const c = document.createElement("div");
  c.className = "hs-card" + (p.big ? " big" : "") + (p.free ? " free" : "");

  if (p.bonusKart) {
    c.innerHTML = `<div class="hs-tag purple"></div><div class="hs-top"><span>${HEART}<b></b></span><small></small></div><div class="hs-img"></div><button type="button" class="hs-btn green"></button>`;
    B.tag = c.querySelector(".hs-tag");
    B.num = c.querySelector(".hs-top b");
    B.sub = c.querySelector(".hs-top small");
    B.btn = c.querySelector("button");
    const imgWrap = c.querySelector(".hs-img");
    imgWrap.innerHTML = `<img src="${IMG}${p.img}?v=1" alt="" decoding="async" onerror="this.replaceWith(document.createTextNode('${p.icon}'))">`;
    B.btn.onclick = () => (bonus.yuklendi && bonus.qalan <= 0) ? bonusAl() : al(BONUS_PAKET, B.btn);
    grid.appendChild(c);
    return;
  }

  const top = p.hearts
    ? '<div class="hs-top"><span>' + HEART + p.hearts + "</span>" + (p.bonus ? "<small>" + p.bonus + "% BONUS</small>" : "") + "</div>"
    : '<div class="hs-top gold">' + p.top + "</div>";
  const img = p.img
    ? '<img src="' + IMG + p.img + '?v=1" alt="" decoding="async" onerror="this.replaceWith(document.createTextNode(\'' + p.icon + '\'))">'
    : p.icon;

  c.innerHTML = (p.tag ? '<div class="hs-tag ' + p.tag[1] + '">' + p.tag[0] + "</div>" : "") +
    top + '<div class="hs-img">' + img + '</div><button type="button" class="hs-btn ' + p.color + '">' + p.btn + "</button>";

  const btn = c.querySelector("button");
  if (p.cost) btn.onclick = () => al(p, btn);
  else if (p.vip) btn.onclick = () => vipAc();
  else btn.onclick = () => toast("Premium icazənamə tezliklə aktiv olacaq");

  grid.appendChild(c);
});

const open = () => {
  openedAt = Date.now();
  bonusBasla(true);
  bonusGuncelle();
  ov.classList.add("open");
  bonusBasla(false);
};
const close = () => {
  ov.classList.remove("open");
  vipBagla();
};

ov.querySelector(".hs-close").onclick = close;
ov.addEventListener("click", (e) => {
  if (e.target === ov && Date.now() - openedAt > 350) close();
});

function baglaUrekKlik(el) {
  if (!el || el.dataset.hsBound) return;
  el.dataset.hsBound = "1";
  el.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    open();
  });
}

function urekKlikleriniBagla() {
  baglaUrekKlik(document.getElementById("urekBtn"));
  baglaUrekKlik(document.getElementById("urekSayi"));
}

urekKlikleriniBagla();
new MutationObserver(urekKlikleriniBagla).observe(document.body, { childList: true, subtree: true });

async function urekSayiniSenkronla() {
  try {
    const kUrek = localStorage.getItem("son_urek_sayi");
    if (kUrek !== null && !isNaN(Number(kUrek))) {
      yaz(Number(kUrek));
    }
  } catch (_) {}

  const cari = cariOyuncu();
  if (!cari || !cari.docId) return;

  try {
    const snap = await getDoc(doc(fsdb, "users", cari.docId));
    if (!snap.exists()) return;
    const d = snap.data() || {};
    if (d.hearts !== undefined && d.hearts !== null && isFinite(Number(d.hearts))) {
      const realSay = Number(d.hearts);
      window.__urekSon = realSay;
      if (!window.__urekHold) {
        yaz(realSay);
      }
    }
  } catch (e) {
    console.warn("Ürək sayı oxuna bilmədi:", e);
  }
}

bonusBasla(true);
bonusGuncelle();
urekSayiniSenkronla();
setTimeout(() => bonusBasla(false), 1200);

window.HeartShop = { open, close };
window.bonusUrekModalAc = open;
window.bonusUrekModalBagla = close;
