/* sexsi-mesaj.js - Gizli (şəxsi) mesaj rejimi + çatın yazı xanasında Hamı/Gizli seçimi + səs yazısı

   Yazı xanasının yanında HƏMİŞƏ "🌐 Hamı ▾" seçimi görünür.
   - Rejim ALINMAYIBSA: seçimdə "🔒 Gizli" çıxır, basanda "Aç" pəncərəsi açılır.
     "Aç" basılanda balansdan 1000 jeton çıxılır və rejim 30 gün aktiv olur (users/{docId}.gizliBitme).
     Jeton çatmırsa "Kifayət qədər jetonunuz yoxdur" yazılır.
   - Rejim ALINIBSA (30 gün ərzində): seçimdə "🔒 Gizli" seçirsən, sonra çatda oyunçunun adına toxunursan
     (və ya onun profil kartındakı gizli mesaj düyməsinə basırsan) və mesaj ona gizli gedir.
     Hədəf seçilməyibsə göndərmə dayandırılır, mesaj ümumi çata getmir.
   Gizli seçiləndə smayliyin solunda 🎤 çıxır: basılı saxla = səs yazır, burax = göndərilir, sola sürüşdür = ləğv.
   Bu fayl type="module" ilə yüklənməlidir.

   İSTİFADƏ:
     SexsiMesaj.ac({ uid: "...", ad: "...", onAc: function (ctx) { ... } })   // profil kartındakı düymə
     SexsiMesaj.sec(uid, ad)         // çatda ada toxunanda: rejim varsa seçir, yoxsa "Aç" pəncərəsi
     SexsiMesaj.oyuncu(uid, ad)      // masadakı oyunçunu siyahıya əlavə et (seçimdə görünsün)
     SexsiMesaj.bagla()

   ÇAT KODU ÜÇÜN (chat.js):
     SexsiMesaj.param()              -> {gizli:false}  və ya  {gizli:true, to:"uid", ad:"Ad"}
     SexsiMesaj.gelen(uid, ad)       -> mənə gizli mesaj gələndə (rejimi almasam da cavab verə bilim)
     SexsiMesaj.gizliSinif(gizliMi)  -> mesaj elementinə class ('sxm-gizli' və ya '')
     SexsiMesaj.masaDeyisdi()        -> masadakı oyunçu siyahısını və seçimi sıfırlayır (30 gün saxlanır)
     SexsiMesaj.aktivMi()            -> 30 günlük rejim hələ bitməyib?
   Səs: window.CatGizliSes({data, sure, to, ad}) (chat.js-də) çağırılır.

   Qiyməti və günü dəyişmək üçün aşağıdakı CONFIG-ə bax. */
import { fsdb } from "../core/firebase.js";
import { cariOyuncu } from "./yardimci.js";
import { doc, getDoc, runTransaction } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const cari = cariOyuncu();

(function () {
  'use strict';
  if (window.SexsiMesaj) return;   // fayl 2 dəfə yüklənibsə (başqa fayldan import + oyun.html), ikinci nüsxə işləməsin

  var CONFIG = {
    qiymet: 1000,                         // şəxsi mesajın qiyməti (jeton)
    gun: 30,                              // neçə gün açıq qalır
    jetonSekil: 'images/bonus/coin.png',  // jeton ikonu
    basliq: 'Şəxsi mesaj',
    inputSelector: '#mesajInput',         // çatın yazı xanası
    smaySelector: '#smayBtn',             // smaylik düyməsi (mikrofon onun solunda durur)
    placeholderHami: 'Mesajı bura yaz',
    placeholderGizli: 'Gizli: çatda oyunçunun adına toxun',
    gonderSelector: '#gonderBtn',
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
    '.sxm-sep{padding:1.6vw 4.2vw .6vw;font-weight:700;font-size:2.8vw;color:#7b5bd6;white-space:nowrap;border-top:.2vw solid #eee;margin-top:.8vw}' +
    '.sxm-menu button.hint{height:auto;padding:2vw 4.2vw;white-space:normal;font-weight:500;font-size:3vw;color:#999}' +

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

  /* ---- Rejimin bitmə vaxtı (ms). 0 = alınmayıb ---- */
  var bitme = 0;
  var GUN_MS = 24 * 60 * 60 * 1000;

  function saxlamaAcar() { return 'sxm_bitme_' + CONFIG.menUid(); }

  function alinmisOxu() {
    try {
      var n = Number(localStorage.getItem(saxlamaAcar()));
      if (n > bitme) bitme = n;
    } catch (e) {}
  }

  function alinmisYaz() {
    try { localStorage.setItem(saxlamaAcar(), String(bitme)); } catch (e) {}
  }

  function aktivMi() { return bitme > Date.now(); }

  /* ---- Jeton ödənişi: users/{docId}.jetons azalır + gizliBitme yazılır (bir transaksiya) ---- */
  function odenis() {
    if (!cari || !cari.docId) return Promise.resolve({ ok: false, sebeb: 'sistem' });
    var ref = doc(fsdb, 'users', cari.docId);
    return runTransaction(fsdb, async function (tx) {
      var d = (await tx.get(ref)).data() || {};
      var indi = Date.now();
      if (Number(d.gizliBitme) > indi) return { s: 'var', b: Number(d.gizliBitme) };   // başqa cihazdan artıq alınıb
      var ja = ('jetons' in d) ? 'jetons' : (('jeton' in d) ? 'jeton' : 'jetons');
      var var_ = Number(d[ja]) || 0;
      if (var_ < CONFIG.qiymet) return { s: 'az' };
      var yeni = indi + CONFIG.gun * GUN_MS;
      var up = {};
      up[ja] = var_ - CONFIG.qiymet;
      up.gizliBitme = yeni;
      tx.update(ref, up);
      return { s: 'ok', b: yeni };
    }).then(function (r) {
      return r.s === 'az' ? { ok: false, sebeb: 'az' } : { ok: true, b: r.b };
    }).catch(function () { return { ok: false, sebeb: 'xeta' }; });
  }

  /* ---- Gizli çat rejimi ---- */
  var icazeli = {};   // bu masada tanıdığım oyunçular {uid: ad}
  var cavab = {};     // mənə gizli yazanlar {uid: true} - rejimi almasam da cavab verə bilərəm
  var aktiv = null;   // hazırda seçilmiş gizli hədəf {uid, ad}; null = hədəf yoxdur
  var gizliSec = false;   // menyuda "Gizli" seçilib (hədəf çatda ada toxunanda seçilir)
  var chip = null, mic = null, menuOv = null, menu = null;

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; });
  }

  function inp() { return document.querySelector(CONFIG.inputSelector); }

  function placeholder() {
    var i = inp();
    if (!i) return;
    i.placeholder = aktiv ? (aktiv.ad + ' adlı oyunçuya gizli yaz') : (gizliSec ? CONFIG.placeholderGizli : CONFIG.placeholderHami);
  }

  function menuBagla() {
    if (menu) { menu.remove(); menu = null; }
    if (menuOv) { menuOv.remove(); menuOv = null; }
  }

  /* Seçim: yalnız "Hamı" və "Gizli". Gizli seçiləndə hədəf çatda ada və ya profil kartındakı gizli mesaj düyməsi ilə seçilir */
  function menuAc() {
    if (!chip) return;
    menuBagla();
    var r = chip.getBoundingClientRect();
    var gizliAktiv = !!(gizliSec || aktiv);
    menuOv = document.createElement('div');
    menuOv.className = 'sxm-menuov';
    menu = document.createElement('div');
    menu.className = 'sxm-menu';
    menu.innerHTML =
      '<button data-m="hami" class="' + (gizliAktiv ? '' : 'on') + '">🌐 Hamı</button>' +
      '<button data-m="gizli" class="' + (gizliAktiv ? 'on' : '') + '">🔒 Gizli</button>';
    document.body.appendChild(menuOv);
    document.body.appendChild(menu);
    menu.style.left = Math.max(2, r.left) + 'px';
    menu.style.bottom = (window.innerHeight - r.top + 6) + 'px';
    menuOv.onclick = menuBagla;
    Array.prototype.forEach.call(menu.querySelectorAll('button'), function (b) {
      b.onclick = function () {
        var m = b.getAttribute('data-m');
        menuBagla();
        alinmisOxu();
        if (m === 'hami') { gizliSec = false; aktiv = null; uiGuncelle(); return; }
        if (!aktivMi()) { ac({}); return; }   // rejim alınmayıb: "Aç" pəncərəsi
        gizliSec = true;
        uiGuncelle();
      };
    });
  }

  /* Yazı xanasının içinə: solda Hamı/Gizli seçimi (həmişə), sağda (smayliyin solunda) mikrofon (gizli seçiləndə) */
  function uiGuncelle() {
    var i = inp();
    if (!i) return;
    if (!aktivMi()) {   // müddət bitib
      if (aktiv && !cavab[aktiv.uid]) aktiv = null;
      if (!aktiv) gizliSec = false;
    }
    Array.prototype.forEach.call(document.querySelectorAll('.sxm-chip'), function (c) { if (c !== chip) c.remove(); });   // artıq qalmış təkrar seçimləri təmizlə
    if (!chip || !chip.isConnected) {
      chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'sxm-chip';
      chip.onclick = function () { if (menu) menuBagla(); else menuAc(); };
      i.parentNode.insertBefore(chip, i);
    }
    chip.className = 'sxm-chip' + ((aktiv || gizliSec) ? ' priv' : '');
    chip.innerHTML = ((aktiv || gizliSec) ? '🔒 Gizli' : '🌐 Hamı') + '<i>▼</i>';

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
    gizliSec = true;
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

    /* Rejim artıq alınıbsa: dialoq yoxdur, pul çıxmır */
    if (aktivMi()) {
      if (ctx.uid) {
        baslat(ctx);
        if (typeof opt.onAc === 'function') opt.onAc(ctx);
      } else {
        gizliSec = true;
        uiGuncelle();
      }
      return;
    }

    var coin = '<img src="' + CONFIG.jetonSekil + '" alt="" draggable="false">';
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
        '<div class="sxm-err" style="display:none"></div>' +
        '<div class="sxm-foot">' +
          '<button class="sxm-go">Aç · ' + CONFIG.qiymet + coin + '</button>' +
          '<button class="sxm-no">Ləğv et</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(ov);
    var cari_ov = ov;   // pəncərə bağlanıb yenisi açılarsa köhnə cavab qarışmasın
    var goBtn = ov.querySelector('.sxm-go');
    var errEl = ov.querySelector('.sxm-err');
    var mesgul = false;

    function xeta(t) {
      errEl.textContent = t;
      errEl.style.display = 'block';
    }
    function bitir() {
      bagla();
      if (ctx.uid) baslat(ctx);   // oyunçu seçilib: Gizli seçilir, mikrofon çıxır
      else { gizliSec = true; uiGuncelle(); }   // oyunçu seçilməyib: Gizli rejimi açılır, hədəf çatda ada toxunanda seçilir
      if (typeof opt.onAc === 'function') opt.onAc(ctx);
    }

    ov.addEventListener('click', function (e) { if (e.target === ov && !mesgul) bagla(); });
    ov.querySelector('.sxm-x').onclick = function () { if (!mesgul) bagla(); };
    ov.querySelector('.sxm-no').onclick = function () { if (!mesgul) bagla(); };
    goBtn.onclick = function () {
      if (mesgul) return;
      errEl.style.display = 'none';
      mesgul = true;
      goBtn.disabled = true;
      odenis().then(function (n) {
        if (n.ok) { bitme = n.b; alinmisYaz(); }   // pul çıxıbsa müddət mütləq yadda qalsın
        if (ov !== cari_ov) return;   // pəncərə artıq yoxdur
        mesgul = false;
        goBtn.disabled = false;
        if (!n.ok) {
          xeta(n.sebeb === 'az' ? CONFIG.yetmirMesaj : (n.sebeb === 'sistem' ? CONFIG.sistemMesaj : CONFIG.xetaMesaj));
          return;
        }
        bitir();
      });
    };
  }

  alinmisOxu();
  /* Rejimin bitmə vaxtını bazadan bir dəfə oxuyur (cihaz dəyişəndə də qalsın), dinləmir - kvota yeməsin */
  if (cari && cari.docId) {
    getDoc(doc(fsdb, 'users', cari.docId)).then(function (sn) {
      var g = Number((sn.data() || {}).gizliBitme);
      if (g > bitme) { bitme = g; alinmisYaz(); }
    }).catch(function () {});
  }
  uiGuncelle();   // seçim yazı xanasının yanında həmişə görünsün

  window.SexsiMesaj = {
    ac: ac,
    bagla: bagla,
    CONFIG: CONFIG,

    /* Göndərərkən: {gizli:false} və ya {gizli:true, to:"uid", ad:"Ad"} */
    param: function () {
      if (aktiv && !aktivMi() && !cavab[aktiv.uid]) { aktiv = null; uiGuncelle(); }
      return aktiv ? { gizli: true, to: aktiv.uid, ad: aktiv.ad } : { gizli: false };
    },
    /* Masadakı oyunçunu siyahıya əlavə et (seçimdə görünsün) */
    oyuncu: function (uid, ad) {
      if (!uid) return;
      icazeli[uid] = ad || icazeli[uid] || 'Oyunçu';
    },
    /* Çatda ada toxunanda çağır. "Gizli" seçilibsə həmin oyunçu hədəf olur və true qaytarır.
       Gizli seçilməyibsə heç nə etmir və false qaytarır (chat.js öz adi işini görsün). */
    sec: function (uid, ad) {
      if (!uid || !gizliSec) return false;
      alinmisOxu();
      if (!aktivMi() && !cavab[uid]) return false;
      icazeli[uid] = ad || icazeli[uid] || 'Oyunçu';
      aktiv = { uid: uid, ad: icazeli[uid] };
      uiGuncelle();
      return true;
    },
    /* Gizli rejimdədirmi (hədəf seçilməsə də) */
    gizliRejim: function () { return !!(gizliSec || aktiv); },
    /* Mənə gizli mesaj gələndə: rejimi almasam belə, cavab verə bilərəm */
    gelen: function (uid, ad) {
      if (!uid) return;
      icazeli[uid] = ad || icazeli[uid] || 'Oyunçu';
      cavab[uid] = true;
      uiGuncelle();
    },
    /* Mesaj elementinə əlavə etmək üçün class */
    gizliSinif: function (gizliMi) { return gizliMi ? 'sxm-gizli' : ''; },
    icazeVarmi: function (uid) { alinmisOxu(); return aktivMi() || !!cavab[uid]; },
    /* 30 günlük rejim hələ bitməyib? */
    aktivMi: function () { alinmisOxu(); return aktivMi(); },
    /* Firebase-dən oxunan bitmə vaxtını bura ver (ms) */
    alinmisYukle: function (n) {
      n = Number(n);
      if (n > bitme) { bitme = n; alinmisYaz(); }
    },
    /* Masa dəyişəndə oyunçu siyahısı və seçim sıfırlanır; ödənilmiş 30 gün qalır, Hamı/Gizli seçimi yerində durur */
    masaDeyisdi: function () {
      icazeli = {}; cavab = {}; aktiv = null; gizliSec = false;
      uiGuncelle();
    }
  };

  /* Gizli seçilib amma hədəf seçilməyibsə mesaj ümumi çata GETMƏSİN: göndərməni dayandır */
  function uyari() {
    var i = inp();
    if (!i) return;
    i.placeholder = 'Əvvəl çatda oyunçunun adına toxun';
    setTimeout(placeholder, 2200);
  }
  function blokla(e) {
    if (!gizliSec || aktiv) return;
    var t = e.target;
    var gonder = t && t.closest && t.closest(CONFIG.gonderSelector);
    var enter = e.type === 'keydown' && e.key === 'Enter' && t && t.matches && t.matches(CONFIG.inputSelector);
    if (!gonder && !enter) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.type === 'click' || enter) uyari();
  }
  ['click', 'pointerdown', 'mousedown', 'touchstart', 'keydown'].forEach(function (n) {
    document.addEventListener(n, blokla, true);
  });
})();
