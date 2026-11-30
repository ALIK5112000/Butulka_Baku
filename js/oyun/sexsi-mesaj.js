/* sexsi-mesaj.js - "Şəxsi mesaj" pəncərəsi + çatda Hamı/Gizli rejimi
   Profil kartındakı gizli mesaj düyməsinə basanda açılır. "Aç" basılanda çatın yazı yerinin üstündə
   "🌐 Hamı" və "🔒 Ad" seçimi çıxır. Gizli seçiləndə mesajı yalnız həmin oyunçu görür.

   İSTİFADƏ:
     SexsiMesaj.ac({ uid: "...", ad: "...", onAc: function (ctx) { ... } })
     SexsiMesaj.bagla()

   ÇAT KODU ÜÇÜN (chat.js):
     SexsiMesaj.param()              -> {gizli:false}  və ya  {gizli:true, to:"uid"}   (göndərəndə)
     SexsiMesaj.gelen(uid, ad)       -> mənə gizli mesaj gələndə çağır (qarşı tərəf cavab verə bilsin)
     SexsiMesaj.gizliSinif(gizliMi)  -> mesaj elementinə əlavə ediləcək class ('sxm-gizli' və ya '')
     SexsiMesaj.masaDeyisdi()        -> masa dəyişəndə çağır (icazələr sıfırlanır)
     SexsiMesaj.icazeVarmi(uid)      -> bu oyunçuya gizli yaza bilərəmmi

   Qiyməti və günü dəyişmək üçün aşağıdakı CONFIG-ə bax. */
(function () {
  'use strict';

  var CONFIG = {
    qiymet: 1000,                         // şəxsi mesajın qiyməti (jeton)
    gun: 30,                              // neçə gün açıq qalır
    jetonSekil: 'images/bonus/coin.png',  // jeton ikonu
    basliq: 'Şəxsi mesaj',
    inputSelector: '#mesajInput',          // çatın yazı xanasının selektoru (özününkünə uyğunlaşdır)
    placeholderHami: 'Mesajı bura yaz'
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
    '.sxm-foot{border-top:.19vw solid #e4e2ed;background:#f4f0ff;padding:3.3vw 3.5vw 3.3vw 3.7vw;display:flex;gap:2.4vw}' +
    '.sxm-foot button{height:10.2vw;border:0;border-radius:5.1vw;padding:0;display:flex;align-items:center;justify-content:center;' +
      'font-family:inherit;font-weight:700;font-size:4.06vw;line-height:1;white-space:nowrap}' +
    '.sxm-go{flex:1;background:#7b5bd6;color:#fff}' +
    '.sxm-go img{width:5.2vw;height:auto;margin-left:1.3vw}' +
    '.sxm-no{width:22.1vw;background:#e8e3fa;color:#5b4a8e}' +
    '@keyframes sxmFade{from{opacity:0}to{opacity:1}}' +
    '@keyframes sxmIn{from{transform:scale(.92);opacity:0}to{transform:none;opacity:1}}' +

    /* Hamı / Gizli seçim paneli (çatın yazı xanasının üstündə) */
    '.sxm-bar{display:flex;gap:2vw;padding:2vw 3vw;background:#fff;border-top:.19vw solid #e4e2ed;' +
      'font-family:Inter,Roboto,Arial,sans-serif;overflow-x:auto;-webkit-tap-highlight-color:transparent}' +
    '.sxm-bar button{flex:none;height:8vw;border:0;border-radius:4vw;padding:0 3.5vw;font-family:inherit;' +
      'font-weight:700;font-size:3.6vw;background:#efecf7;color:#5b4a8e;white-space:nowrap}' +
    '.sxm-bar button.on{background:#7b5bd6;color:#fff}' +
    '.sxm-bar .sxm-mic{margin-left:auto;background:#7b5bd6;color:#fff;touch-action:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}' +
    '.sxm-bar .sxm-mic.rec{background:#e8483a}' +

    /* Gizli mesajın fonu - adi mesajlardan fərqlənsin deyə. Mesaj elementinə 'sxm-gizli' class-ı verilir */
    '.sxm-gizli{background:#efe6ff!important;border:.3vw solid #b9a3f0!important;border-radius:3vw!important;position:relative}' +
    '.sxm-gizli::before{content:"🔒 Gizli";display:block;font-size:2.8vw;font-weight:700;color:#7b5bd6;margin-bottom:.4vw}';
  var st = document.createElement('style');
  st.id = 'sxm-css';
  st.textContent = CSS;
  document.head.appendChild(st);

  var X_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="#584c70" stroke-width="1.7" stroke-linecap="round"><path d="M3.5 3.5l17 17M20.5 3.5l-17 17"/></svg>';
  var ov = null;

  /* ---- Gizli çat rejimi ---- */
  var icazeli = {};   // bu masada gizli yaza biləcəyim oyunçular {uid: ad}
  var aktiv = null;   // hazırda seçilmiş gizli hədəf {uid, ad}; null = Hamı
  var bar = null;

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; });
  }

  function inp() { return document.querySelector(CONFIG.inputSelector); }

  function placeholder() {
    var i = inp();
    if (i) i.placeholder = aktiv ? (aktiv.ad + ' adlı oyunçuya gizli yaz') : CONFIG.placeholderHami;
  }

  function renderBar() {
    if (!bar) {
      bar = document.createElement('div');
      bar.className = 'sxm-bar';
      var i = inp();
      var host = i && (i.parentElement || i);
      if (host && host.parentNode) host.parentNode.insertBefore(bar, host);
      else {
        bar.style.cssText += ';position:fixed;left:0;right:0;bottom:18vw;z-index:10000';
        document.body.appendChild(bar);
      }
    }
    var h = '<button data-m="hami" class="' + (aktiv ? '' : 'on') + '">🌐 Hamı</button>';
    Object.keys(icazeli).forEach(function (uid) {
      h += '<button data-m="' + esc(uid) + '" class="' + (aktiv && aktiv.uid === uid ? 'on' : '') + '">🔒 ' + esc(icazeli[uid]) + '</button>';
    });
    if (aktiv) h += '<button class="sxm-mic" aria-label="Səs yaz">🎤 Səs</button>';
    bar.innerHTML = h;
    Array.prototype.forEach.call(bar.querySelectorAll('button[data-m]'), function (b) {
      b.onclick = function () {
        var m = b.getAttribute('data-m');
        aktiv = (m === 'hami') ? null : { uid: m, ad: icazeli[m] };
        renderBar();
      };
    });
    micBagla();
    placeholder();
  }

  /* ---- Səs yazısı (WhatsApp kimi): 🎤 düyməsini basılı saxla = yazır, burax = göndərilir, sola sürüşdür = ləğv ---- */
  var SES_MAX = 30;   // maksimum saniyə
  var rec = null, recStream = null, recChunks = [], recT0 = 0, recTimer = null, recLegv = false, recToken = 0, recX0 = 0;

  function sesGoster(btn) {
    var s = Math.floor((Date.now() - recT0) / 1000);
    btn.textContent = recLegv ? '✖ Ləğv' : '🔴 ' + Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2) + '  ← ləğv';
  }

  function sesDayan(legv) {
    recToken++;   // hələ mikrofon icazəsi gözlənilirsə, onu da ləğv edir
    recLegv = !!legv;
    if (recTimer) { clearInterval(recTimer); recTimer = null; }
    if (rec && rec.state !== 'inactive') { try { rec.stop(); } catch (e) {} }
  }

  function sesBasla(btn, x) {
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
        btn.classList.remove('rec'); btn.textContent = '🎤 Səs';
        if (recLegv || sure < 1 || !recChunks.length) return;
        var fr = new FileReader();
        fr.onload = function () {
          if (typeof window.CatGizliSes === 'function') window.CatGizliSes({ data: fr.result, sure: sure, to: kime.uid, ad: kime.ad });
        };
        fr.readAsDataURL(new Blob(recChunks, { type: r.mimeType || mt || 'audio/webm' }));
      };
      r.start();
      recT0 = Date.now();
      btn.classList.add('rec');
      sesGoster(btn);
      recTimer = setInterval(function () {
        sesGoster(btn);
        if ((Date.now() - recT0) / 1000 >= SES_MAX) sesDayan(false);
      }, 250);
    }).catch(function () { alert('Mikrofona icazə verilməyib'); });
  }

  function micBagla() {
    var m = bar && bar.querySelector('.sxm-mic');
    if (!m) return;
    m.oncontextmenu = function (e) { e.preventDefault(); };
    m.onpointerdown = function (e) {
      e.preventDefault();
      try { m.setPointerCapture(e.pointerId); } catch (x) {}
      sesBasla(m, e.clientX);
    };
    m.onpointermove = function (e) {
      if (!rec) return;
      var l = (recX0 - e.clientX) > window.innerWidth * 0.2;
      if (l !== recLegv) { recLegv = l; sesGoster(m); }
    };
    m.onpointerup = function () { sesDayan(recLegv); };
    m.onpointercancel = function () { sesDayan(true); };
  }

  function baslat(ctx) {
    if (!ctx || !ctx.uid) return;
    icazeli[ctx.uid] = ctx.ad || 'Oyunçu';
    aktiv = { uid: ctx.uid, ad: icazeli[ctx.uid] };
    renderBar();
  }

  function bagla() {
    if (ov) { ov.remove(); ov = null; }
  }

  function ac(opt) {
    opt = opt || {};
    bagla();
    var ctx = { uid: opt.uid || null, ad: opt.ad || '', qiymet: CONFIG.qiymet, gun: CONFIG.gun };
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
        '<div class="sxm-foot">' +
          '<button class="sxm-go">Aç · ' + CONFIG.qiymet + coin + '</button>' +
          '<button class="sxm-no">Ləğv et</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(ov);
    ov.addEventListener('click', function (e) { if (e.target === ov) bagla(); });
    ov.querySelector('.sxm-x').onclick = bagla;
    ov.querySelector('.sxm-no').onclick = bagla;
    ov.querySelector('.sxm-go').onclick = function () {
      bagla();
      baslat(ctx);   // çatda Hamı/Gizli paneli çıxır, gizli seçilir
      if (typeof opt.onAc === 'function') opt.onAc(ctx);
    };
  }

  window.SexsiMesaj = {
    ac: ac,
    bagla: bagla,
    CONFIG: CONFIG,

    /* Göndərərkən: {gizli:false} və ya {gizli:true, to:"uid"} */
    param: function () {
      return aktiv ? { gizli: true, to: aktiv.uid, ad: aktiv.ad } : { gizli: false };
    },
    /* Mənə gizli mesaj gələndə: qarşı tərəf rejimi almasa belə, cavab verə bilər */
    gelen: function (uid, ad) {
      if (!uid) return;
      icazeli[uid] = ad || icazeli[uid] || 'Oyunçu';
      renderBar();
    },
    /* Mesaj elementinə əlavə etmək üçün class */
    gizliSinif: function (gizliMi) { return gizliMi ? 'sxm-gizli' : ''; },
    icazeVarmi: function (uid) { return !!icazeli[uid]; },
    /* Masa dəyişəndə hamısı sıfırlanır; yenidən yazmaq üçün Aç ilə təzədən başlamaq lazımdır */
    masaDeyisdi: function () {
      icazeli = {}; aktiv = null;
      if (bar) { bar.remove(); bar = null; }
      placeholder();
    }
  };
})();
