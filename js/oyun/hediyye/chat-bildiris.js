/* js/oyun/hediyye/chat-bildiris.js
 * Göndərilən hədiyyəni çata yazır: [göndərən] [hədiyyə] xN » [alan]
 * (sətri chat.js çəkir). Eyni adam eyni adama eyni hədiyyəni ardıcıl atanda say artır.
 */
import { rtdb } from '../../core/firebase.js';
import { MASA_NOMRESI } from '../../core/config.js';
import { ref, push, set, update, serverTimestamp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js';

const CHAT_YOL = `masalar/${MASA_NOMRESI}/chat`;
const BIRLESME_MS = 5000; // bu müddətdə təkrar atılan hədiyyə eyni sətirdə sayılır
const sonSetirler = new Map();

export function chatHediyyeYaz(cfg, gonderenUid, alanUid, sekilIdx) {
  if (!gonderenUid || !alanUid) return;
  const img = (cfg.sekiller && cfg.sekiller[sekilIdx]) || cfg.sekil || '';
  const acar = `${gonderenUid}_${alanUid}_${cfg.id}`;
  const indi = Date.now();
  let s = sonSetirler.get(acar);

  if (s && indi - s.vaxt < BIRLESME_MS) {
    s.say += 1;
    s.vaxt = indi;
    update(s.ref, { c: s.say, img }).catch(() => {});
    return;
  }

  s = { ref: push(ref(rtdb, CHAT_YOL)), say: 1, vaxt: indi };
  sonSetirler.set(acar, s);
  set(s.ref, {
    isHediyyeNotice: true,
    uid: String(gonderenUid),
    hedef: String(alanUid),
    img,
    img0: cfg.sekil || '',
    c: 1,
    vaxt: serverTimestamp()
  }).catch(() => {});
}
