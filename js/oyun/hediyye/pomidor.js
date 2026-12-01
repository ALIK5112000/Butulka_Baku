/* ============================================================
   pomidor.js  —  Pomidor hədiyyəsi (hamıya görünür)
   Videodakı kimi: göndərənin şəklindən çıxır, yavaş-yavaş fırlana-fırlana
   alanın şəklinin təsadüfi yerinə uçur, düşəndə əzilir (pomidor_ezik.png).
   Növbəti pomidor düşəndə əvvəlkilər tədricən solub yox olur.

   Fayllar:
     images/hediyye/pomidor.png
     images/hediyye/pomidor_ezik.png
     sesler/tomato.mp3          (atılanda)
     sesler/tomato_dusme.mp3    (düşəndə)

   İstifadə:
     Pomidor.at(gonderenElement, alanElement)
   və ya
     window.dispatchEvent(new CustomEvent('pomidor-at', {detail:{from:el, to:el}}))
   (el = oyunçunun şəkli olan element, və ya CSS selector)
   ============================================================ */
(function () {
  'use strict';

  var CFG = {
    img:      'images/hediyye/pomidor.png',
    imgEzik:  'images/hediyye/pomidor_ezik.png',
    sesAt:    'sesler/tomato.mp3',
    sesDus:   'sesler/tomato_dusme.mp3',

    // ölçü: alanın şəkli eninə nisbətdə (videoda pomidor şəklin ~1/3-i qədərdir)
    olcu:       0.33,
    olcuMin:    22,
    olcuMax:    72,
    ezikOlcu:   1.35,     // əzik pomidor uçan pomidordan nə qədər böyükdür

    popMs:      220,      // göndərənin şəklində "çıxma" (kiçikdən böyüyür)
    uchusMs:    2300,     // yavaş uçuş (videoda ~2.3 san)
    fadeMs:     2500,     // əvvəlki əzik pomidorlar neçə ms-də solur
    omurMs:     20000,    // heç kim atmasa, əzik pomidor neçə ms sonra solur
    donme:      140,      // uçuş boyu fırlanma (dərəcə, təsadüfi ±)
    sesSeviyye: 0.9
  };

  var Pomidor = { cfg: CFG, sesAcik: true };

  // ---------- şəkilləri əvvəlcədən yüklə ----------
  [CFG.img, CFG.imgEzik].forEach(function (s) { var i = new Image(); i.src = s; });

  // ---------- səs ----------
  function cal(src) {
    if (!Pomidor.sesAcik) return;
    try {
      var a = new Audio(src);
      a.volume = CFG.sesSeviyye;
      var p = a.play();
      if (p && p.catch) p.catch(function () {});
    } catch (e) {}
  }

  // ---------- köməkçilər ----------
  function el(x) {
    if (!x) return null;
    if (typeof x === 'string') return document.querySelector(x);
    return x.nodeType === 1 ? x : null;
  }
  function rnd(a, b) { return a + Math.random() * (b - a); }

  var layer = null;
  function getLayer() {
    if (layer && document.body.contains(layer)) return layer;
    layer = document.createElement('div');
    layer.id = 'pomidor-layer';
    layer.style.cssText =
      'position:fixed;left:0;top:0;width:100%;height:100%;' +
      'pointer-events:none;z-index:99999;overflow:hidden;';
    document.body.appendChild(layer);
    return layer;
  }

  // əvvəlki əzik pomidorları tədricən sil
  function solub(node, ms) {
    if (!node || node._solur) return;
    node._solur = true;
    node.style.transition = 'opacity ' + ms + 'ms linear';
    node.style.opacity = '0';
    setTimeout(function () { if (node.parentNode) node.parentNode.removeChild(node); }, ms + 80);
  }

  // ---------- əsas funksiya ----------
  Pomidor.at = function (gonderen, alan) {
    var A = el(gonderen), B = el(alan);
    if (!A || !B) return false;

    var ra = A.getBoundingClientRect();
    var rb = B.getBoundingClientRect();
    if (!rb.width) return false;

    var size = Math.max(CFG.olcuMin, Math.min(CFG.olcuMax, rb.width * CFG.olcu));

    // başlanğıc: göndərənin şəklinin mərkəzi
    var sx = ra.left + ra.width / 2;
    var sy = ra.top + ra.height / 2;

    // son: alanın şəklinin TƏSADÜFİ nöqtəsi (kənardan bir az içəridə)
    var fx = rnd(0.18, 0.82), fy = rnd(0.18, 0.82);
    var ex = rb.left + rb.width * fx;
    var ey = rb.top + rb.height * fy;

    var rot0 = rnd(-30, 30);
    var rot1 = rot0 + (Math.random() < 0.5 ? -1 : 1) * rnd(CFG.donme * 0.6, CFG.donme);

    var t = document.createElement('img');
    t.src = CFG.img;
    t.draggable = false;
    t.style.cssText =
      'position:absolute;left:0;top:0;width:' + size + 'px;height:' + size + 'px;' +
      'will-change:transform,opacity;user-select:none;-webkit-user-drag:none;' +
      'filter:drop-shadow(0 2px 3px rgba(0,0,0,.35));';
    getLayer().appendChild(t);

    cal(CFG.sesAt);

    var t0 = null;
    var total = CFG.popMs + CFG.uchusMs;

    function put(x, y, sc, rot) {
      t.style.transform =
        'translate(' + (x - size / 2) + 'px,' + (y - size / 2) + 'px) ' +
        'rotate(' + rot + 'deg) scale(' + sc + ')';
    }

    function frame(ts) {
      if (t0 === null) t0 = ts;
      var dt = ts - t0;

      if (dt < CFG.popMs) {
        // göndərənin şəklində kiçikdən böyüyür
        var k = dt / CFG.popMs;
        put(sx, sy, 0.45 + 0.55 * k, rot0);
        t.style.opacity = String(Math.min(1, k * 1.6));
        requestAnimationFrame(frame);
        return;
      }

      if (dt < total) {
        var u = (dt - CFG.popMs) / CFG.uchusMs;       // 0..1
        // demək olar xətti, başlanğıc/sonda azca yumşaq
        var e = u * 0.85 + (0.5 - Math.cos(u * Math.PI) / 2) * 0.15;
        var x = sx + (ex - sx) * e;
        var y = sy + (ey - sy) * e;
        // çox yüngül qövs (düz xətt deyil, canlı görünsün)
        y -= Math.sin(u * Math.PI) * Math.min(14, size * 0.25);
        // uçuşda azca kiçilir (videoda uzaqlaşdıqca kiçilir)
        var sc = 1 - 0.12 * u;
        put(x, y, sc, rot0 + (rot1 - rot0) * u);
        t.style.opacity = '1';
        requestAnimationFrame(frame);
        return;
      }

      // ---------- düşdü ----------
      if (t.parentNode) t.parentNode.removeChild(t);
      dus(B, fx, fy, size, rot1);
    }
    requestAnimationFrame(frame);
    return true;
  };

  // ---------- düşmə: əzik pomidor ----------
  function dus(B, fx, fy, size, rot) {
    cal(CFG.sesDus);

    // alanın şəklinin içinə qoyuruq ki, şəkillə birlikdə qalsın
    if (getComputedStyle(B).position === 'static') B.style.position = 'relative';

    // əvvəlkiləri tədricən sil
    var kohne = B.querySelectorAll(':scope > .pomidor-ezik');
    for (var i = 0; i < kohne.length; i++) solub(kohne[i], CFG.fadeMs);

    var ez = document.createElement('img');
    ez.className = 'pomidor-ezik';
    ez.src = CFG.imgEzik;
    ez.draggable = false;
    var S = size * CFG.ezikOlcu;
    ez.style.cssText =
      'position:absolute;left:' + (fx * 100) + '%;top:' + (fy * 100) + '%;' +
      'width:' + S + 'px;height:' + S + 'px;margin:' + (-S / 2) + 'px 0 0 ' + (-S / 2) + 'px;' +
      'pointer-events:none;user-select:none;z-index:50;' +
      'transform:rotate(' + (rot % 360) + 'deg) scale(.6);opacity:0;' +
      'transition:transform .16s ease-out,opacity .08s linear;';
    B.appendChild(ez);

    // "şappp" effekti
    requestAnimationFrame(function () {
      ez.style.opacity = '1';
      ez.style.transform = 'rotate(' + (rot % 360) + 'deg) scale(1.12)';
      setTimeout(function () {
        ez.style.transform = 'rotate(' + (rot % 360) + 'deg) scale(1)';
      }, 160);
    });

    // heç kim atmasa, özü solub getsin
    setTimeout(function () { solub(ez, CFG.fadeMs); }, CFG.omurMs);
  }

  // ---------- hadisə ilə çağırış ----------
  window.addEventListener('pomidor-at', function (e) {
    var d = (e && e.detail) || {};
    Pomidor.at(d.from, d.to);
  });

  window.Pomidor = Pomidor;
})();
