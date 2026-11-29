/* sexsi-mesaj.js - "Şəxsi mesaj" pəncərəsi
   Profil kartındakı gizli mesaj düyməsinə (mum möhürlü məktub / mavi kilidli məktub) basanda açılır.
   Yalnız pəncərəni göstərir. Jeton çıxmır, şəxsi çat sonra qoşulacaq (onAc funksiyası ilə).

   İSTİFADƏ:  window.SexsiMesaj.ac({ uid: "...", ad: "...", onAc: function (ctx) { ... } })
              window.SexsiMesaj.bagla()

   Qiyməti və günü dəyişmək üçün aşağıdakı CONFIG-ə bax. */
(function () {
  'use strict';

  var CONFIG = {
    qiymet: 1000,                         // şəxsi mesajın qiyməti (jeton)
    gun: 30,                              // neçə gün açıq qalır
    jetonSekil: 'images/bonus/coin.png',  // jeton ikonu
    basliq: 'Şəxsi mesaj'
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
    '@keyframes sxmIn{from{transform:scale(.92);opacity:0}to{transform:none;opacity:1}}';
  var st = document.createElement('style');
  st.id = 'sxm-css';
  st.textContent = CSS;
  document.head.appendChild(st);

  var X_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="#584c70" stroke-width="1.7" stroke-linecap="round"><path d="M3.5 3.5l17 17M20.5 3.5l-17 17"/></svg>';
  var ov = null;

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
      if (typeof opt.onAc === 'function') opt.onAc(ctx);
    };
  }

  window.SexsiMesaj = { ac: ac, bagla: bagla, CONFIG: CONFIG };
})();
