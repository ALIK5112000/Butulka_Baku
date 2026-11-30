/* =====================================================================
   opus.js  —  "Öpüş" hədiyyəsi (dodaq izi)
   Bütün ölçülər, sürətlər və vaxtlar verilən videodan çıxarılıb.

   İstifadə:
     HediyyeOpus.at({ from: gonderenSekilEl, to: alanSekilEl });
     HediyyeOpus.at({ from, to, x: 0.62, y: 0.4 });  // x,y (0..1) verilsə hamıda eyni yerə düşür
     HediyyeOpus.temizle(alanSekilEl);                // oyunçu yerini dəyişəndə / oyundan çıxanda

   from / to  = oyunçunun ŞƏKİL elementi (img və ya div) və ya CSS selektoru.
   ===================================================================== */
(function (global) {
  'use strict';

  var CFG = {
    // fayl yolları (oyun.html-ə görə)
    img:      'images/hediyye/opus.png',
    sesUcus:  'sounds/hediyye/opus_ucus.mp3',
    sesDusme: 'sounds/hediyye/opus_dusme.mp3',
    sesSeviyye: 1,

    // ---- videodan ----
    UCUS_MS: 4870,            // uçuş müddəti (4.93s -> 9.80s)
    SES_UCUS_GECIKME: 480,    // uçuş səsi başlanğıcdan 0.48s sonra
    SES_DUSME_GECIKME: 300,   // düşmə səsi qonandan 0.3s sonra
    GIRIS_MS: 450,            // başlanğıcda yavaş-yavaş görünmə
    GIRIS_OPASITE: 0.4,
    GIRIS_OLCU: 0.85,
    OLCU_UCUS: 0.42,          // uçarkən ölçü (şəkil enliyinə görə)
    OLCU_QONMUS: 0.307,       // qonandan sonra ölçü
    OLCU_KICILME_BAS: 0.67,   // uçuşun 67%-dən kiçilməyə başlayır
    OLCU_KICILME_SON: 0.96,   // 96%-də kiçilmə bitir
    ROT_BAS: 7,               // başlanğıc fırlanma (dərəcə)
    ROT_SON: 89,              // qonanda dik (təxminən 90°)
    SOLMA_GECIKME: 7900,      // yenisi qonandan 7.9s sonra köhnələr solmağa başlayır
    SOLMA_MS: 2000,           // 2s ərzində tam solur
    QONMA_KENAR: 0.15,        // şəklin kənarından 15% içəridə random düşür
    Z: 99999
  };

  var EN_HUNDUR = 613 / 802;  // opus.png hündürlük/en nisbəti

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function el(x) { return typeof x === 'string' ? document.querySelector(x) : x; }
  function rastgele() {
    var k = CFG.QONMA_KENAR;
    return { x: k + Math.random() * (1 - 2 * k), y: k + Math.random() * (1 - 2 * k) };
  }

  // ---------- səs ----------
  var sesKes = {};
  function sesCal(url, gecikme) {
    return setTimeout(function () {
      try {
        var a = sesKes[url] || (sesKes[url] = new Audio(url));
        var c = a.cloneNode();
        c.volume = CFG.sesSeviyye;
        var p = c.play();
        if (p && p.catch) p.catch(function () {});
      } catch (e) {}
    }, gecikme);
  }
  function onYukle() {
    try {
      var i = new Image(); i.src = CFG.img;
      [CFG.sesUcus, CFG.sesDusme].forEach(function (u) {
        var a = new Audio(u); a.preload = 'auto'; sesKes[u] = a;
      });
    } catch (e) {}
  }

  // ---------- şəkil üzərində qat ----------
  function qat(to) {
    var par = to.parentElement || document.body;
    if (getComputedStyle(par).position === 'static') par.style.position = 'relative';
    var L = null, ch = par.children;
    for (var i = 0; i < ch.length; i++) {
      if (ch[i].classList && ch[i].classList.contains('opus-qat-layer') && ch[i].__to === to) { L = ch[i]; break; }
    }
    if (!L) {
      L = document.createElement('div');
      L.className = 'opus-qat-layer';
      L.__to = to;
      L.style.cssText = 'position:absolute;pointer-events:none;overflow:visible;z-index:50;';
      par.appendChild(L);
    }
    L.style.left = to.offsetLeft + 'px';
    L.style.top = to.offsetTop + 'px';
    L.style.width = to.offsetWidth + 'px';
    L.style.height = to.offsetHeight + 'px';
    return L;
  }

  function solsun(s) {
    if (s.__solma) return;
    s.__solma = setTimeout(function () {
      s.style.opacity = '0';
      setTimeout(function () { if (s.parentNode) s.parentNode.removeChild(s); }, CFG.SOLMA_MS + 60);
    }, CFG.SOLMA_GECIKME);
  }

  function qon(to, pos) {
    var L = qat(to);
    // köhnə hədiyyələr gec-tez solub getsin, yalnız sonuncu qalsın
    var kohne = L.querySelectorAll('.hed-stk');
    for (var i = 0; i < kohne.length; i++) solsun(kohne[i]);

    var s = document.createElement('img');
    s.src = CFG.img;
    s.draggable = false;
    s.className = 'hed-stk opus-stk';
    s.style.cssText =
      'position:absolute;pointer-events:none;user-select:none;-webkit-user-drag:none;' +
      'left:' + (pos.x * 100) + '%;top:' + (pos.y * 100) + '%;' +
      'width:' + (CFG.OLCU_QONMUS * 100) + '%;height:auto;opacity:1;' +
      'transform:translate(-50%,-50%) rotate(' + CFG.ROT_SON + 'deg);' +
      'transition:opacity ' + CFG.SOLMA_MS + 'ms linear;';
    L.appendChild(s);
    return s;
  }

  // ---------- əsas: öpüşü göndər ----------
  function at(opts) {
    opts = opts || {};
    var from = el(opts.from), to = el(opts.to);
    if (!to) return null;

    var pos = (opts.x != null && opts.y != null) ? { x: opts.x, y: opts.y } : rastgele();

    var fr = (from || to).getBoundingClientRect();
    var sx = fr.left + fr.width / 2, sy = fr.top + fr.height / 2;

    var fly = document.createElement('img');
    fly.src = CFG.img;
    fly.draggable = false;
    fly.style.cssText =
      'position:fixed;left:0;top:0;pointer-events:none;user-select:none;' +
      'will-change:transform,opacity;z-index:' + CFG.Z + ';';
    document.body.appendChild(fly);

    var t1 = sesCal(CFG.sesUcus, CFG.SES_UCUS_GECIKME);
    var t2 = sesCal(CFG.sesDusme, CFG.UCUS_MS + CFG.SES_DUSME_GECIKME);

    var t0 = performance.now(), dayandi = false, raf = 0;

    function bitir(qonsun) {
      cancelAnimationFrame(raf);
      if (fly.parentNode) fly.parentNode.removeChild(fly);
      if (qonsun) qon(to, pos);
    }

    function kadr(now) {
      if (dayandi) return;
      if (!to.isConnected) { clearTimeout(t1); clearTimeout(t2); bitir(false); return; }

      var age = now - t0;
      var u = clamp(age / CFG.UCUS_MS, 0, 1);
      var tr = to.getBoundingClientRect();
      var ex = tr.left + pos.x * tr.width, ey = tr.top + pos.y * tr.height;

      var p = 1 - (1 - u) * (1 - u);               // ease-out (videodakı yavaşlama)
      var x = lerp(sx, ex, p), y = lerp(sy, ey, p);

      var k = u <= CFG.OLCU_KICILME_BAS ? CFG.OLCU_UCUS :
        lerp(CFG.OLCU_UCUS, CFG.OLCU_QONMUS,
          clamp((u - CFG.OLCU_KICILME_BAS) / (CFG.OLCU_KICILME_SON - CFG.OLCU_KICILME_BAS), 0, 1));
      var w = tr.width * k, h = w * EN_HUNDUR;

      var g = clamp(age / CFG.GIRIS_MS, 0, 1);
      var op = lerp(CFG.GIRIS_OPASITE, 1, g);
      var sc = lerp(CFG.GIRIS_OLCU, 1, g);
      var rot = lerp(CFG.ROT_BAS, CFG.ROT_SON, u);

      fly.style.width = w + 'px';
      fly.style.height = h + 'px';
      fly.style.opacity = op;
      fly.style.transform =
        'translate3d(' + (x - w / 2) + 'px,' + (y - h / 2) + 'px,0) rotate(' + rot + 'deg) scale(' + sc + ')';

      if (u >= 1) { bitir(true); return; }
      raf = requestAnimationFrame(kadr);
    }
    raf = requestAnimationFrame(kadr);

    return {
      dayandir: function () { dayandi = true; clearTimeout(t1); clearTimeout(t2); bitir(false); }
    };
  }

  // oyunçu yerini dəyişəndə / oyundan çıxanda hamısını dərhal sil
  function temizle(to) {
    to = el(to);
    if (!to) return;
    var par = to.parentElement; if (!par) return;
    var ls = par.querySelectorAll('.opus-qat-layer');
    for (var i = 0; i < ls.length; i++) {
      if (ls[i].__to !== to) continue;
      var st = ls[i].querySelectorAll('.hed-stk');
      for (var j = 0; j < st.length; j++) {
        if (st[j].__solma) clearTimeout(st[j].__solma);
        st[j].parentNode.removeChild(st[j]);
      }
    }
  }

  // ---------- pencere.js ilə əlaqə ----------
  function menimUid() {
    try {
      var c = JSON.parse(localStorage.getItem('currentUser'));
      return c && c.docId ? String(c.docId) : null;
    } catch (e) { return null; }
  }
  function yerTap(uid) {
    if (uid == null) return null;
    return document.querySelector('.yer.dolu[data-uid="' + String(uid) + '"]');
  }
  function sekilTap(yer) {
    if (!yer) return null;
    return yer.querySelector('img') || yer;
  }

  // pencere.js kartına kliklənəndə çağırılır: hediyye.gonder(oyuncu, {say, rejim})
  function gonder(oyuncu, ayar) {
    if (!oyuncu) return;
    var say = Math.max(1, (ayar && ayar.say) || 1);
    var to = sekilTap(yerTap(oyuncu.uid));
    if (!to) return;
    var from = sekilTap(yerTap(menimUid())) || to;
    for (var i = 0; i < say; i++) {
      (function (i) {
        setTimeout(function () { at({ from: from, to: to }); }, i * 180);
      })(i);
    }
  }

  onYukle();
  global.HediyyeOpus = { at: at, temizle: temizle, rastgele: rastgele, gonder: gonder, CFG: CFG };

  // hədiyyə pəncərəsinə qeydiyyat
  var kart = {
    id: 'opus',
    ad: 'Öpüş',
    sekil: CFG.img,
    qiymet: 1,
    sira: 10,
    gonder: gonder
  };
  if (typeof global.HediyyeElaveEt === 'function') {
    global.HediyyeElaveEt(kart);
  } else {
    global.HedLoadQueue = global.HedLoadQueue || [];
    global.HedLoadQueue.push(kart);
  }
})(window);
