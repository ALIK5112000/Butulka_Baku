/* dinle.js — hediyye.js-dən ayrılıb (js/oyun/hediyye/). Kod dəyişdirilməyib, yalnız import/export əlavə olunub. */
import { MASA_NOMRESI } from "../../core/config.js";
import { PREMIUM_AYAR } from "../premium-hediyye.js";
import { doc, onSnapshot } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { fsdb, rtdb } from "../../core/firebase.js";
import { onValue, ref, remove } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js";
import { GORULME_KEY, GORULME_TOLER, YAP_YOL, YIG_YOL, gorulmeYaz } from "./yollar.js";
import { MEN, num } from "./ortaq.js";
import { aktivKlip, aktivKlipQoy, meHearts, meHeartsQoy, meJeton, meJetonQoy, meXerc, meXercQoy, offset, offsetQoy, oturacaqlar, oturacaqlarQoy, spin, spinQoy } from "./durum.js";
import { premiumInfoYenile } from "./panel.js";

if (MEN) {
  let sonGorulme = 0;
  try { sonGorulme = Number(localStorage.getItem(GORULME_KEY)) || 0; } catch (e) {}
  if (!sonGorulme || Date.now() - sonGorulme > GORULME_TOLER) {
    remove(ref(rtdb, YAP_YOL + MEN)).catch(() => {});
    remove(ref(rtdb, YIG_YOL + MEN)).catch(() => {});
  }
  gorulmeYaz();
  setInterval(gorulmeYaz, 1000);
  addEventListener("pagehide", gorulmeYaz);
  document.addEventListener("visibilitychange", gorulmeYaz);
}

export const evvelkiYer = {};

export const silmeTaymer = {};

onValue(ref(rtdb, "masalar/" + MASA_NOMRESI + "/oturacaqlar"), s => {
  oturacaqlarQoy(s.val() || {});
  const indikiYer = {};
  for (const k in oturacaqlar) {
    const o = oturacaqlar[k];
    if (o && o.uid) indikiYer[o.uid] = k;
  }

  for (const uid in indikiYer) {
    if (silmeTaymer[uid] && evvelkiYer[uid] === indikiYer[uid]) {
      clearTimeout(silmeTaymer[uid]);
      delete silmeTaymer[uid];
    }
  }

  for (const uid in evvelkiYer) {
    const kohne = evvelkiYer[uid];
    const yeni = indikiYer[uid];

    if (yeni && yeni !== kohne) {
      if (silmeTaymer[uid]) { clearTimeout(silmeTaymer[uid]); delete silmeTaymer[uid]; }
      remove(ref(rtdb, YAP_YOL + uid)).catch(() => {});
      remove(ref(rtdb, YIG_YOL + uid)).catch(() => {});
      evvelkiYer[uid] = yeni;
    } else if (!yeni && !silmeTaymer[uid]) {
      silmeTaymer[uid] = setTimeout(() => {
        delete silmeTaymer[uid];
        if (!indikiYer[uid]) {
          remove(ref(rtdb, YAP_YOL + uid)).catch(() => {});
          remove(ref(rtdb, YIG_YOL + uid)).catch(() => {});
          delete evvelkiYer[uid];
        }
      }, 3500);
    }
  }

  for (const uid in indikiYer) {
    if (!evvelkiYer[uid]) evvelkiYer[uid] = indikiYer[uid];
  }
});

onValue(ref(rtdb, "masalar/" + MASA_NOMRESI + "/raund/spin"), s => { spinQoy(s.val() || null); });

onValue(ref(rtdb, "masalar/" + MASA_NOMRESI + "/aktivKlip"), s => { aktivKlipQoy(s.val() || null); });

onValue(ref(rtdb, ".info/serverTimeOffset"), s => { offsetQoy(s.val() || 0); });

if (MEN) onSnapshot(doc(fsdb, "users", MEN), s => {
  const d = s.data() || {};
  meHeartsQoy(num(d.hearts));
  meJetonQoy(num(d[PREMIUM_AYAR.jetonSahesi]));
  meXercQoy(num(d[PREMIUM_AYAR.xercSahesi]));
  premiumInfoYenile();
}, () => {});
