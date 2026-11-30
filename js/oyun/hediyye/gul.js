/* gul.js — hediyye.js-dən ayrılıb (js/oyun/hediyye/). Kod dəyişdirilməyib, yalnız import/export əlavə olunub. */
import { SEKIL_PAPKA, SES_PAPKA } from "./ayarlar.js";
import { TOPAZ_EASE, TOPAZ_OLCU_EYRISI } from "./topaz.js";

/* g5 gül: paneldə qırmızı gül görünür, hər toxunuşda fərqli gül göndərilir (variantlar). Topaz kimi uçur/düşür,
     şəkildə qalır və sıra ilə solur. Yeni gül əlavə etmək üçün şəkli images/hediyye/ papkasına at və adını variantlar siyahısına yaz.
     Səs faylları: sesler/flower.mp3 (göndərmə) və sesler/flower_dusme.mp3 (düşmə). */
  export const GUL_HEDIYYE = { id: "g5",  e: "🌹", img: SEKIL_PAPKA + "gul_qirmizi.png", q: 1, k: "ozel",
    s: SES_PAPKA + "flower.mp3", sl: SES_PAPKA + "flower_dusme.mp3",
    ucusMs: 4900, yigim: true, qrup: "gul", zona: "yuz", qal: true,
    olcu: 0.4, olcuEgri: TOPAZ_OLCU_EYRISI, ucusEase: TOPAZ_EASE,
    variantlar: ["gul_qirmizi.png", "gul_romashka.png"] };
