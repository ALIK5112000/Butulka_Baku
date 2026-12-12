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
body .hs-vipov{z-index:100000!important}
body .vp-box{position:relative!important;width:min(90vw,390px)!important;max-width:100%!important;border-radius:20px!important;border:2px solid #8b6c58!important;background:linear-gradient(165deg,#241f27,#141117)!important;color:#f4ead8!important;padding:14px!important;box-shadow:0 12px 40px rgba(0,0,0,.75)!important;box-sizing:border-box!important}
body .vp-title{text-align:center!important;font:700 19px/1.3 Arial,sans-serif!important;color:#ead9bf!important;margin-bottom:6px!important}
body .vp-desc{text-align:center!important;font:400 13px/1.4 Arial,sans-serif!important;color:#cbb89b!important;margin-bottom:10px!important}
body .vp-aktiv{text-align:center!important;font:700 13px/1.3 Arial,sans-serif!important;color:#7bd856!important;min-height:18px!important;margin-bottom:8px!important}
body .vp-row{display:flex!important;align-items:center!important;justify-content:space-between!important;padding:10px 4px!important;border-top:1px solid rgba(255,210,160,.12)!important}
body .vp-lbl{font:700 15px Arial,sans-serif!important;color:#f2e4cf!important}
body .vp-buy{border:0!important;border-radius:9px!important;padding:8px 14px!important;font:700 15px Arial,sans-serif!important;color:#fff!important;background:linear-gradient(#2d7d5a,#15513a)!important;border:1px solid #c9a47a!important;cursor:pointer!important}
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

const vipOv = document.createElement("div");
vipOv.className = "hs-overlay hs-vipov";
vipOv.innerHTML = `
  <div class="vp-box">
    <button type="button" class="hs-close">×</button>
    <div class="vp-title">VIP statusu</div>
    <div class="vp-desc">VIP oyunçular unikal profil, xüsusi status və imtiyazlarla fərqlənirlər.</div>
    <div class="vp-aktiv"></div>
    <div class="vp-car"></div>
    <div class="vp-dots"></div>
    <div class="vp-row">
      <div class="vp-lbl">👑 VIP həftəlik (7 gün)</div>
      <button type="button" class="vp-buy" data-gun="7" data-cost="500">500</button>
    </div>
    <div class="vp-row">
      <div class="vp-lbl">👑 VIP aylıq (30 gün)</div>
      <button type="button" class="vp-buy" data-gun="30" data-cost="1200">1200</button>
    </div>
  </div>`;
document.body.appendChild(vipOv);

const vAktiv = vipOv.querySelector(".vp-aktiv");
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
  vipOv.classList.add("open");
}

function vipBagla() {
  vipOv.classList.remove("open");
}

vipOv.querySelector(".hs-close").onclick = vipBagla;
vipOv.addEventListener("click", (e) => {
  if (e.target === vipOv && Date.now() - openedAt > 350) vipBagla();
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

vipOv.querySelectorAll(".vp-buy").forEach((b) => {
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
