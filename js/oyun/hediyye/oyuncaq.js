/* oyuncaq.js — hediyye.js-dən ayrılıb (js/oyun/hediyye/). Kod dəyişdirilməyib, yalnız import/export əlavə olunub. */
import { SEKIL_PAPKA, SES_PAPKA } from "./ayarlar.js";
import { canli, dbg, egri, fotoRect, fxLayer, gorsel, ogelen, sesCal, tr, yigimCiz } from "./ortaq.js";

/* OYUNCAQLAR (id "hippo" və "pinqvin"): videodan kadr-kadr ölçülüb. Hər kadrda hədiyyənin görünən sahəsi fon çıxarılaraq
   (hədiyyə uçmamışdan əvvəlki kadrla fərq) maska kimi tapılıb: bundan MƏRKƏZ, GÖRÜNƏN SAHƏ (ölçü) və bucaq (son kadrdakı maskanın
   fırladılıb hər kadrın maskasına ən yaxşı oturduğu bucaq) hesablanıb. Ölçülərin hamısı videodakı şəklin (foto) eninə (184 px) görədir.
   - Yerdəyişmə tacla EYNİ əyri üzrədir: irəliləmə = 1-(1-u)^2, yol düz xəttdir (ölçmə xətası ~1.7 px).
   - Fırlanma da eyni əyri üzrə gedir: dik (0°) başlayır, ACI dərəcəyə qədər SAAT ƏQRƏBİ istiqamətində fırlanıb oturur.
     hippo: 101.3° (yan yıxılmış, başı sağa), pinqvin: 165.8° (demək olar başıaşağı).
   - Başlanğıc nöqtə göndərənin şəklinin mərkəzinə çox yaxındır: BASLA = [en payı, hündürlük payı] (şəklin mərkəzindən).
   - Düşdüyü yer: şəklin ortasından bir az sağda (MX, MY = görünən hissənin mərkəzi, şəklin eni/hündürlüyü payı).
     Hippo və pinqvin bir-birini silmir: hər birinin öz zonası var, yalnız eyni növün yeni nüsxəsi köhnəni əvəz edir.
   - alanPayi = düşəndən sonra görünən sahənin şəklin eninin kvadratına payı. Şəklin en/hündürlüyü və şəffaf kənarları nə olursa olsun,
     şəklin dolu piksellərinin sahəsi və mərkəzi kodla avtomatik ölçülür (oyuncaqSerhedOlc), şrift ölçüsü ona görə seçilir.
   - olcuEgri: [uçuşun payı 0..1, düşəndən sonrakı ölçüyə nisbət]. Əvvəl ~1.0-dan sürətlə 1.3×/1.25×-ə qalxır, uçuşun ~68%-nə qədər orada
     qalır, sonra yavaş-yavaş kiçilib 1×-ə çatır və şəkildə o ölçüdə qalır.
   - Kölgə kodla çəkilmir (hd-nosh), videoda yoxdur.
   - Səslər: göndərmə səsi uçuş başlayanda, düşmə səsi oyuncaq oturanda çalınır. */
export const HIPPO_ID = "hippo", PINQVIN_ID = "pinqvin";

export const OYUNCAQLAR = {
  [HIPPO_ID]: {
    alanPayi: 0.1133, MX: 0.6044, MY: 0.5315, ACI: 101.3, BASLA: [-0.014, 0.012],
    olcuEgri: [[0, 1.063], [.037, 1.274], [.07, 1.302], [.21, 1.311], [.30, 1.299], [.51, 1.296], [.58, 1.286], [.664, 1.272],
               [.699, 1.244], [.735, 1.186], [.777, 1.13], [.816, 1.094], [.854, 1.051], [.893, 1.026], [.932, 1.007], [1, 1]]
  },
  [PINQVIN_ID]: {
    alanPayi: 0.1015, MX: 0.686, MY: 0.5616, ACI: 165.8, BASLA: [-0.011, -0.002],
    olcuEgri: [[0, 1.014], [.036, 1.198], [.07, 1.214], [.17, 1.227], [.30, 1.229], [.40, 1.238], [.50, 1.249], [.68, 1.246],
               [.722, 1.189], [.754, 1.145], [.784, 1.112], [.82, 1.081], [.852, 1.055], [.886, 1.032], [.918, 1.015], [.954, 1.004], [1, 1]]
  }
};

/* OYUNCAQLARIN ÖLÇÜSÜ (hippo, pinqvin): rasta papağı və ördəklə eyni üsul. Şəkil yüklənəndə dolu (şəffaf olmayan) piksellərin SAHƏSİ və
   MƏRKƏZİ ölçülür: aem = dolu sahə (em²), ox/oy = dolu hissənin mərkəzinin şəkil qutusunun mərkəzindən sapması (em ilə).
   Şəkil yüklənənə qədər ehtiyat dəyərlər işləyir (aem 0.7, sapma 0). */
export const OYUNCAQ_OLCUM = {};

/* hippo: çəhrayı begemot oyuncaq, qiymət 2 ürək (dəyişmək istəsən q-nu dəyiş). Öz zonası var: başqa hədiyyəni silmir, yeni hippo
     düşəndə köhnə hippo solMs ms ərzində solub silinir. Uçuşu, fırlanması, ölçüsü, düşdüyü yer videodan ölçülüb (OYUNCAQLAR, ucurOyuncaq).
     Şəkil: images/hediyye/begemot.png. Səslər: sesler/hippo.mp3 (göndərmə), sesler/hippo_dusme.mp3 (düşmə). */
  export const HIPPO_HEDIYYE = { id: HIPPO_ID, e: "🦛", img: SEKIL_PAPKA + "begemot.png", q: 2, k: "yeni", s: SES_PAPKA + "hippo.mp3", sl: SES_PAPKA + "hippo_dusme.mp3", ucusMs: 5020, oyuncaq: true, solMs: 2000, zona: HIPPO_ID };

/* pinqvin: mavi pinqvin oyuncaq, qiymət 2 ürək. Hippo ilə eyni qaydada, öz zonası var (hippo və pinqvin bir-birini silmir).
     Şəkil: images/hediyye/pinqvin.png. Səslər: sesler/pinqvin.mp3 (göndərmə), sesler/pinqvin_dusme.mp3 (düşmə). */
  export const PINQVIN_HEDIYYE = { id: PINQVIN_ID, e: "🐧", img: SEKIL_PAPKA + "pinqvin.png", q: 2, k: "yeni", s: SES_PAPKA + "pinqvin.mp3", sl: SES_PAPKA + "pinqvin_dusme.mp3", ucusMs: 4900, oyuncaq: true, solMs: 2000, zona: PINQVIN_ID };

const OYUNCAQ_HEDIYYE = { [HIPPO_ID]: HIPPO_HEDIYYE, [PINQVIN_ID]: PINQVIN_HEDIYYE };

Object.keys(OYUNCAQLAR).forEach(id => { OYUNCAQ_OLCUM[id] = { aem: 0.7, ox: 0, oy: 0 }; });

(function oyuncaqSerhedOlc() {
  Object.keys(OYUNCAQLAR).forEach(id => {
    const g = OYUNCAQ_HEDIYYE[id];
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
        let n = 0, sx = 0, sy = 0;
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            if (d[(y * w + x) * 4 + 3] > 128) { n++; sx += x + 0.5; sy += y + 0.5; }
          }
        }
        if (!n) return;
        const o = OYUNCAQ_OLCUM[id];
        o.aem = n / (h * h);
        o.ox = (sx / n - w / 2) / h;
        o.oy = (sy / n - h / 2) / h;
        dbg(id + " ölçüsü: aem=" + o.aem.toFixed(3) + " ox=" + o.ox.toFixed(3) + " oy=" + o.oy.toFixed(3) + " / " + w + "x" + h);
      } catch (e) { dbg(id.toUpperCase() + " ÖLÇÜ XƏTASI: " + e.message); }
    };
    im.src = g.img;
  });
})();

/* rw = şəklin (foto) eni. Qaytarır: oyuncağın şrift ölçüsü (px): görünən sahə = alanPayi × rw² */
export function oyuncaqOlcusu(id, rw) {
  return { fs: rw * Math.sqrt(OYUNCAQLAR[id].alanPayi / OYUNCAQ_OLCUM[id].aem) };
}

/* dolu hissənin mərkəzinin qutu mərkəzindən sapması (px): fs = şrift ölçüsü, aci = fırlanma (dərəcə), olc = ölçü əmsalı */
export function oyuncaqSapma(id, fs, aci, olc) {
  const a = aci * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  const o = OYUNCAQ_OLCUM[id];
  const ox = o.ox * fs, oy = o.oy * fs;
  return [(ox * c - oy * s) * olc, (ox * s + oy * c) * olc];
}

/* OYUNCAQ uçuşu (hippo, pinqvin): videodakı kimi. pa = başlanğıc nöqtə (göndərənin şəklinin mərkəzindən BASLA qədər, oynaBir-də hesablanır).
   Görünən hissənin mərkəzi pa-dan (MX/MY nöqtəsinə) tacla eyni əyri üzrə gedir (pr = 1-(1-u)^2), fırlanma da eyni əyri üzrə 0°-dən ACI-yə
   (saat əqrəbi istiqamətində), ölçü olcuEgri üzrədir. Ulduz izi yoxdur (videoda yoxdur). Şəklin qutusunun mərkəzi görünən hissənin
   mərkəzindən fərqli ola bilər, ona görə hər kadrda sapma (oyuncaqSapma) çıxılır. Göndərmə səsi oyna()-da, düşmə səsi oyuncaq oturanda çalınır. */
export function ucurOyuncaq(g, x, to, pa, b) {
  const c = OYUNCAQLAR[g.id];
  const r0 = fotoRect(b);
  if (!r0) return;
  const d = document.createElement("div");
  d.className = "hd-fly";
  d.style.left = pa[0] + "px"; d.style.top = pa[1] + "px";
  d.style.fontSize = oyuncaqOlcusu(g.id, r0.width).fs + "px";
  d.style.opacity = "0";
  d.innerHTML = gorsel(g) + (x.c > 1 ? "<i>x" + x.c + "</i>" : "");
  fxLayer().appendChild(d);
  canli(to, g.ucusMs || 5000,
    r => [r.left + r.width * c.MX, r.top + r.height * c.MY, c.ACI, oyuncaqOlcusu(g.id, r.width).fs],
    (u, h) => {
      const pr = 1 - (1 - u) * (1 - u);
      const k = egri(c.olcuEgri, u);
      const rot = h[2] * pr;
      const sp = oyuncaqSapma(g.id, h[3], rot, k);
      d.style.fontSize = h[3] + "px";
      d.style.opacity = 1;
      d.style.transform = tr((h[0] - pa[0]) * pr - sp[0], (h[1] - pa[1]) * pr - sp[1], k.toFixed(3), rot.toFixed(2));
    },
    () => {
      sesCal(g.sl);
      ogelen.add(x.n + "|" + to);
      yigimCiz();
      d.remove();
    });
}
