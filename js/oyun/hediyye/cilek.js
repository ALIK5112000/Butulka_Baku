/* cilek.js — hediyye.js-dən ayrılıb (js/oyun/hediyye/). Kod dəyişdirilməyib, yalnız import/export əlavə olunub. */
import { SEKIL_PAPKA, SES_PAPKA } from "./ayarlar.js";

/* ÇİYƏLƏK (g2): videodan ölçülüb. Uçuş ~5.2 san. Yerdəyişmə: əvvəl sürətli, sonra çox yavaş-yavaş oturur (cubic-bezier).
   Uçuş boyu saat əqrəbi istiqamətində ~210° fırlanır (fırlanma hərəkətlə eyni əyri üzrə gedir, CILEK_SPIN dərəcə).
   Ölçü: uçuşun əvvəlində kiçikdən böyüyür (~uçuşun 12%-də ən böyük), sonra yavaş-yavaş kiçilir və şəkildə
   son ölçüdə (0.67 əmsal) qalır. Baza ölçü = şəkil enində 0.45 pay. */
export const CILEK_OLCU_EYRISI = [[0, .78], [.04, .95], [.12, 1], [.28, 1], [.46, .85], [.66, .78], [.85, .70], [1, .67]];

export const CILEK_EASE = [0.2, 0.4, 0.4, 1];

export const CILEK_SPIN = 210;

/* g2 çiyələk: videodakı kimi uçur/düşür (olcu, olcuEgri, ucusEase, spin) və topaz kimi şəkildə qalıb sıra ilə solur (qal).
     Səs faylları: sesler/strawberry.mp3 (göndərmə) və sesler/strawberry_dusme.mp3 (düşmə). */
  export const CILEK_HEDIYYE = { id: "g2",  e: "🍓", img: SEKIL_PAPKA + "cilek.png",   q: 1, k: "yeni",
    s: SES_PAPKA + "strawberry.mp3", sl: SES_PAPKA + "strawberry_dusme.mp3",
    ucusMs: 5200, yigim: true, qrup: "cilek", zona: "yuz", qal: true,
    olcu: 0.45, olcuEgri: CILEK_OLCU_EYRISI, ucusEase: CILEK_EASE, spin: CILEK_SPIN };
