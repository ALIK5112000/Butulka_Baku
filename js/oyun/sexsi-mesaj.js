/* sexsi-mesaj.js - "Şəxsi mesaj" pəncərəsi + çatın yazı xanasında Hamı/Gizli seçimi + səs yazısı
   Profil kartındakı gizli mesaj düyməsinə basanda açılır. "Aç" basılanda balansda 1000 jeton varsa
   çıxılır və rejim 30 gün aktiv olur. Jeton çatmırsa "Kifayət qədər jetonunuz yoxdur" yazılır.
   Aktiv müddət bitməyibsə, "Aç" yenidən pul çıxmadan rejimi açır.
   "Aç" basılanda yazı xanasının içində "🌐 Hamı ▾" seçimi çıxır (basanda Hamı / Gizli siyahısı açılır).
   Gizli seçiləndə yazı xanasında smayliyin solunda 🎤 düyməsi görünür:
   basılı saxla = səs yazır, burax = göndərilir, sola sürüşdür = ləğv.

   İSTİFADƏ:
     SexsiMesaj.ac({ uid: "...", ad: "...", onAc: function (ctx) { ... } })
     SexsiMesaj.bagla()

   JETON: users/{docId} sənədindən 'jetons' azalır, 30 günün bitmə vaxtı eyni transaksiyada
   users/{docId}.gizliMesaj.{hədəfUid} sahəsinə yazılır (ramka mağazası ilə eyni üsul).
   Bu fayl type="module" ilə yüklənməlidir:  <script type="module" src="js/oyun/sexsi-mesaj.js"></script>

   ÇAT KODU ÜÇÜN (chat.js):
     SexsiMesaj.param()              -> {gizli:false}  və ya  {gizli:true, to:"uid", ad:"Ad"}
     SexsiMesaj.gelen(uid, ad)       -> mənə gizli mesaj gələndə (qarşı tərəf cavab verə bilsin)
     SexsiMesaj.gizliSinif(gizliMi)  -> mesaj elementinə class ('sxm-gizli' və ya '')
     SexsiMesaj.masaDeyisdi()        -> seçimi sıfırlayır (alınmış 30 gün saxlanır)
     SexsiMesaj.icazeVarmi(uid)      -> bu oyunçuya gizli yaza bilərəmmi
     SexsiMesaj.aktivMi(uid)         -> bu oyunçu üçün 30 gün hələ bitməyib?
   Səs: window.CatGizliSes({data, sure, to, ad}) (chat.js-də) çağırılır.

   Qiyməti və günü dəyişmək üçün aşağıdakı CONFIG-ə bax. */
import { fsdb } from "../core/firebase.js";
import { cariOyuncu } from "./yardimci.js";
import { doc, getDoc, runTransaction, FieldPath } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const cari = cariOyuncu();

(function () {
  'use strict';

  var CONFIG = {
    qiymet: 1000,                         // şəxsi mesajın qiyməti (jeton)
    gun: 30,                              // neçə gün açıq qalır
    jetonSekil: 'images/bonus/coin.png',  // jeton ikonu
    basliq: 'Şəxsi mesaj',
    inputSelector: '#mesajInput',         // çatın yazı xanası
    smaySelector: '#smayBtn',             // smaylik düyməsi (mikrofon onun solunda durur)
    placeholderHami: 'Mesajı bura yaz',
    yetmirMesaj: 'Kifayət qədər jetonunuz yoxdur',
    xetaMesaj: 'Xəta baş verdi, yenidən cəhd et',
    sistemMesaj: 'Jeton sistemi tapılmadı',
    menUid: function () { return (cari && cari.docId) || 'me'; }  // saxlama açarı üçün
  };

  /* Referans pəncərənin şrifti Inter-dir. Yalnız bir dəfə yüklənir (Roboto-nun yüklənməsi kimi, Google Fonts-dan). */
  if (!document.getElementById('sxm-font')) {
    var fl = document.createElement('link');
    fl.id = 'sxm-font';
    fl.rel = 'stylesheet';
    fl.href = 'https://fonts.googleapis.com/css2?family=Inter:wght@500;700&display=swap';
    document.head.appendChild(fl);
  }

  /* Bütün ölçülər vw ilə verilib, ona görə bütün ekranlarda eyni nisbətdə görünür */
  var CSS =
    '.sxm-ov{position:fixed;inset:0;z-index:10010;background:rgba(0,0,14,.53);display:flex;align-items:center;justify-content:center;' +
      'font-family:Inter,Roboto,Arial,sans-serif;-webkit-tap-highlight-color:transparent;animation:sxmFade .15s ease-out}' +
    '.sxm-box{width:93.5vw;background:#fff;border-radius:5.3vw;overflow:hidden;animation:sxmIn .18s ease-out}' +
    '.sxm-head{display:flex;align-items:center;height:8.3vw;margin:3.4vw 3.5vw 0 3.7vw}' +
    '.sxm-em{font-size:4.7vw;line-height:1;margin-right:1vw}' +
    '.sxm-t{flex:1;font-weight:700;font-size:4.54vw;line-height:1;color:#282136;white-space:nowrap}' +
    '.sxm-x{width:8.3vw;height:8.3vw;border:0;border-radius:50%;background:#efecf7;padding:0;display:flex;align-items:center;justify-content:center;flex:none}' +
    '.sxm-x svg{width:3.8vw;height:3.8vw}' +
    '.sxm-body{margin:1.2vw 3.7vw 0;padding-bottom:2.95vw;font-weight:500;font-size:3.28vw;line-height:3.9vw;color:#5c5866}' +
    '.sxm-body img{width:4.4vw;height:auto;vertical-align:middle;margin:-.3vw .2vw 0}' +
    '.sxm-info{margin:0 3.7vw;padding-bottom:2.6vw;font-weight:700;font-size:3.28vw;line-height:3.9vw;color:#2e9d57}' +
    '.sxm-err{margin:0 3.7vw;padding-bottom:2.6vw;font-weight:700;font-size:3.4vw;line-height:4vw;color:#e8483a}' +
    '.sxm-foot{border-top:.19vw solid #e4e2ed;background:#f4f0ff;padding:3.3vw 3.5vw 3.3vw 3.7vw;display:flex;gap:2.4vw}' +
    '.sxm-foot button{height:10.2vw;border:0;border-radius:5.1vw;padding:0;display:flex;align-items:center;justify-content:center;' +
      'font-family:inherit;font-weight:700;font-size:4.06vw;line-height:1;white-space:nowrap}' +
    '.sxm-go{flex:1;background:#7b5bd6;color:#fff}' +
    '.sxm-go[disabled]{opacity:.6}' +
    '.sxm-go img{width:5.2vw;height:auto;margin-left:1.3vw}' +
    '.sxm-no{width:22.1vw;background:#e8e3fa;color:#5b4a8e}' +
    '@keyframes sxmFade{from{opacity:0}to{opacity:1}}' +
    '@keyframes sxmIn{from{transform:scale(.92);opacity:0}to{transform:none;opacity:1}}' +

    /* Yazı xanasının içindəki Hamı/Gizli seçimi */
    '.sxm-chip{flex:none;display:flex;align-items:center;height:6.6vw;border:0;border-radius:3.3vw;padding:0 2.4vw;margin:0 1.6vw 0 1.8vw;' +
      'font-family:Inter,Roboto,Arial,sans-serif;font-weight:700;font-size:3vw;line-height:1;white-space:nowrap;max-width:26vw;' +
      'background:#efecf7;color:#5b4a8e;-webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none}' +
    '.sxm-chip.priv{background:#7b5bd6;color:#fff}' +
    '.sxm-chip i{font-style:normal;font-size:2.4vw;margin-left:1.2vw}' +
    '.sxm-menuov{position:fixed;inset:0;z-index:10004;background:transparent}' +
    '.sxm-menu{position:fixed;z-index:10005;background:#fff;border-radius:3.5vw;box-shadow:0 1vw 4vw rgba(0,0,0,.32);padding:1.4vw 0;' +
      'min-width:38vw;max-width:70vw;font-family:Inter,Roboto,Arial,sans-serif;animation:sxmIn .12s ease-out}' +
    '.sxm-menu button{display:block;width:100%;height:9.4vw;border:0;background:none;padding:0 4.2vw;text-align:left;font-family:inherit;' +
      'font-weight:700;font-size:3.6vw;color:#282136;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.sxm-menu button.on{background:#f1ecff;color:#7b5bd6}' +

    /* Mikrofon düyməsi (smayliyin solunda) */
    '.sxm-mic{flex:none;width:6.6vw;height:6.6vw;border:0;border-radius:50%;background:#e9e9ec;color:#777;padding:0;margin:0 1.6vw 0 0;' +
      'display:flex;align-items:center;justify-content:center;touch-action:none;-webkit-user-select:none;user-select:none;' +
      '-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent}' +
    '.sxm-mic svg{width:3.8vw;height:3.8vw}' +
    '.sxm-mic.rec{background:#e8483a;color:#fff;transform:scale(1.25)}' +

    /* Gizli mesajın fonu - adi mesajlardan fərqlənsin deyə. Mesaj elementinə 'sxm-gizli' class-ı verilir */
    '.sxm-gizli{background:#efe6ff!important;border:.3vw solid #b9a3f0!important;border-radius:3vw!important;position:relative}' +
    '.sxm-gizli::before{content:"🔒 Gizli";display:block;font-size:2.8vw;font-weight:700;color:#7b5bd6;margin-bottom:.4vw}';
  var st = document.createElement('style');
  st.id = 'sxm-css';
  st.textContent = CSS;
  document.head.appendChild(st);

  var X_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="#584c70" stroke-width="1.7" stroke-linecap="round"><path d="M3.5 3.5l17 17M20.5 3.5l-17 17"/></svg>';
  var MIC_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/></svg>';
  var ov = null;

  /* ---- Alınmış (ödənilmiş) günlər: {uid: bitmeMs} ---- */
  var alinmis = {};
  var GUN_MS = 24 * 60 * 60 * 1000;

  function saxlamaAcar() { return 'sxm_alinmis_' + CONFIG.menUid(); }

  function alinmisOxu() {
    try {
      var j = localStorage.getItem(saxlamaAcar());
      if (j) {
        var o = JSON.parse(j);
        if (o && typeof o === 'object') {
          Object.keys(o).forEach(function (k) { if (!alinmis[k] || alinmis[k] < o[k]) alinmis[k] = o[k]; });
        }
      }
    } catch (e) {}
  }

  function alinmisYaz(uid) {
    try { localStorage.setItem(saxlamaAcar(), JSON.stringify(alinmis)); } catch (e) {}
    try {
      if (window.SexsiMesajDB && typeof window.SexsiMesajDB.yaz === 'function') window.SexsiMesajDB.yaz(uid, alinmis[uid]);
    } catch (e) {}
  }

  function aktivMi(uid) {
    return !!(uid && alinmis[uid] && alinmis[uid] > Date.now());
  }

  function qalanGun(uid) {
    if (!aktivMi(uid)) return 0;
    return Math.max(1, Math.ceil((alinmis[uid] - Date.now()) / GUN_MS));
  }

  /* ---- Jeton ödənişi: users/{docId}.jetons azalır + gizliMesaj.{uid} bitmə vaxtı yazılır (bir transaksiya) ---- */
  function odenis(uid) {
    if (!cari || !cari.docId) return Promise.resolve({ ok: false, sebeb: 'sistem' });
    var ref = doc(fsdb, 'users', cari.docId);
    return runTransaction(fsdb, async function (tx) {
      var d = (await tx.get(ref)).data() || {};
      var ja = ('jetons' in d) ? 'jetons' : (('jeton' in d) ? 'jeton' : 'jetons');
      var var_ = Number(d[ja]) || 0;
      if (var_ < CONFIG.qiymet) return 'az';
      var args = [ref, ja, var_ - CONFIG.qiymet];
      if (uid) args.push(new FieldPath('gizliMesaj', String(uid)), Date.now() + CONFIG.gun * GUN_MS);
      tx.update.apply(tx, args);
      return 'ok';
    }).then(function (r) {
      return r === 'ok' ? { ok: true } : { ok: false, sebeb: 'az' };
    }).catch(function () { return { ok: false, sebeb: 'xeta' }; });
  }

  /* ---- Gizli çat rejimi ---- */
  var icazeli = {};   // bu masada gizli yaza biləcəyim oyunçular {uid: ad}
  var aktiv = null;   // hazırda seçilmiş gizli hədəf {uid, ad}; null = Hamı
  var chip = null, mic = null, menuOv = null, menu = null;

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; });
  }

  function inp() { return document.querySelector(CONFIG.inputSelector); }

  function placeholder() {
    var i = inp();
    if (!i) return;
    i.placeholder = aktiv ? (aktiv.ad + ' adlı oyunçuya gizli yaz') : CONFIG.placeholderHami;
  }

  function menuBagla() {
    if (menu) { menu.remove(); menu = null; }
    if (menuOv) { menuOv.remove(); menuOv = null; }
  }

  function menuAc() {
    if (!chip) return;
    menuBagla();
    var r = chip.getBoundingClientRect();
    menuOv = document.createElement('div');
    menuOv.className = 'sxm-menuov';
    menu = document.createElement('div');
    menu.className = 'sxm-menu';
    var h = '<button data-m="hami" class="' + (aktiv ? '' : 'on') + '">🌐 Hamı</button>';
    Object.keys(icazeli).forEach(function (uid) {
      h += '<button data-m="' + esc(uid) + '" class="' + (aktiv && aktiv.uid === uid ? 'on' : '') + '">🔒 ' + esc(icazeli[uid]) + '</button>';
    });
    menu.innerHTML = h;
    document.body.appendChild(menuOv);
    document.body.appendChild(menu);
    menu.style.left = Math.max(2, r.left) + 'px';
    menu.style.bottom = (window.innerHeight - r.top + 6) + 'px';
    menuOv.onclick = menuBagla;
    Array.prototype.forEach.call(menu.querySelectorAll('button'), function (b) {
      b.onclick = function () {
        var m = b.getAttribute('data-m');
        aktiv = (m === 'hami') ? null : { uid: m, ad: icazeli[m] };
        menuBagla();
        uiGuncelle();
      };
    });
  }

  /* Yazı xanasının içinə: solda Hamı/Gizli seçimi, sağda (smayliyin solunda) mikrofon */
  function uiGuncelle() {
    var i = inp();
    if (!i) return;
    var var_ = Object.keys(icazeli).length > 0;
    if (!var_) {
      sesDayan(true);
      if (chip) { chip.remove(); chip = null; }
      if (mic) { mic.remove(); mic = null; }
      menuBagla();
      placeholder();
      return;
    }
    if (!chip || !chip.isConnected) {
      chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'sxm-chip';
      chip.onclick = function () { if (menu) menuBagla(); else menuAc(); };
      i.parentNode.insertBefore(chip, i);
    }
    chip.className = 'sxm-chip' + (aktiv ? ' priv' : '');
    chip.innerHTML = (aktiv ? '🔒 Gizli' : '🌐 Hamı') + '<i>▼</i>';

    if (aktiv) {
      if (!mic || !mic.isConnected) {
        mic = document.createElement('button');
        mic.type = 'button';
        mic.className = 'sxm-mic';
        mic.setAttribute('aria-label', 'Səs yaz');
        mic.innerHTML = MIC_SVG;
        var say = document.querySelector(CONFIG.smaySelector);
        if (say && say.parentNode) say.parentNode.insertBefore(mic, say);
        else i.parentNode.insertBefore(mic, i.nextSibling);
        micBagla();
      }
    } else {
      sesDayan(true);
      if (mic) { mic.remove(); mic = null; }
    }
    placeholder();
  }

  /* ---- Səs yazısı (WhatsApp kimi): 🎤 basılı saxla = yazır, burax = göndərilir, sola sürüşdür = ləğv ---- */
  var SES_MAX = 30;   // maksimum saniyə
  var rec = null, recStream = null, recChunks = [], recT0 = 0, recTimer = null, recLegv = false, recToken = 0, recX0 = 0;

  function sesGoster() {
    var i = inp();
    if (!i) return;
    var s = Math.floor((Date.now() - recT0) / 1000);
    i.placeholder = recLegv ? '✖ Ləğv edilir' : '🔴 ' + Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2) + '   ← sola sürüşdür = ləğv';
  }

  function sesDayan(legv) {
    recToken++;   // hələ mikrofon icazəsi gözlənilirsə, onu da ləğv edir
    recLegv = !!legv;
    if (recTimer) { clearInterval(recTimer); recTimer = null; }
    if (rec && rec.state !== 'inactive') { try { rec.stop(); } catch (e) {} }
  }

  function sesBasla(x) {
    if (!aktiv || rec) return;
    if (!navigator.mediaDevices || !window.MediaRecorder) { alert('Bu cihazda səs yazmaq dəstəklənmir'); return; }
    var tok = ++recToken;
    recX0 = x; recLegv = false;
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (s) {
      if (tok !== recToken) { s.getTracks().forEach(function (t) { t.stop(); }); return; }   // basılı saxlamadan əvvəl buraxıldı
      recStream = s; recChunks = [];
      var mt = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].filter(function (m) { return MediaRecorder.isTypeSupported(m); })[0];
      var r = mt ? new MediaRecorder(s, { mimeType: mt, audioBitsPerSecond: 24000 }) : new MediaRecorder(s);
      rec = r;
      var kime = { uid: aktiv.uid, ad: aktiv.ad };
      r.ondataavailable = function (e) { if (e.data && e.data.size) recChunks.push(e.data); };
      r.onstop = function () {
        var sure = Math.round((Date.now() - recT0) / 1000);
        s.getTracks().forEach(function (t) { t.stop(); });
        rec = null; recStream = null;
        if (mic) mic.classList.remove('rec');
        placeholder();
        if (recLegv || sure < 1 || !recChunks.length) return;
        var fr = new FileReader();
        fr.onload = function () {
          if (typeof window.CatGizliSes === 'function') window.CatGizliSes({ data: fr.result, sure: sure, to: kime.uid, ad: kime.ad });
        };
        fr.readAsDataURL(new Blob(recChunks, { type: r.mimeType || mt || 'audio/webm' }));
      };
      r.start();
      recT0 = Date.now();
      if (mic) mic.classList.add('rec');
      sesGoster();
      recTimer = setInterval(function () {
        sesGoster();
        if ((Date.now() - recT0) / 1000 >= SES_MAX) sesDayan(false);
      }, 250);
    }).catch(function () { alert('Mikrofona icazə verilməyib'); });
  }

  function micBagla() {
    var m = mic;
    if (!m) return;
    m.oncontextmenu = function (e) { e.preventDefault(); };
    m.onpointerdown = function (e) {
      e.preventDefault();
      try { m.setPointerCapture(e.pointerId); } catch (x) {}
      sesBasla(e.clientX);
    };
    m.onpointermove = function (e) {
      if (!rec) return;
      var l = (recX0 - e.clientX) > window.innerWidth * 0.2;
      if (l !== recLegv) { recLegv = l; sesGoster(); }
    };
    m.onpointerup = function () { sesDayan(recLegv); };
    m.onpointercancel = function () { sesDayan(true); };
  }

  function baslat(ctx) {
    if (!ctx || !ctx.uid) return;
    icazeli[ctx.uid] = ctx.ad || 'Oyunçu';
    aktiv = { uid: ctx.uid, ad: icazeli[ctx.uid] };
    uiGuncelle();
  }

  function bagla() {
    if (ov) { ov.remove(); ov = null; }
  }

  function ac(opt) {
    opt = opt || {};
    bagla();
    alinmisOxu();
    var ctx = { uid: opt.uid || null, ad: opt.ad || '', qiymet: CONFIG.qiymet, gun: CONFIG.gun };
    var coin = '<img src="' + CONFIG.jetonSekil + '" alt="" draggable="false">';
    var artiqAktiv = aktivMi(ctx.uid);
    ov = document.createElement('div');
    ov.className = 'sxm-ov';
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-modal', 'true');
    ov.innerHTML =
      '<div class="sxm-box">' +
        '<div class="sxm-head">' +
          '<span class="sxm-em">💌</span>' +
          '<div class="sxm-t">' + CONFIG.basliq + '</div>' +
          '<button class="sxm-x" aria-label="Bağla">' + X_SVG + '</button>' +
        '</div>' +
        '<div class="sxm-body">Masada istədiyin oyunçuya şəxsi yaz - mesajı yalnız siz ikiniz görürsünüz. ' +
          CONFIG.qiymet + ' ' + coin + ' / ' + CONFIG.gun + ' gün. Ümumi çata adi mesaj düyməsi ilə yazılır.</div>' +
        (artiqAktiv ? '<div class="sxm-info">Bu oyunçu üçün aktivdir: ' + qalanGun(ctx.uid) + ' gün qalıb. Pul çıxılmayacaq.</div>' : '') +
        '<div class="sxm-err" style="display:none"></div>' +
        '<div class="sxm-foot">' +
          '<button class="sxm-go">' + (artiqAktiv ? 'Aç' : 'Aç · ' + CONFIG.qiymet + coin) + '</button>' +
          '<button class="sxm-no">Ləğv et</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(ov);
    var cari = ov;   // pəncərə bağlanıb yenisi açılarsa köhnə cavab qarışmasın
    var goBtn = ov.querySelector('.sxm-go');
    var errEl = ov.querySelector('.sxm-err');
    var mesgul = false;

    function xeta(t) {
      errEl.textContent = t;
      errEl.style.display = 'block';
    }
    function bitir() {
      bagla();
      baslat(ctx);   // yazı xanasında Hamı/Gizli seçimi və mikrofon çıxır, gizli seçilir
      if (typeof opt.onAc === 'function') opt.onAc(ctx);
    }

    ov.addEventListener('click', function (e) { if (e.target === ov && !mesgul) bagla(); });
    ov.querySelector('.sxm-x').onclick = function () { if (!mesgul) bagla(); };
    ov.querySelector('.sxm-no').onclick = function () { if (!mesgul) bagla(); };
    goBtn.onclick = function () {
      if (mesgul) return;
      if (!ctx.uid) return;
      errEl.style.display = 'none';
      if (aktivMi(ctx.uid)) { bitir(); return; }   // 30 gün bitməyib, pul çıxmır
      mesgul = true;
      goBtn.disabled = true;
      odenis(ctx.uid).then(function (n) {
        if (ov !== cari) return;   // pəncərə artıq yoxdur
        mesgul = false;
        goBtn.disabled = false;
        if (!n.ok) {
          xeta(n.sebeb === 'az' ? CONFIG.yetmirMesaj : (n.sebeb === 'sistem' ? CONFIG.sistemMesaj : CONFIG.xetaMesaj));
          return;
        }
        alinmis[ctx.uid] = Date.now() + CONFIG.gun * GUN_MS;
        alinmisYaz(ctx.uid);
        bitir();
      });
    };
  }

  alinmisOxu();
  /* Alınmış günləri bazadan bir dəfə oxuyur (cihaz dəyişəndə də qalsın), dinləmir - kvota yeməsin */
  if (cari && cari.docId) {
    getDoc(doc(fsdb, 'users', cari.docId)).then(function (sn) {
      var g = (sn.data() || {}).gizliMesaj;
      if (g && window.SexsiMesaj) window.SexsiMesaj.alinmisYukle(g);
    }).catch(function () {});
  }

  window.SexsiMesaj = {
    ac: ac,
    bagla: bagla,
    CONFIG: CONFIG,

    /* Göndərərkən: {gizli:false} və ya {gizli:true, to:"uid", ad:"Ad"} */
    param: function () {
      return aktiv ? { gizli: true, to: aktiv.uid, ad: aktiv.ad } : { gizli: false };
    },
    /* Mənə gizli mesaj gələndə: qarşı tərəf rejimi almasa belə, cavab verə bilər */
    gelen: function (uid, ad) {
      if (!uid) return;
      icazeli[uid] = ad || icazeli[uid] || 'Oyunçu';
      uiGuncelle();
    },
    /* Mesaj elementinə əlavə etmək üçün class */
    gizliSinif: function (gizliMi) { return gizliMi ? 'sxm-gizli' : ''; },
    icazeVarmi: function (uid) { return !!icazeli[uid]; },
    /* Bu oyunçu üçün 30 günlük müddət hələ bitməyib? */
    aktivMi: function (uid) { alinmisOxu(); return aktivMi(uid); },
    /* Firebase-dən oxunan alınmış günləri bura ver: {uid: bitmeMs} */
    alinmisYukle: function (obj) {
      if (!obj || typeof obj !== 'object') return;
      Object.keys(obj).forEach(function (k) {
        var v = Number(obj[k]);
        if (v && (!alinmis[k] || alinmis[k] < v)) alinmis[k] = v;
      });
      try { localStorage.setItem(saxlamaAcar(), JSON.stringify(alinmis)); } catch (e) {}
    },
    /* Masa dəyişəndə seçim sıfırlanır; ödənilmiş 30 gün saxlanır, yenidən "Aç" pulsuz açır (müddət bitməyibsə) */
    masaDeyisdi: function () {
      icazeli = {}; aktiv = null;
      uiGuncelle();
    }
  };
})();
