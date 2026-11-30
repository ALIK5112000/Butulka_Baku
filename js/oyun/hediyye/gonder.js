/* gonder.js — hediyye.js-dən ayrılıb (js/oyun/hediyye/). Kod dəyişdirilməyib, yalnız import/export əlavə olunub. */
import { MASA_NOMRESI } from "../../core/config.js";
import { PREMIUM_AYAR, seviyye } from "../premium-hediyye.js";
import { doc, increment, updateDoc } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { fsdb, rtdb } from "../../core/firebase.js";
import { onDisconnect, push, ref, remove, runTransaction as rtTx, serverTimestamp, set, update } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js";
import { CHAT_PENCERE, SABIT_YER, SEKIL_PAPKA, YAZ_ARALIQ } from "./ayarlar.js";
import { CHAT_YOL, YIG_YOL } from "./yollar.js";
import { MEN, dbg, num, toast } from "./ortaq.js";
import { aktivKlip, meHearts, meHeartsQoy, meJeton, meXerc, offset } from "./durum.js";
import { alicilar } from "./panel.js";
import { reytinqArtir } from "./xal.js";

export function djUid() {
  const d = aktivKlip;
  if (!d || !d.djUid) return null;
  const bas = num(d.startedAt), dur = num(d.durationSec);
  if (bas && dur && Date.now() + offset > bas + dur * 1000 + 3000) return null;
  return d.djUid;
}

/* variantlı hədiyyələr (topaz, gül, soska): hər göndərişdə həmin hədiyyənin əvvəlki variantından fərqli variant seçilir */
export const sonVariant = {};

export function variantSec(g) {
  const n = g.variantlar.length;
  let v;
  do { v = Math.floor(Math.random() * n); } while (n > 1 && v === sonVariant[g.id]);
  sonVariant[g.id] = v;
  return v;
}

/* ÇOXBARMAQ: bir neçə hədiyyə eyni anda göndəriləndə bazaya yazmalar sıra ilə, YAZ_ARALIQ ms fasilə ilə gedir.
   Səbəb: hər göndərənin bazada tək "hediyye/{uid}" qovluğu var, eyni anda iki yazma olsa digər oyunçular birini itirə bilər. */
export let yazZence = Promise.resolve();

export function ardicilYaz(fn) {
  yazZence = yazZence
    .then(() => fn())
    .catch(() => {})
    .then(() => new Promise(res => setTimeout(res, YAZ_ARALIQ)));
}

/* ======================= ÇATDA HƏDİYYƏ SƏTRİ =======================
   Hədiyyə göndəriləndə çata (masalar/{masa}/chat) isHediyyeNotice mesajı yazılır, chat.js onu
   [göndərən] [hədiyyənin şəkli] xN » [alan] sətri kimi göstərir.
   - Şəkil: variantlı hədiyyədə (topaz, gül, soska) göndərilən variantın şəkli, yoxsa hədiyyənin öz şəkli (g.img).
     Yəni siyahıya yeni hədiyyə (sadə və ya premium) əlavə edəndə çat üçün heç nə yazmaq lazım deyil, şəkil avtomatik gəlir.
   - Eyni göndərən → eyni alan → eyni hədiyyə CHAT_PENCERE ms ərzində ardıcıl göndərilirsə, yeni sətir açılmır,
     mövcud mesajın sayı (c) artırılır (chat.js onChildChanged ilə xN-i yeniləyir).
   - Bir neçə alan seçilibsə hər alan üçün ayrıca sətir yazılır. */
export const chatSatir = {};

export function chatSekil(g, v) {
  return (g.variantlar && v != null && g.variantlar[v]) ? SEKIL_PAPKA + g.variantlar[v] : (g.img || "");
}

export function hediyyeChatYaz(g, alanlar, c, pmap) {
  if (!MEN || !g) return;
  const now = Date.now();
  alanlar.forEach(k => {
    const v = pmap && pmap[k] && pmap[k].v != null ? pmap[k].v : null;
    const obj = {
      isHediyyeNotice: true,
      uid: MEN,
      hedef: k,
      i: g.id,
      e: g.e || "🎁",
      img: chatSekil(g, v),
      img0: g.img || "",
      metn: "🎁",
      c: 1
    };
    const kk = g.id + "|" + k;
    const s = chatSatir[kk];
    if (s && now - s.t < CHAT_PENCERE) {
      s.c += c; s.t = now;
      obj.c = s.c;
      update(ref(rtdb, CHAT_YOL + "/" + s.key), obj).catch(() => {});
    } else {
      const mr = push(ref(rtdb, CHAT_YOL));
      chatSatir[kk] = { key: mr.key, c, t: now };
      obj.c = c;
      obj.vaxt = serverTimestamp();
      set(mr, obj).catch(() => {});
    }
  });
}

/* ödəniş alınmayıbsa (xəta) çata yazılan sətirdən həmin say geri çıxarılır */
export function hediyyeChatGeriAl(g, alanlar, c) {
  alanlar.forEach(k => {
    const kk = g.id + "|" + k;
    const s = chatSatir[kk];
    if (!s) return;
    s.c -= c;
    if (s.c <= 0) {
      remove(ref(rtdb, CHAT_YOL + "/" + s.key)).catch(() => {});
      delete chatSatir[kk];
    } else {
      update(ref(rtdb, CHAT_YOL + "/" + s.key), { c: s.c }).catch(() => {});
    }
  });
}

/* alici: göndəriləcək oyunçular (verilməsə alicilar()). Göndərilibsə true, göndərilməyibsə false qaytarır
   (davamlı göndərmə false gələndə dayanır). */
export function gonder(g, c, alici) {
  if (!MEN) { dbg("MEN yoxdur: cariOyuncu() boşdur, hədiyyə göndərilmir"); return false; }
  const alanlar = (alici || alicilar()).filter(u => u !== MEN);
  if (!alanlar.length) { toast("Oyunçu seçilməyib"); return false; }
  const cost = g.q * c * alanlar.length;
  dbg("göndərilir: " + g.id);

  if (meHearts !== null && meHearts < cost) { toast("Bonus ürəyiniz çatmır"); if (window.HeartShop) window.HeartShop.open(); return false; }
  if (meHearts !== null) meHeartsQoy(meHearts - (cost));

  const odenis = updateDoc(doc(fsdb, "users", MEN), { hearts: increment(-cost) });

  const n = Date.now() + "-" + Math.random().toString(36).slice(2, 7);
  const payload = { to: alanlar, i: g.id, c, n };
  const t = Date.now() + offset;
  const ucusSuresi = g.ucusMs || 900;
  const dusmeVaxti = t + ucusSuresi;
  const yigUpd = {};
  let yigVar = false;

  const sekileOturur = !!(g.yapis || g.yigim || g.koktel || g.soska || g.ordek || g.oyuncaq);

  if (sekileOturur) {
    const p = {};
    alanlar.forEach(k => {
      const q = SABIT_YER(g)
        ? { x: 50, y: 50, r: 0 }
        : g.yapis
        ? { x: 20 + Math.round(Math.random() * 60), y: 20 + Math.round(Math.random() * 60), r: Math.round(Math.random() * 70 - 35) }
        : { x: 15 + Math.round(Math.random() * 70), y: 15 + Math.round(Math.random() * 70), r: Math.round(Math.random() * 200 - 100) };
      if (g.variantlar) q.v = variantSec(g);
      p[k] = q;
      const yz = { i: g.id, x: q.x, y: q.y, r: q.r, n, from: MEN, t, l: dusmeVaxti };
      if (q.v != null) yz.v = q.v;   // Firebase undefined qəbul etmir
      yigUpd[k + "/" + n] = yz;
      yigVar = true;
    });
    payload.p = p;
  }

  const r = ref(rtdb, "masalar/" + MASA_NOMRESI + "/hediyye/" + MEN);
  onDisconnect(r).remove();
  ardicilYaz(() => set(r, payload).then(() => dbg("hədiyyə bazaya yazıldı")).catch(e => dbg("HƏDİYYƏ YAZILMADI: " + (e.code || e.message))));

  /* çatda "[mən] [hədiyyə] xN » [alan]" sətri (yeni hədiyyələr üçün də avtomatik işləyir) */
  hediyyeChatYaz(g, alanlar, c, payload.p);

  if (yigVar) {
    try { update(ref(rtdb, YIG_YOL), yigUpd).catch(e => dbg("ÖPÜŞ YIĞIMI YAZILMADI: " + (e.code || e.message))); }
    catch (e) { dbg("ÖPÜŞ YIĞIMI XƏTASI: " + e.message); }
  }

  /* qeyd: göndərəndən sonra panel yenidən çəkilmir və seçim (oğlan/qız işarələri) saxlanılır,
     ki basıb saxlayanda göndərmə kəsilməsin və eyni oyunçulara davam etsin */

  odenis.then(() => {
    if (g.opus) {
      alanlar.forEach(k => {
        rtTx(ref(rtdb, "masalar/" + MASA_NOMRESI + "/opus/" + k), v => num(v) + c).catch(() => {});
        reytinqArtir(k, "kiss", c);
      });
    }
    const dj = djUid();
    if (dj && alanlar.includes(dj)) {
      if (window.Xallar) window.Xallar.musiqiHediyye(dj, c);
      reytinqArtir(dj, "music", c);
    }
  }).catch(e => {
    meHeartsQoy(null);
    remove(r).catch(() => {});
    hediyyeChatGeriAl(g, alanlar, c);
    if (sekileOturur) alanlar.forEach(k => remove(ref(rtdb, YIG_YOL + k + "/" + n)).catch(() => {}));
    console.error(e);
    toast("Xəta: " + (e.code || e.message));
  });
  return true;
}

/* ======================= PREMIUM HƏDİYYƏLƏR (jeton + video) =======================
   Göndərən qiyməti jetonla ödəyir, alıcı qiymətin yarısını jeton kimi alır.
   Video YALNIZ alıcının ekranında oynayır (masadakı digər oyunçular görmür). */
export function gonderPremium(g) {
  if (!MEN) { dbg("MEN yoxdur"); return false; }
  const alanlar = alicilar().filter(u => u !== MEN);
  if (!alanlar.length) { toast("Oyunçu seçilməyib"); return false; }
  const cost = g.q * alanlar.length;

  if (meJeton !== null && meJeton < cost) {
    toast("Jetonunuz çatmır");
    if (window.JetonShop && window.JetonShop.open) window.JetonShop.open();
    return false;
  }
  const evvelki = seviyye(meXerc || 0).no;
  const odenis = updateDoc(doc(fsdb, "users", MEN), {
    [PREMIUM_AYAR.jetonSahesi]: increment(-cost),
    [PREMIUM_AYAR.xercSahesi]: increment(cost)
  });

  const n = Date.now() + "-" + Math.random().toString(36).slice(2, 7);
  const r = ref(rtdb, "masalar/" + MASA_NOMRESI + "/hediyye/" + MEN);
  onDisconnect(r).remove();
  ardicilYaz(() => set(r, { to: alanlar, i: g.id, c: 1, n, t: Date.now() + offset })
    .catch(e => dbg("PREMİUM YAZILMADI: " + (e.code || e.message))));

  /* çatda premium hədiyyənin şəkli də göstərilir */
  hediyyeChatYaz(g, alanlar, 1, null);

  odenis.then(() => {
    const sv = seviyye(meXerc || 0);
    toast(sv.no > evvelki
      ? "🎉 Yeni hədiyyə səviyyəsi: " + sv.ad + " · Lv " + sv.no
      : (g.ad || "Hədiyyə") + " göndərildi");
  }).catch(e => {
    remove(r).catch(() => {});
    hediyyeChatGeriAl(g, alanlar, 1);
    console.error(e);
    toast("Xəta: " + (e.code || e.message));
  });
  return true;
}
