/* oyna.js — hediyye.js-dən ayrılıb (js/oyun/hediyye/). Kod dəyişdirilməyib, yalnız import/export əlavə olunub. */
import { HEDIYYELER } from "./hediyyeler.js";
import { K, dbg, fotoRect, merkez } from "./ortaq.js";
import { ORDEK_BASLA, ucurOrdek } from "./ordek.js";
import { OYUNCAQLAR, ucurOyuncaq } from "./oyuncaq.js";
import { SOSKA_BASLA, ucurSoska } from "./soska.js";
import { fxLayer } from "./qat.js";
import { oturacaqlar, spin } from "./durum.js";
import { ucurKoktel } from "./koktel.js";

/* ORTAQ KÖRPÜNÜ DOLDUR (hediyye/ortaq.js): hədiyyə faylları bu funksiyaları K vasitəsilə çağırır. Çağırılan anda axtarılır. */
K.fxLayer = (...a) => fxLayer(...a);
K.canli = (...a) => canli(...a);
K.ogelen = (...a) => ogelen(...a);
K.yigimCiz = (...a) => yigimCiz(...a);

export function fotoTap(uid) {
  const ortalar = document.querySelectorAll("#masa .orta");
  if (spin && spin.qu === uid && ortalar[0] && ortalar[0].classList.contains("goster") && fotoRect(ortalar[0])) return ortalar[0];
  if (spin && spin.ou === uid && ortalar[1] && ortalar[1].classList.contains("goster") && fotoRect(ortalar[1])) return ortalar[1];
  let ehtiyat = null;
  for (const k in oturacaqlar) {
    if (oturacaqlar[k] && oturacaqlar[k].uid === uid) {
      const e = document.querySelector("#masa .yer-" + k);
      if (e && e.classList.contains("dolu")) return e;
      if (e && !ehtiyat) ehtiyat = e;
    }
  }
  return ehtiyat;
}

export function canli(to, ms, hedef, uygula, bitdi) {
  const t0 = performance.now();
  let son = null, bitib = false;
  const bit = () => { if (bitib) return; bitib = true; bitdi(); };
  const fn = now => {
    const u = Math.max(0, Math.min(1, (now - t0) / ms));
    try {
      const e = fotoTap(to), r = e && fotoRect(e);
      if (r) son = hedef(r);
      if (son) uygula(u, son);
    } catch (er) { dbg("UÇUŞ XƏTASI: " + er.message); }
    if (u < 1) requestAnimationFrame(fn); else bit();
  };
  requestAnimationFrame(fn);
  setTimeout(bit, ms + 1500);
}

export function oynaBir(kimden, x, to) {
  const g = HEDIYYELER.find(h => h.id === x.i);
  const a = fotoTap(kimden), b = fotoTap(to);
  if (!g || !b) return;
  const pb = merkez(b), pa = (a && merkez(a)) || [innerWidth / 2, innerHeight * 0.6];
  if (!pb) return;
  if (g.koktel && x.p && x.p[to]) {
    const ra = a && fotoRect(a);
    ucurKoktel(g, x, to, ra ? [ra.left + ra.width * 0.5, ra.top + ra.height * 0.2] : pa, b);
    return;
  }
  if (g.soska && x.p && x.p[to]) {
    /* soska göndərənin şəklinin mərkəzindən yox, SOSKA_BASLA qədər yuxarı-sağdan çıxır (videodakı kimi) */
    const ra = a && fotoRect(a);
    ucurSoska(g, x, to, ra ? [ra.left + ra.width * (0.5 + SOSKA_BASLA[0]), ra.top + ra.height * (0.5 + SOSKA_BASLA[1])] : pa, b, x.p[to]);
    return;
  }
  if (g.ordek && x.p && x.p[to]) {
    /* ördək göndərənin şəklinin mərkəzindən yox, ORDEK_BASLA qədər kənardan çıxır (videodakı kimi) */
    const ra = a && fotoRect(a);
    ucurOrdek(g, x, to, ra ? [ra.left + ra.width * (0.5 + ORDEK_BASLA[0]), ra.top + ra.height * (0.5 + ORDEK_BASLA[1])] : pa, b);
    return;
  }
  if (g.oyuncaq && x.p && x.p[to]) {
    /* hippo / pinqvin göndərənin şəklinin mərkəzindən BASLA qədər kənardan çıxır (videodakı kimi) */
    const c = OYUNCAQLAR[g.id];
    const ra = a && fotoRect(a);
    ucurOyuncaq(g, x, to, ra ? [ra.left + ra.width * (0.5 + c.BASLA[0]), ra.top + ra.height * (0.5 + c.BASLA[1])] : pa, b);
    return;
  }
  const py = g.yigim && x.p && x.p[to];
  if (py) { ucurYigim(g, x, to, pa, b, py); return; }
  const p = g.yapis && x.p && x.p[to];
  if (p && g.rastaUcus) {


    /* >>> FAYL BURADA KƏSİLİB (orijinal hediyye.js 1904-cü sətirdə "rasta papağı" şərhinin ortasında bitirdi). Davamı (rasta budağından sonrakı hissə,
       ucurYigim, ogelen, yigimCiz və s.) yoxdur; yüklənmiş fayldan itib. Əsl davamı bu sətrin yerinə yapışdırılmalıdır. <<< */
