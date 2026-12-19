// js/oyun/hediyye/mahni.js
// Mahnı hədiyyəsi: seçim pəncərəsi + təsdiq + masada kaset kartı (YouTube səsi, video görünmür)
import { rtdb } from "../../core/firebase.js";
import { MASA_NOMRESI } from "../../core/config.js";
import { ref, set, push, get, onValue, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js";

(function initMahni() {
  if (window.__mahniHazir) return;
  window.__mahniHazir = true;

  const QIYMET = 5;              // mahnı üçün ürək
  const KILID_SANIYE = 60;       // başqası qoşubsa gözləmə (qoşan üçün yoxdur)
  const TARIX_MAKS = 20;
  const SEV_MAKS = 200;
  const KESH_KEY = "butulka_mahni_kesh_v1";
  const POP_KEY = "butulka_mahni_pop_v1";
  const POP_MUDDET = 6 * 60 * 60 * 1000;
  const POP_SORGU = "Azərbaycan mahnıları 2026";
  // true: sağdakı 2-ci musiqi düyməsi (#musiqiBtn2) klip axtarışı əvəzinə mahnı pəncərəsini açır
  const MUSIQI_BTN2_MAHNI = true;

  // ================= Köməkçilər =================
  const $ = (id) => document.getElementById(id);
  const arr = (v) => (Array.isArray(v) ? v : v ? Object.values(v) : []);
  const pad = (n) => String(n).padStart(2, "0");
  const vaxt = (s) => {
    s = Math.max(0, Math.floor(Number(s) || 0));
    return `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;
  };
  const cariMasa = () => {
    const u = new URLSearchParams(location.search).get("masa");
    const d = $("masaNo")?.textContent?.trim();
    return String(u || d || MASA_NOMRESI || "511").trim();
  };
  function menimKimlik() {
    try {
      const c = JSON.parse(localStorage.getItem("currentUser") || "null") || {};
      return { id: String(c.docId || ""), ad: String(c.username || "") };
    } catch {
      return { id: "", ad: "" };
    }
  }
  const temiz = (k) => ({
    id: String(k.id || ""),
    title: String(k.title || "Musiqi"),
    channel: String(k.channel || ""),
    duration: Number(k.duration || 0) || 0
  });
  function birlesdir(maks, ...siyahilar) {
    const g = new Set();
    const son = [];
    siyahilar.forEach((s) =>
      arr(s).forEach((k) => {
        if (!k || !k.id || g.has(k.id)) return;
        g.add(k.id);
        son.push(temiz(k));
      })
    );
    return son.slice(0, maks);
  }
  function ilkMetn(...a) {
    const x = a.find((v) => typeof v === "string" && v.trim());
    return x ? x.trim() : "";
  }
  async function qosanProfili() {
    let ad = "", avatar = "", id = "";
    try {
      const y = await import("../yardimci.js");
      const c = typeof y.cariOyuncu === "function" ? y.cariOyuncu() : null;
      if (c) {
        [c, c.profil, c.profile, c.data, c.user].forEach((o) => {
          if (!o || typeof o !== "object") return;
          if (!avatar) avatar = ilkMetn(o.avatar, o.foto, o.photo, o.photoURL, o.photoUrl, o.sekil, o.profilFoto, o.avatarUrl, o.imageUrl);
          if (!ad) ad = ilkMetn(o.ad, o.name, o.username, o.nick, o.displayName);
        });
        id = String(c.docId || c.id || "");
      }
    } catch {}
    const m = menimKimlik();
    return {
      id: id || m.id,
      ad: ad || m.ad || "Oyunçu",
      avatar: avatar || "images/avatar/nophoto.svg"
    };
  }

  // ================= Yaddaş (lokal + bulud) =================
  function keshOxu() {
    try {
      return JSON.parse(localStorage.getItem(KESH_KEY) || "{}") || {};
    } catch {
      return {};
    }
  }
  function keshYaz(k) {
    try {
      localStorage.setItem(KESH_KEY, JSON.stringify(k));
    } catch {}
  }
  const sevimliMi = (id) => arr(keshOxu().fav).some((x) => x.id === id);

  let sonSinxron = 0;
  async function buludId() {
    try {
      const y = await import("../yardimci.js");
      const c = y.cariOyuncu();
      return c && c.docId ? String(c.docId) : null;
    } catch {
      return null;
    }
  }
  async function buludaYaz() {
    const id = await buludId();
    if (!id) return;
    const k = keshOxu();
    try {
      await set(ref(rtdb, `mahniKesh/${id}`), {
        t: Date.now(),
        fav: arr(k.fav).map(temiz),
        hist: arr(k.hist).map(temiz)
      });
      const k2 = keshOxu();
      delete k2.kirli;
      keshYaz(k2);
    } catch (e) {
      console.warn("Mahnı siyahısı yazılmadı:", e);
    }
  }
  async function buludSinxron(mecbur) {
    if (!mecbur && Date.now() - sonSinxron < 45000) return false;
    const id = await buludId();
    if (!id) return false;
    sonSinxron = Date.now();
    try {
      const v = (await get(ref(rtdb, `mahniKesh/${id}`))).val();
      const k = keshOxu();
      if (k.kirli) {
        buludaYaz();
        return false;
      }
      if (v) {
        k.fav = birlesdir(SEV_MAKS, v.fav);
        k.hist = birlesdir(TARIX_MAKS, k.hist, v.hist);
        keshYaz(k);
        return true;
      }
    } catch (e) {
      sonSinxron = 0;
    }
    return false;
  }
  function sevimliDeyis(m) {
    const k = keshOxu();
    const f = arr(k.fav);
    k.fav = f.some((x) => x.id === m.id) ? f.filter((x) => x.id !== m.id) : birlesdir(SEV_MAKS, [m], f);
    k.kirli = true;
    keshYaz(k);
    buludaYaz();
  }
  function tarixeElaveEt(m) {
    const k = keshOxu();
    k.hist = birlesdir(TARIX_MAKS, [m], k.hist);
    k.kirli = true;
    keshYaz(k);
    buludaYaz();
  }

  // ================= Axtarış (klip-secim.js-dəki mühərrikdən istifadə edir) =================
  async function axtarFn() {
    for (let i = 0; i < 30; i++) {
      if (window.ButulkaYtAxtar?.axtar) return window.ButulkaYtAxtar;
      if (window.ButulkaKlipAxtaris?.axtar) return { axtar: window.ButulkaKlipAxtaris.axtar };
      await new Promise((r) => setTimeout(r, 100));
    }
    return null;
  }
  async function axtar(q) {
    const m = await axtarFn();
    return m ? await m.axtar(q) : [];
  }
  let popGelir = null;
  function popHazir() {
    try {
      const k = JSON.parse(localStorage.getItem(POP_KEY) || "null");
      return k && Array.isArray(k.list) && k.list.length ? k : null;
    } catch {
      return null;
    }
  }
  function popYenile() {
    if (popGelir) return popGelir;
    popGelir = (async () => {
      const list = await axtar(POP_SORGU);
      if (list.length) {
        try {
          localStorage.setItem(POP_KEY, JSON.stringify({ t: Date.now(), list }));
        } catch {}
      }
      return list;
    })().finally(() => (popGelir = null));
    return popGelir;
  }

  // ================= Stil =================
  const IKON = {
    popular:
      '<svg viewBox="0 0 24 24"><defs><linearGradient id="mhAlov" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb300"/><stop offset="1" stop-color="#ff5722"/></linearGradient></defs><path fill="url(#mhAlov)" d="M13 1.8c.4 3-1.2 4.9-2.9 6.9C8.4 10.7 6.5 12.8 6.5 15.8c0 3.6 2.6 6.2 5.8 6.2s5.7-2.6 5.7-6c0-2.4-1.2-4.5-2.5-6-.2 1.5-.8 2.5-1.8 3.1.5-4-.1-8.6-1.2-11.3z"/><path fill="#ffd54f" d="M12.3 22c-1.9 0-3.2-1.5-3.2-3.4 0-1.6.9-2.6 1.8-3.7.5-.6 1-1.3 1.2-2.2 1.5 1.3 3.4 3.2 3.4 5.7 0 2-1.3 3.6-3.2 3.6z"/></svg>',
    fav: '<svg viewBox="0 0 24 24"><path fill="#ffc107" stroke="#ffb300" stroke-width="1" stroke-linejoin="round" d="M12 2.6l2.9 6 6.5.9-4.8 4.6 1.2 6.5L12 17.4l-5.8 3.2 1.2-6.5-4.8-4.6 6.5-.9z"/></svg>',
    hist: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5" fill="#fff" stroke="#5b9bd5" stroke-width="2.2"/><path d="M12 6.6V12l3.6 2.2" fill="none" stroke="#5b9bd5" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    search:
      '<svg viewBox="0 0 24 24"><circle cx="10" cy="10" r="6.6" fill="#cfeefc" stroke="#7a9bb5" stroke-width="2"/><path d="M15 15l6 6" stroke="#b5702f" stroke-width="3.4" stroke-linecap="round"/></svg>',
    star: '<svg viewBox="0 0 24 24"><path d="M12 2.8l2.8 5.9 6.4.9-4.7 4.5 1.2 6.4L12 17.4l-5.7 3.1 1.2-6.4L2.8 9.6l6.4-.9z"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="#8bc34a" stroke-width="3.2" stroke-linecap="round"><path d="M5 5l14 14M19 5L5 19"/></svg>',
    heart:
      '<svg viewBox="0 0 24 24"><defs><linearGradient id="mhUrek" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff8a3d"/><stop offset="1" stop-color="#e2541c"/></linearGradient></defs><path d="M12 21.5s-9-5.6-9-12A5 5 0 0 1 12 6.4 5 5 0 0 1 21 9.5c0 6.4-9 12-9 12z" fill="url(#mhUrek)"/></svg>',
    ses: '<svg viewBox="0 0 24 24"><path fill="#6f8aa3" d="M3 9v6h4l5 4V5L7 9z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="#6f8aa3" stroke-width="2" stroke-linecap="round"/></svg>',
    sessiz:
      '<svg viewBox="0 0 24 24"><path fill="#6f8aa3" d="M3 9v6h4l5 4V5L7 9z"/><path d="M16 9l5 6M21 9l-5 6" stroke="#e24b4b" stroke-width="2.2" stroke-linecap="round"/></svg>',
    radio:
      '<svg viewBox="0 0 160 52"><rect x="1" y="1" width="158" height="50" rx="4" fill="#d9d9d9" stroke="#8d8d8d"/><rect x="5" y="8" width="150" height="40" rx="2" fill="#262a2e"/><rect x="10" y="13" width="26" height="28" rx="2" fill="#3a3f45" stroke="#555"/><circle cx="23" cy="25" r="7" fill="#1b1d20" stroke="#777"/><rect x="42" y="14" width="42" height="26" rx="3" fill="#cfcfcf" stroke="#999"/><rect x="48" y="20" width="30" height="13" rx="2" fill="#f3f3f3" stroke="#888"/><rect x="90" y="13" width="58" height="29" fill="#aeb4ba"/><g stroke="#3b3f44" stroke-width="1.2"><path d="M92 17h54M92 21h54M92 25h54M92 29h54M92 33h54M92 37h54"/></g><circle cx="118" cy="5" r="2" fill="#bbb" stroke="#777"/><circle cx="127" cy="5" r="2" fill="#bbb" stroke="#777"/><circle cx="136" cy="5" r="1.6" fill="#e6c200"/><circle cx="143" cy="5" r="1.6" fill="#d33"/></svg>'
  };
  const GIFT_ICON =
    "data:image/svg+xml;utf8," +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="32" r="28" fill="#2b2f36"/><circle cx="32" cy="32" r="22" fill="none" stroke="#555" stroke-width="2"/><circle cx="32" cy="32" r="9" fill="#e9a23b"/><circle cx="32" cy="32" r="2.5" fill="#2b2f36"/><path d="M40 14v18.5a5 5 0 1 1-2.2-4.2V19.5l-9 2.2" fill="#fff"/></svg>'
    );

  (function cssYaz() {
    if ($("mahni-css")) return;
    const s = document.createElement("style");
    s.id = "mahni-css";
    s.textContent = `
      #mhPencere{position:fixed;inset:0;z-index:10050;display:none;font-family:Roboto,Arial,sans-serif;-webkit-user-select:none;user-select:none}
      #mhPencere .mh-fon{position:absolute;inset:0;background:rgba(0,0,0,.18)}
      .mh-qutu{position:absolute;left:10vw;right:10vw;top:13vh;bottom:15vh;background:#fff;border-radius:28px;box-shadow:0 6px 24px rgba(0,0,0,.28);display:flex;flex-direction:column;overflow:hidden;max-width:520px;margin:0 auto}
      .mh-x{position:absolute;width:44px;height:44px;border-radius:50%;background:#fff;box-shadow:0 2px 8px rgba(0,0,0,.28);border:0;padding:11px;cursor:pointer;z-index:5}
      .mh-x svg{width:100%;height:100%}
      #mhBagla{top:calc(13vh - 22px);right:calc(max(10vw, 50vw - 260px) - 22px)}
      .mh-tablar{display:flex;justify-content:center;gap:5vw;padding:3.2vh 0 1.2vh}
      .mh-tab{width:46px;height:46px;border:0;background:none;padding:6px;cursor:pointer;filter:grayscale(1);opacity:.55;transition:.15s}
      .mh-tab.aktiv{filter:none;opacity:1}
      .mh-tab svg{width:100%;height:100%}
      .mh-basliq{padding:0 20px 8px;color:#9aa0a6;font-size:19px;font-weight:600}
      .mh-axtar{display:none;margin:0 16px 8px;border:1px solid #ddd;border-radius:22px;padding:0 14px;align-items:center;height:42px}
      .mh-axtar input{flex:1;border:0;outline:0;font-size:16px;background:none;-webkit-user-select:text;user-select:text}
      .mh-siyahi{flex:1;min-height:0;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;padding:0 10px 10px 20px}
      .mh-siyahi::-webkit-scrollbar{width:4px}.mh-siyahi::-webkit-scrollbar-thumb{background:#c9c9c9;border-radius:4px}
      .mh-satir{display:flex;align-items:center;gap:10px;padding:9px 0;cursor:pointer}
      .mh-satir:active{background:#f4f4f4}
      .mh-metn{flex:1;min-width:0}
      .mh-ad{font-size:18px;font-weight:700;color:#222;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .mh-mued{font-size:17px;color:#9aa0a6;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .mh-vaxt{color:#9aa0a6;font-size:19px}
      .mh-ulduz{width:36px;height:36px;border:0;background:none;padding:5px;cursor:pointer}
      .mh-ulduz svg{width:100%;height:100%;fill:#cfcfcf}
      .mh-ulduz.aktiv svg{fill:#ffb300}
      .mh-bos{color:#9aa0a6;text-align:center;padding:30px 10px;font-size:17px}
      .mh-xeta{color:#d33}
      .mh-yeniden{display:block;margin:12px auto 0;border:1px solid #8bc34a;color:#6aa11f;background:#fff;border-radius:20px;padding:8px 18px;font-size:16px}
      #mhTesdiq{position:absolute;inset:0;background:rgba(0,0,0,.3);display:none;align-items:center;justify-content:center}
      .mh-tqutu{position:relative;width:80vw;max-width:480px;background:#fff;border-radius:28px;padding:28px 18px 22px;text-align:center;box-shadow:0 6px 24px rgba(0,0,0,.3)}
      #mhTBagla{top:-20px;right:-8px}
      .mh-tbasliq{color:#b5b5b5;font-size:24px;font-weight:600;margin-bottom:22px}
      .mh-tmetn{font-size:23px;line-height:1.3;color:#111;margin-bottom:26px;word-break:break-word}
      .mh-tmetn svg{width:30px;height:30px;vertical-align:middle;margin-right:4px}
      .mh-dugmeler{display:flex;gap:18px;justify-content:center}
      .mh-dugme{min-width:118px;height:56px;border-radius:12px;font-size:24px;font-weight:600;cursor:pointer;border:2px solid #8bc34a}
      #mhLegv{background:#fff;color:#8bc34a}
      #mhIfa{background:#8bc34a;color:#fff}
      #mhIfa:disabled{opacity:.45}
      #mhKart{position:fixed;right:0;width:min(48vw,300px);background:#fff;border-radius:30px 0 0 30px;box-shadow:0 2px 10px rgba(0,0,0,.25);z-index:60;display:none;overflow:hidden}
      .mh-ust{display:flex;align-items:center;gap:2.4vw;padding:2vw 0 2vw 2vw}
      .mh-avatar{width:min(11.5vw,60px);height:min(11.5vw,60px);border-radius:50%;overflow:hidden;border:3px solid #eee;flex:none;background:#ddd}
      .mh-avatar img{width:100%;height:100%;object-fit:cover;display:block}
      .mh-radio{flex:1;min-width:0}.mh-radio svg{width:100%;height:auto;display:block}
      .mh-sesqatı{display:flex;align-items:center;gap:3vw;padding:1.6vw 4vw 2.4vw 4vw;background:#f1f1f1}
      .mh-sesbtn{width:min(8vw,38px);height:min(8vw,38px);border:0;background:none;padding:0;flex:none}
      .mh-sesbtn svg{width:100%;height:100%}
      #mhSes{flex:1;-webkit-appearance:none;appearance:none;height:6px;border-radius:3px;outline:0;margin:0;background:linear-gradient(90deg,#8bc34a var(--d,85%),#d4d4d4 var(--d,85%))}
      #mhSes::-webkit-slider-thumb{-webkit-appearance:none;width:26px;height:26px;border-radius:50%;background:#fff;border:1px solid #bbb;box-shadow:0 1px 4px rgba(0,0,0,.3)}
      #mhToast{position:fixed;left:50%;bottom:16vh;transform:translateX(-50%);background:rgba(30,30,30,.92);color:#fff;padding:12px 20px;border-radius:22px;font-size:16px;z-index:10100;display:none;max-width:84vw;text-align:center}
    `;
    document.head.appendChild(s);
  })();

  // ================= HTML =================
  const pencere = document.createElement("div");
  pencere.id = "mhPencere";
  pencere.innerHTML = `
    <div class="mh-fon"></div>
    <button type="button" class="mh-x" id="mhBagla">${IKON.x}</button>
    <div class="mh-qutu">
      <div class="mh-tablar">
        <button type="button" class="mh-tab aktiv" data-tab="popular">${IKON.popular}</button>
        <button type="button" class="mh-tab" data-tab="fav">${IKON.fav}</button>
        <button type="button" class="mh-tab" data-tab="hist">${IKON.hist}</button>
        <button type="button" class="mh-tab" data-tab="search">${IKON.search}</button>
      </div>
      <div class="mh-basliq" id="mhBaslik"></div>
      <div class="mh-axtar" id="mhAxtarQutu"><input id="mhAxtarInput" type="text" placeholder="Musiqi axtar" autocomplete="off"></div>
      <div class="mh-siyahi" id="mhSiyahi"></div>
      <div id="mhTesdiq">
        <div class="mh-tqutu">
          <button type="button" class="mh-x" id="mhTBagla">${IKON.x}</button>
          <div class="mh-tbasliq">Musiqi ifa etdir</div>
          <div class="mh-tmetn">${IKON.heart}<b id="mhQiymet">${QIYMET}</b> üçün "<span id="mhAdi"></span>" musiqi ifa edilsin?</div>
          <div class="mh-dugmeler">
            <button type="button" class="mh-dugme" id="mhLegv">Ləğv et</button>
            <button type="button" class="mh-dugme" id="mhIfa">İfa etdir</button>
          </div>
        </div>
      </div>
    </div>`;
  document.body.appendChild(pencere);

  const kart = document.createElement("div");
  kart.id = "mhKart";
  kart.innerHTML = `
    <div class="mh-ust"><div class="mh-avatar"><img id="mhAvatar" alt=""></div><div class="mh-radio">${IKON.radio}</div></div>
    <div class="mh-sesqatı"><button type="button" class="mh-sesbtn" id="mhSesBtn">${IKON.ses}</button><input id="mhSes" type="range" min="0" max="100" value="85"></div>`;
  document.body.appendChild(kart);

  const toastEl = document.createElement("div");
  toastEl.id = "mhToast";
  document.body.appendChild(toastEl);
  let toastTimer = null;
  function toast(m) {
    toastEl.textContent = m;
    toastEl.style.display = "block";
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (toastEl.style.display = "none"), 2600);
  }

  const siyahiEl = $("mhSiyahi");
  const baslikEl = $("mhBaslik");
  const axtarQutu = $("mhAxtarQutu");
  const axtarInput = $("mhAxtarInput");
  const tesdiqEl = $("mhTesdiq");
  const ifaBtn = $("mhIfa");

  // ================= Seçim pəncərəsi =================
  let aktivTab = "popular";
  let secilmis = null;
  let hedefOyuncu = null;
  let yukleNo = 0;
  let axtarTimer = null;
  let kilidTimer = null;

  const BASLIQLAR = {
    popular: "Populyar bölməsindən musiqi seç",
    fav: "Sevimlilər bölməsindən musiqi seç",
    hist: "Tarixçə bölməsindən musiqi seç",
    search: "Musiqi axtar"
  };

  function bosGoster(metn, xeta, yeniden) {
    siyahiEl.innerHTML = "";
    const d = document.createElement("div");
    d.className = "mh-bos" + (xeta ? " mh-xeta" : "");
    d.textContent = metn;
    siyahiEl.appendChild(d);
    if (yeniden) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "mh-yeniden";
      b.textContent = "Yenidən cəhd et";
      b.addEventListener("click", yeniden);
      d.appendChild(b);
    }
  }

  function siyahiCiz(list, bosMetn) {
    if (!arr(list).length) return bosGoster(bosMetn || "Hər hansı musiqi tapılmadı");
    siyahiEl.innerHTML = "";
    const frag = document.createDocumentFragment();
    list.forEach((m) => {
      const s = document.createElement("div");
      s.className = "mh-satir";
      const metn = document.createElement("div");
      metn.className = "mh-metn";
      const ad = document.createElement("div");
      ad.className = "mh-ad";
      ad.textContent = m.title;
      const mu = document.createElement("div");
      mu.className = "mh-mued";
      mu.textContent = m.channel || "";
      metn.append(ad, mu);
      const v = document.createElement("div");
      v.className = "mh-vaxt";
      v.textContent = vaxt(m.duration);
      const u = document.createElement("button");
      u.type = "button";
      u.className = "mh-ulduz" + (sevimliMi(m.id) ? " aktiv" : "");
      u.innerHTML = IKON.star;
      u.addEventListener("click", (e) => {
        e.stopPropagation();
        sevimliDeyis(m);
        u.classList.toggle("aktiv", sevimliMi(m.id));
        if (aktivTab === "fav") tabYukle("fav");
      });
      s.append(metn, v, u);
      s.addEventListener("click", () => tesdiqAc(m));
      frag.appendChild(s);
    });
    siyahiEl.appendChild(frag);
  }

  async function tabYukle(tab) {
    aktivTab = tab;
    const no = ++yukleNo;
    pencere.querySelectorAll(".mh-tab").forEach((b) => b.classList.toggle("aktiv", b.dataset.tab === tab));
    baslikEl.textContent = BASLIQLAR[tab];
    axtarQutu.style.display = tab === "search" ? "flex" : "none";
    siyahiEl.scrollTop = 0;
    const k = keshOxu();

    if (tab === "popular") {
      const h = popHazir();
      if (h) {
        siyahiCiz(h.list);
        if (Date.now() - h.t > POP_MUDDET) popYenile();
        return;
      }
      bosGoster("Yüklənir...");
      const list = await popYenile();
      if (no !== yukleNo) return;
      if (list.length) siyahiCiz(list);
      else bosGoster("Populyar mahnılar yüklənmədi. İnternetini yoxla", true, () => tabYukle("popular"));
    } else if (tab === "fav") {
      siyahiCiz(arr(k.fav), "Hələ sevimli mahnı əlavə edilməyib");
    } else if (tab === "hist") {
      siyahiCiz(arr(k.hist), "Hələ mahnı qoşulmayıb");
    } else {
      const q = axtarInput.value.trim();
      if (!q) return bosGoster("Hər hansı musiqi tapılmadı");
      bosGoster("Axtarılır...");
      const list = await axtar(q);
      if (no !== yukleNo) return;
      siyahiCiz(list, "Hər hansı musiqi tapılmadı");
    }
  }

  function pencereAc(tab, hedef) {
    hedefOyuncu = hedef && hedef.uid ? hedef : null;
    axtarInput.value = "";
    pencere.style.display = "block";
    tabYukle(tab || "popular");
    if (tab === "search") setTimeout(() => axtarInput.focus(), 60);
    buludSinxron(false).then((d) => {
      if (d && pencere.style.display === "block" && (aktivTab === "fav" || aktivTab === "hist")) tabYukle(aktivTab);
    });
  }
  function pencereBagla() {
    pencere.style.display = "none";
    tesdiqBagla();
  }

  // ----- Təsdiq -----
  function qalanSaniye() {
    if (!aktiv || sahibMen(aktiv.qosan)) return 0;
    const q = Math.ceil(KILID_SANIYE - (Date.now() - aktiv.baslangic) / 1000);
    return q > 0 ? q : 0;
  }
  function kilidYenile() {
    const q = qalanSaniye();
    ifaBtn.disabled = q > 0;
    ifaBtn.textContent = q > 0 ? String(q) : "İfa etdir";
    if (q <= 0) {
      clearInterval(kilidTimer);
      kilidTimer = null;
    }
  }
  function tesdiqAc(m) {
    secilmis = m;
    $("mhAdi").textContent = (m.channel ? m.channel + " - " : "") + m.title;
    $("mhQiymet").textContent = String(QIYMET);
    tesdiqEl.style.display = "flex";
    clearInterval(kilidTimer);
    kilidYenile();
    if (qalanSaniye() > 0) kilidTimer = setInterval(kilidYenile, 500);
  }
  function tesdiqBagla() {
    tesdiqEl.style.display = "none";
    clearInterval(kilidTimer);
    kilidTimer = null;
    secilmis = null;
  }

  // ----- Ödəniş (ürək): Firestore users/{docId}.hearts -----
  async function urekCix(say) {
    try {
      const [fb, fs, y] = await Promise.all([
        import("../../core/firebase.js"),
        import("https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js"),
        import("../yardimci.js")
      ]);
      const cari = y.cariOyuncu();
      const db = fb.db || fb.firestore || fb.fdb;
      if (!db || !cari || !cari.docId) {
        console.warn("Mahnı: ürək silinmədi (firebase.js-də Firestore 'db' tapılmadı)");
        return true;
      }
      const rf = fs.doc(db, "users", String(cari.docId));
      return await fs.runTransaction(db, async (tx) => {
        const s = await tx.get(rf);
        const h = Number((s.data() || {}).hearts || 0);
        if (h < say) return false;
        tx.update(rf, { hearts: h - say });
        return true;
      });
    } catch (e) {
      console.warn("Mahnı ödənişi alınmadı:", e);
      toast("Xəta baş verdi, yenidən cəhd edin");
      return null;
    }
  }

  ifaBtn.addEventListener("click", async () => {
    if (!secilmis || qalanSaniye() > 0) return;
    const m = secilmis;
    ifaBtn.disabled = true;
    const ok = await urekCix(QIYMET);
    ifaBtn.disabled = false;
    if (ok === null) return;
    if (!ok) {
      toast("Kifayət qədər ürək yoxdur");
      try {
        window.HeartShop?.open?.();
      } catch {}
      return;
    }
    tesdiqBagla();
    pencereBagla();
    sifarisEt(m, hedefOyuncu);
  });
  $("mhLegv").addEventListener("click", tesdiqBagla);
  $("mhTBagla").addEventListener("click", tesdiqBagla);
  $("mhBagla").addEventListener("click", pencereBagla);
  pencere.querySelector(".mh-fon").addEventListener("click", pencereBagla);
  pencere.querySelectorAll(".mh-tab").forEach((b) => b.addEventListener("click", () => tabYukle(b.dataset.tab)));
  axtarInput.addEventListener("input", () => {
    clearTimeout(axtarTimer);
    axtarTimer = setTimeout(() => aktivTab === "search" && tabYukle("search"), 320);
  });
  axtarInput.addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    clearTimeout(axtarTimer);
    if (aktivTab === "search") tabYukle("search");
    axtarInput.blur();
  });

  // ================= Oxuducu (yalnız səs) =================
  let aktiv = null; // { yazId, mahni, qosan, hedef, baslangic }
  let player = null;
  let pleyerNo = 0;
  let reklam = false;
  let sessiz = false;
  let ses = 85;
  let istifadeToxundu = false;
  let sayac = null;
  let dinlenen = false;
  let sonYazId = "";
  const bitenler = new Set();

  const pQutu = document.createElement("div");
  pQutu.style.cssText = "position:fixed;left:-400px;top:0;width:200px;height:200px;overflow:hidden;opacity:.01;pointer-events:none;z-index:-1";
  document.body.appendChild(pQutu);

  function sahibMen(q) {
    if (!q) return false;
    const m = menimKimlik();
    const id = String(q.id || q.uid || q.docId || "");
    return !!(id && m.id && id === m.id);
  }
  function icazeVar() {
    if (istifadeToxundu) return true;
    try {
      return !!navigator.userActivation?.hasBeenActive;
    } catch {
      return false;
    }
  }
  function sesTetbiq() {
    if (!player) return;
    try {
      if (reklam || sessiz || ses === 0 || !icazeVar()) return player.mute?.();
      player.unMute?.();
      player.setVolume?.(ses);
    } catch {}
  }
  document.addEventListener(
    "pointerdown",
    () => {
      istifadeToxundu = true;
      if (player) sesTetbiq();
    },
    { capture: true, passive: true }
  );

  function ytApiHazir() {
    return new Promise((res) => {
      if (window.YT && window.YT.Player) return res(true);
      if (!$("yt-iframe-api")) {
        const sc = document.createElement("script");
        sc.id = "yt-iframe-api";
        sc.src = "https://www.youtube.com/iframe_api";
        document.head.appendChild(sc);
      }
      const kohne = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = function () {
        if (typeof kohne === "function") kohne();
        res(true);
      };
      setTimeout(() => res(!!(window.YT && window.YT.Player)), 8000);
    });
  }

  function pleyeriSil() {
    pleyerNo++;
    const p = player;
    player = null;
    if (p) {
      try { p.mute?.(); } catch {}
      try { p.stopVideo?.(); } catch {}
      try { p.destroy?.(); } catch {}
    }
    pQutu.innerHTML = "";
  }

  function reklamdir() {
    try {
      if (player?.getPlayerState?.() === 0) return false;
      if (player?.getAdState?.() === 1) return true;
      const vd = player?.getVideoData?.();
      if (vd && vd.video_id && aktiv && vd.video_id !== aktiv.mahni.id) return true;
      const gozlenen = Number(aktiv?.mahni?.duration || 0);
      const dur = Number(player?.getDuration?.() || 0);
      if (gozlenen > 0 && dur > 0 && Math.abs(dur - gozlenen) > 6) return true;
    } catch {}
    return false;
  }

  function pleyerYarat(id, start) {
    pleyeriSil();
    const token = pleyerNo;
    const yerId = "mh_yt_" + token + "_" + Date.now();
    const yer = document.createElement("div");
    yer.id = yerId;
    pQutu.appendChild(yer);
    ytApiHazir().then(() => {
      if (token !== pleyerNo || !yer.isConnected || !window.YT || !window.YT.Player) return;
      const vars = { autoplay: 1, mute: 1, start: Math.max(0, Math.floor(start || 0)), controls: 0, rel: 0, playsinline: 1, disablekb: 1, iv_load_policy: 3 };
      if (location.origin && location.origin !== "null") vars.origin = location.origin;
      player = new window.YT.Player(yerId, {
        width: "200",
        height: "200",
        videoId: id,
        playerVars: vars,
        events: {
          onReady: (e) => {
            if (token !== pleyerNo) return;
            try { e.target.mute?.(); e.target.playVideo?.(); } catch {}
            setTimeout(() => token === pleyerNo && sesTetbiq(), 400);
          },
          onError: (ev) => {
            if (token !== pleyerNo) return;
            const kod = ev && ev.data;
            toast(kod === 101 || kod === 150 ? "Bu mahnının sahibi başqa saytda oynadılmasına icazə vermir" : "Mahnı yüklənmədi");
            bitdi(true);
          },
          onStateChange: (ev) => {
            if (token !== pleyerNo || !window.YT || !window.YT.PlayerState) return;
            if (ev.data === window.YT.PlayerState.PLAYING) {
              reklam = reklamdir();
              sesTetbiq();
            } else if (ev.data === window.YT.PlayerState.ENDED) {
              reklam = false;
              bitdi(false);
            }
          }
        }
      });
    });
  }

  // ================= Kart =================
  function kartYerles() {
    const c = $("chatYeri");
    const r = c ? c.getBoundingClientRect() : null;
    let top = r && r.height > 0 ? r.top + 6 : innerHeight * 0.56;
    const k = $("klipKart");
    if (k && !k.hidden && k.style.display !== "none") {
      const kr = k.getBoundingClientRect();
      if (kr.height > 0) top = Math.max(top, kr.bottom + 6);
    }
    kart.style.top = top + "px";
  }
  window.addEventListener("resize", () => aktiv && kartYerles());

  function kartGoster(q) {
    const img = $("mhAvatar");
    img.src = (q && q.avatar) || "images/avatar/nophoto.svg";
    img.onerror = () => (img.src = "images/avatar/nophoto.svg");
    kart.style.display = "block";
    kartYerles();
  }

  function mahniniBagla() {
    clearInterval(sayac);
    sayac = null;
    aktiv = null;
    reklam = false;
    kart.style.display = "none";
    pleyeriSil();
  }

  function bitdi(xeta) {
    if (!aktiv) return;
    const a = aktiv;
    bitenler.add(a.yazId);
    mahniniBagla();
    // Mahnını qoşan oyunçunun cihazı masadakı qeydi silir
    if (sahibMen(a.qosan) || xeta) {
      get(ref(rtdb, `masalar/${cariMasa()}/mahni`))
        .then((s) => {
          const v = s.val();
          if (v && v.yazId === a.yazId) set(ref(rtdb, `masalar/${cariMasa()}/mahni`), null);
        })
        .catch(() => {});
    }
  }

  function baslat(m, qosan, hedef, offset, yazId, baslangic) {
    mahniniBagla();
    aktiv = { yazId, mahni: m, qosan, hedef, baslangic: baslangic || Date.now() - offset * 1000 };
    sonYazId = yazId;
    kartGoster(qosan);
    pleyerYarat(m.id, offset);
    sayac = setInterval(() => {
      if (!aktiv) return;
      if (window.__masaCixir) return mahniniBagla();
      const st = (() => { try { return player?.getPlayerState?.(); } catch { return -1; } })();
      if (st === 0) return bitdi(false);
      const r = reklamdir();
      if (r !== reklam) {
        reklam = r;
        sesTetbiq();
      }
      const dur = Number(aktiv.mahni.duration || 0);
      if (dur > 0 && (Date.now() - aktiv.baslangic) / 1000 > dur + 6 && st !== 1 && st !== 3) bitdi(false);
    }, 700);
  }

  // ================= Masa ilə sinxron =================
  async function sifarisEt(m, hedef) {
    const masa = cariMasa();
    const qosan = await qosanProfili();
    const yazId = `${m.id}_${Date.now()}`;
    tarixeElaveEt(m);

    const hedefId = hedef ? String(hedef.uid || hedef.id || hedef.docId || "") : "";
    window.__klipHedef = hedefId || null;
    if (hedefId) setTimeout(() => window.__klipHedef === hedefId && (window.__klipHedef = null), 35000);

    const hedefMel = hedefId ? { id: hedefId, ad: String(hedef.ad || hedef.name || "") } : null;
    baslat(m, qosan, hedefMel, 0, yazId, Date.now());
    try {
      await set(ref(rtdb, `masalar/${masa}/mahni`), JSON.parse(JSON.stringify({ yazId, mahni: m, qosan, hedef: hedefMel, startedAt: Date.now() })));
      if (qosan.id) {
        const b = { isMusicNotice: true, tip: "mahni", uid: qosan.id, ad: qosan.ad, metn: m.title, vaxt: serverTimestamp() };
        if (hedefId) b.hedef = hedefId;
        await push(ref(rtdb, `masalar/${masa}/chat`), b);
      }
    } catch (e) {
      console.error("Mahnı masaya yazılmadı:", e);
      toast("Mahnı masaya göndərilmədi");
    }
  }

  function masaniDinle() {
    if (dinlenen) return;
    dinlenen = true;
    onValue(ref(rtdb, `masalar/${cariMasa()}/mahni`), (snap) => {
      const v = snap.val();
      if (!v || !v.mahni || !v.mahni.id) {
        if (aktiv) mahniniBagla();
        return;
      }
      if (v.yazId && (v.yazId === sonYazId || bitenler.has(v.yazId))) return;
      const kecen = Math.max(0, Math.floor((Date.now() - Number(v.startedAt || Date.now())) / 1000));
      const dur = Number(v.mahni.duration || 0);
      if (dur > 0 && kecen >= dur) return;
      baslat(v.mahni, v.qosan || null, v.hedef || null, kecen, v.yazId || `${v.mahni.id}_${v.startedAt}`, Number(v.startedAt || Date.now()));
    });
  }
  masaniDinle();

  // ----- Səs idarəsi -----
  const sesInput = $("mhSes");
  const sesBtn = $("mhSesBtn");
  sesInput.addEventListener("input", () => {
    ses = Number(sesInput.value || 0);
    sesInput.style.setProperty("--d", ses + "%");
    sessiz = ses === 0;
    sesBtn.innerHTML = sessiz ? IKON.sessiz : IKON.ses;
    sesTetbiq();
  });
  sesBtn.addEventListener("click", () => {
    sessiz = !sessiz;
    sesBtn.innerHTML = sessiz ? IKON.sessiz : IKON.ses;
    sesTetbiq();
  });
  sesInput.style.setProperty("--d", "85%");

  // ================= Qeydiyyat =================
  window.MahniPencere = { ac: pencereAc, bagla: pencereBagla };

  function hediyyeQeyd() {
    if (typeof window.HediyyeElaveEt !== "function") return setTimeout(hediyyeQeyd, 200);
    window.HediyyeElaveEt({
      id: "mahni",
      ad: "Mahnı",
      sekil: "images/hediyye/mahni.png",
      qiymet: QIYMET,
      sira: -10,
      gonder: function (hedef) {
        // basılı saxlayanda təkrar çağırışlar pəncərəni təkrar açmasın
        if (pencere.style.display === "block") return;
        pencereAc("popular", hedef);
      }
    });
  }
  hediyyeQeyd();

  if (MUSIQI_BTN2_MAHNI) {
    document.addEventListener(
      "click",
      (e) => {
        if (!e.target.closest("#musiqiBtn2")) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        pencereAc("popular", null);
      },
      true
    );
  }

  // Oyun açılandan sonra populyar siyahı və bulud əvvəlcədən hazırlanır
  setTimeout(() => {
    const h = popHazir();
    if (!h || Date.now() - h.t > POP_MUDDET) popYenile();
    buludSinxron(true);
  }, 3000);
})();
