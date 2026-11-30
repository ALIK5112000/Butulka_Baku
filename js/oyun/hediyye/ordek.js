/* ordek.js — hediyye.js-dən ayrılıb (js/oyun/hediyye/). Kod dəyişdirilməyib, yalnız import/export əlavə olunub. */
import { SEKIL_PAPKA, SES_PAPKA } from "./ayarlar.js";
import { canli, dbg, egri, fotoRect, fxLayer, gorsel, ogelen, sesCal, tr, yigimCiz } from "./ortaq.js";

/* ÖRDƏK (id "ordek", rezin ördək): videodan (1080x2340, ~60 kadr/san) kadr-kadr ölçülüb. Hər kadrda ördəyin görünən sahəsi
   fon çıxarılaraq (ördək uçmamışdan əvvəlki kadrlarla fərq) maska kimi tapılıb: bundan ördəyin MƏRKƏZİ, GÖRÜNƏN SAHƏSİ (ölçü)
   və bucağı (ilk kadrdakı maskanın fırladılıb hər kadrın maskasına ən yaxşı oturduğu bucaq) hesablanıb. Ölçülərin hamısı
   videodakı şəklin (foto) eninə (185 px) görədir.
   - Uçuş 5.0 san (ölçülmüş 4.95–5.0). Başlanğıc nöqtə göndərənin şəklinin mərkəzi DEYİL: şəklin eninin 0.028 payı solda,
     hündürlüyünün 0.022 payı aşağıdadır (ORDEK_BASLA). Yerdəyişmə tacla EYNİ əyri üzrədir: irəliləmə = 1-(1-u)^2
     (əvvəl sürətli, sonra yavaş-yavaş oturur). Yol düz xəttdir: x və y eyni əyri ilə gedir (ölçmə xətası 1 px-dən azdır).
   - Fırlanma da eyni əyri üzrə gedir: ördək saat əqrəbi istiqamətində 0°-dən 57°-yə qədər (ORDEK_ACI) fırlanır, yəni baş yuxarı qalxır,
     quyruq aşağı enir (ördək videoda sol tərəfə baxır).
   - Ölçü (ORDEK_OLCU_EYRISI), düşəndən sonrakı (son) ölçüyə nisbətdə: ~1.04×-dən başlayıb uçuşun ilk 5%-də 1.26×-ə qalxır,
     uçuşun 18%-nə qədər 1.13×-ə enir və 50%-ə qədər orada qalır, sonra yenidən 68%-də 1.23×-ə qalxır və yavaş-yavaş
     kiçilib uçuşun ~96%-də 1×-ə çatır, şəkildə o ölçüdə qalır.
   - Düşdüyü yer: şəklin SAĞ-AŞAĞI küncü, şəklin üstünə (soska kimi kənara çıxmır). Ördəyin görünən hissəsinin mərkəzi şəklin eninin
     0.775 payı sağda, hündürlüyünün 0.785 payı aşağıdadır (ORDEK_MX, ORDEK_MY), 57° fırlanmış halda. Ördəyin görünən sahəsi
     şəklin eninin kvadratının 0.1014 payıdır (ORDEK_ALAN_PAYI). ordek.png-nin en/hündürlüyü və şəffaf kənarları nə olursa olsun,
     ördək videodakı qədər görünsün deyə şəklin dolu piksellərinin sahəsi və mərkəzi kodla avtomatik ölçülür (ordekSerhedOlc).
   - Kölgə kodla çəkilmir (hd-nosh).
   - Videodakı səs qeydi görüntüdən ~0.42 san gecikir, ona görə səslər öz başlanğıcından kəsilib: göndərmə səsi (duck.mp3) uçuş
     başlayanda, düşmə səsi (duck_dusme.mp3) ördək oturanda çalınır. */
export const ORDEK_ID = "ordek";

export const ORDEK_ALAN_PAYI = 0.1014;

export const ORDEK_MX = 0.7751, ORDEK_MY = 0.7846;

export const ORDEK_ACI = 57;

export const ORDEK_BASLA = [-0.0278, 0.0222];

export const ORDEK_OLCU_EYRISI = [[0, 1.037], [.01, 1.073], [.02, 1.13], [.03, 1.18], [.04, 1.225], [.052, 1.265], [.065, 1.26],
                           [.08, 1.237], [.10, 1.211], [.12, 1.193], [.14, 1.169], [.16, 1.143], [.18, 1.133], [.50, 1.133],
                           [.56, 1.162], [.60, 1.175], [.64, 1.211], [.68, 1.23], [.72, 1.182], [.76, 1.136], [.80, 1.101],
                           [.84, 1.063], [.88, 1.035], [.92, 1.015], [.96, 1.006], [1, 1]];

/* ÖRDƏYİN ÖLÇÜSÜ: rasta papağı ilə eyni üsul. ordek.png yüklənəndə dolu (şəffaf olmayan) piksellərin SAHƏSİ və MƏRKƏZİ ölçülür.
   aem = dolu sahə (em²), ox/oy = dolu hissənin mərkəzinin şəkil qutusunun mərkəzindən sapması (em ilə). Şəkil yüklənənə qədər
   ehtiyat dəyərlər işləyir (aem 0.7, sapma 0). Beləcə ordek.png-nin en/hündürlüyü və şəffaf kənarları nə olursa olsun,
   ördək videodakı qədər (ORDEK_ALAN_PAYI) görünür və eyni nöqtəyə (ORDEK_MX/MY) oturur. */
export const ORDEK_OLCUM = { aem: 0.7, ox: 0, oy: 0 };

/* ordek: rezin ördək, qiymət 1 ürək. Şəklin sağ-aşağı küncünə oturur, 57° əyilmiş halda. Uçuşu, fırlanması, ölçüsü və düşdüyü yer
     videodan ölçülüb (ORDEK_*, ucurOrdek). Öz zonası var ("ordek"): başqa hədiyyəni silmir, yeni ördək düşəndə köhnə ördək solMs ms
     ərzində solub silinir (başqa hədiyyə ilə birlikdə solsun istəsən zona: "yan" yaz). Şəkil: images/hediyye/ordek.png.
     Səs faylları: sesler/duck.mp3 (göndərmə) və sesler/duck_dusme.mp3 (düşmə). */
  export const ORDEK_HEDIYYE = { id: ORDEK_ID, e: "🦆", img: SEKIL_PAPKA + "ordek.png", q: 1, k: "yeni", s: SES_PAPKA + "duck.mp3", sl: SES_PAPKA + "duck_dusme.mp3", ucusMs: 5000, ordek: true, solMs: 2000, zona: "ordek" };

(function ordekSerhedOlc() {
  const g = ORDEK_HEDIYYE;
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
      ORDEK_OLCUM.aem = n / (h * h);
      ORDEK_OLCUM.ox = (sx / n - w / 2) / h;
      ORDEK_OLCUM.oy = (sy / n - h / 2) / h;
      dbg("ördək ölçüsü: aem=" + ORDEK_OLCUM.aem.toFixed(3) + " ox=" + ORDEK_OLCUM.ox.toFixed(3) + " oy=" + ORDEK_OLCUM.oy.toFixed(3) + " / " + w + "x" + h);
    } catch (e) { dbg("ÖRDƏK ÖLÇÜ XƏTASI: " + e.message); }
  };
  im.src = g.img;
})();

/* rw = şəklin (foto) eni. Qaytarır: ördəyin şrift ölçüsü (px): görünən sahə = ORDEK_ALAN_PAYI × rw² */
export function ordekOlcusu(rw) {
  return { fs: rw * Math.sqrt(ORDEK_ALAN_PAYI / ORDEK_OLCUM.aem) };
}

/* dolu hissənin mərkəzinin qutu mərkəzindən sapması (px): fs = şrift ölçüsü, aci = fırlanma (dərəcə), olc = ölçü əmsalı */
export function ordekSapma(fs, aci, olc) {
  const a = aci * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  const ox = ORDEK_OLCUM.ox * fs, oy = ORDEK_OLCUM.oy * fs;
  return [(ox * c - oy * s) * olc, (ox * s + oy * c) * olc];
}

/* ÖRDƏK uçuşu: videodakı kimi. pa = başlanğıc nöqtə (göndərənin şəklinin mərkəzindən ORDEK_BASLA qədər kənarda, oynaBir-də hesablanır).
   Ördəyin GÖRÜNƏN hissəsinin mərkəzi pa-dan (ORDEK_MX/MY nöqtəsinə) tacla eyni əyri üzrə gedir (pr = 1-(1-u)^2),
   fırlanma da eyni əyri üzrə 0°-dən ORDEK_ACI-yə (saat əqrəbi istiqamətində 57°) qədər, ölçü ORDEK_OLCU_EYRISI üzrədir.
   Ulduz izi yoxdur (videoda yoxdur). Şəklin qutusunun mərkəzi görünən hissənin mərkəzindən fərqli ola bilər, ona görə hər kadrda
   sapma (ordekSapma) çıxılır. Göndərmə səsi hədiyyə başlayanda (oyna-da), düşmə səsi ördək oturanda çalınır. */
export function ucurOrdek(g, x, to, pa, b) {
  const r0 = fotoRect(b);
  if (!r0) return;
  const d = document.createElement("div");
  d.className = "hd-fly";
  d.style.left = pa[0] + "px"; d.style.top = pa[1] + "px";
  d.style.fontSize = ordekOlcusu(r0.width).fs + "px";
  d.style.opacity = "0";
  d.innerHTML = gorsel(g) + (x.c > 1 ? "<i>x" + x.c + "</i>" : "");
  fxLayer().appendChild(d);
  canli(to, g.ucusMs || 5000,
    r => [r.left + r.width * ORDEK_MX, r.top + r.height * ORDEK_MY, ORDEK_ACI, ordekOlcusu(r.width).fs],
    (u, h) => {
      const pr = 1 - (1 - u) * (1 - u);
      const k = egri(ORDEK_OLCU_EYRISI, u);
      const rot = h[2] * pr;
      const sp = ordekSapma(h[3], rot, k);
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
