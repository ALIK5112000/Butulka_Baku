/* koktel.js — hediyye.js-dən ayrılıb (js/oyun/hediyye/). Kod dəyişdirilməyib, yalnız import/export əlavə olunub. */
import { doc, runTransaction as fsRunTransaction } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { fsdb } from "../../core/firebase.js";
import { MEN, UREK, canli, dbg, egri, fotoRect, fxLayer, gorsel, num, ogelen, sesCal, toast, tr, yigimCiz } from "./ortaq.js";
import { SEKIL_PAPKA, SES_PAPKA } from "./ayarlar.js";
import { noqte } from "./yer.js";

/* KOKTEL: alan oyunçunun BU FAYLDAN aldığı bonus (kokteyl şəklinə düşəndə). Faylda alana yalnız bu verilir.
   Alan hər kokteylə cəmi 1 bonus alır. */
export const KOKTEL_ALAN_BONUS = 1;

export const KOKTEL_REF = { MX: 1.0835, MY: 0.766, H: 0.4926 };

export const KOKTEL_GORUNEN = { l: 0, t: 0, r: 1, b: 1, en: 1 };

/* g21 koktel: qiymət 2 (göndərəndən 2 bonus çıxır), alan oyunçuya hər kokteylə +1 bonus (bonus:1) düşəndə verilir.
     Zona "yan": soska ilə eyni yerə düşür, ona görə biri o birini solub silir. */
  export const KOKTEL_HEDIYYE = { id: "g21", e: "🍸", img: SEKIL_PAPKA + "koktel.png",  q: 2, k: "yeni", s: SES_PAPKA + "cocktail.mp3", sl: SES_PAPKA + "cocktail_dusme.mp3", ucusMs: 5000, koktel: true, bonus: KOKTEL_ALAN_BONUS, solMs: 1950, zona: "yan" };

(function koktelSerhedOlc() {
  const g = KOKTEL_HEDIYYE;
  if (!g || !g.img) return;
  const im = new Image();
  im.onload = () => {
    try {
      const w = im.naturalWidth, h = im.naturalHeight;
      if (!w || !h) return;
      const c = document.createElement("canvas");
      c.width = w; c.height = h;
      const cx = c.getContext("2d", { willReadFrequently: true });
      cx.drawImage(im, 0, 0);
      const d = cx.getImageData(0, 0, w, h).data;
      let l = w, t = h, r = -1, b = -1;
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          if (d[(y * w + x) * 4 + 3] > 32) {
            if (x < l) l = x;
            if (x > r) r = x;
            if (y < t) t = y;
            if (y > b) b = y;
          }
        }
      }
      if (r < l || b < t) return;
      KOKTEL_GORUNEN.l = l / w; KOKTEL_GORUNEN.r = (r + 1) / w;
      KOKTEL_GORUNEN.t = t / h; KOKTEL_GORUNEN.b = (b + 1) / h;
      KOKTEL_GORUNEN.en = w / h;
      dbg("koktel sərhədi: " + [l, t, r, b].join(",") + " / " + w + "x" + h);
    } catch (e) { dbg("KOKTEL ÖLÇÜ XƏTASI: " + e.message); }
  };
  im.src = g.img;
})();

export function koktelOlcusu(rw) {
  const v = KOKTEL_GORUNEN;
  const gh = (v.b - v.t) || 1;
  const fs = rw * KOKTEL_REF.H / gh;
  return { fs, dx: ((v.l + v.r) / 2 - 0.5) * fs * v.en, dy: ((v.t + v.b) / 2 - 0.5) * fs };
}

export const KOKTEL_OLCU = [[0, 1], [.55, 1], [.675, .95], [.775, .855], [.875, .795], [.975, .765], [1, .765]];

export const KOKTEL_UCUS_ORAN = 1 / 0.765;

export function ucurKoktel(g, x, to, pa, b) {
  const r0 = fotoRect(b);
  if (!r0) return;
  const hed = { i: g.id };
  const d = document.createElement("div");
  d.className = "hd-fly";
  d.style.left = pa[0] + "px"; d.style.top = pa[1] + "px";
  d.style.fontSize = (koktelOlcusu(r0.width).fs * KOKTEL_UCUS_ORAN) + "px";
  d.style.opacity = "0";
  d.innerHTML = gorsel(g) + (x.c > 1 ? "<i>x" + x.c + "</i>" : "");
  fxLayer().appendChild(d);
  canli(to, g.ucusMs || 5000,
    r => { const n = noqte(hed, r); return [n[0], n[1], 0, koktelOlcusu(r.width).fs * KOKTEL_UCUS_ORAN]; },
    (u, h) => {
      const pr = 1 - (1 - u) * (1 - u);
      d.style.fontSize = h[3] + "px";
      d.style.opacity = Math.min(1, u / 0.025);
      d.style.transform = tr((h[0] - pa[0]) * pr, (h[1] - pa[1]) * pr, egri(KOKTEL_OLCU, u).toFixed(3), 0);
    },
    () => {
      sesCal(g.sl);
      ogelen.add(x.n + "|" + to);
      yigimCiz();
      d.remove();
      urekEffekti(to);
      bonusVer(g, x, to);
    });
}

export function urekEffekti(to) {
  const d = document.createElement("div");
  d.className = "hd-fly";
  d.style.opacity = "0";
  d.innerHTML = UREK;
  const sv = d.firstChild;
  sv.style.display = "block"; sv.style.height = "auto";
  fxLayer().appendChild(d);
  const OM = 1170, GEC = 70;
  canli(to, OM,
    r => [r.left + r.width * KOKTEL_REF.MX, r.top + r.height * KOKTEL_REF.MY - r.width * KOKTEL_REF.H / 2, 0, r.width],
    (u, h) => {
      const tt = u * OM - GEC;
      if (tt < 0) { d.style.opacity = "0"; return; }
      const op = tt < 300 ? 1 : Math.max(0, 1 - (tt - 300) / 800);
      const sc = Math.min(1, 0.6 + 0.4 * (tt / 100));
      sv.style.width = (h[3] * 0.16) + "px";
      d.style.left = h[0] + "px";
      d.style.top = (h[1] - 0.54 * h[3] * (tt / 1000)) + "px";
      d.style.opacity = op;
      d.style.transform = "translate(-50%,-50%) scale(" + sc.toFixed(3) + ")";
    },
    () => d.remove());
}

/* koktel bonusu: kokteyl alıcının şəklinə düşəndə alıcı hər kokteylə g.bonus (KOKTEL_ALAN_BONUS) ürək alır.
   Göndərəndən isə kokteylin qiyməti (g.q = 2) gonder() funksiyasında çıxılır.
   Eyni kokteylə görə bonus YALNIZ BİR DƏFƏ verilir: tranzaksiya alanın sənədində son kokteyl nömrələrini (koktelBonusIds)
   saxlayır, ona görə iki tab/cihaz və ya təkrar çağırış olsa belə +1-dən çox düşmür.
   DÜZƏLİŞ (FAILED_PRECONDITION): kokteyllər tez-tez atılanda bir neçə tranzaksiya EYNİ ANDA alanın sənədinə yazmağa
   çalışır və Firestore toqquşmanı FAILED_PRECONDITION ilə rədd edir. Buna görə bonuslar bonusZence ilə SIRAYLA yazılır
   (biri bitmədən növbətisi başlamır), xəta olarsa bir dəfə də təkrar yoxlanılır. */
export const bonusVerilen = new Set();

export let bonusZence = Promise.resolve();

export function bonusYaz(x, m) {
  const uRef = doc(fsdb, "users", MEN);
  return fsRunTransaction(fsdb, async (tx) => {
    const sn = await tx.get(uRef);
    if (!sn.exists()) return;
    const d = sn.data() || {};
    const list = Array.isArray(d.koktelBonusIds) ? d.koktelBonusIds : [];
    if (list.includes(x.n)) return;
    tx.update(uRef, { hearts: num(d.hearts) + m, koktelBonusIds: [...list.slice(-19), x.n] });
  });
}

export function bonusVer(g, x, to) {
  if (!MEN || to !== MEN || !g.bonus) return;
  const key = x.n + "|" + to;
  if (bonusVerilen.has(key)) return;
  bonusVerilen.add(key);
  const m = g.bonus * Math.max(1, num(x.c));

  bonusZence = bonusZence
    .then(() => bonusYaz(x, m))
    .catch(() => new Promise(r => setTimeout(r, 400)).then(() => bonusYaz(x, m)))   // 1 dəfə təkrar
    .catch(e => {
      bonusVerilen.delete(key);
      console.error("Kokteyl bonusu xətası:", e);
      toast("Bonus verilmədi: " + (e.code || e.message));
    });
}
