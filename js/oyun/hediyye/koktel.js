/*!
 * koktel.js – "Kokteyl" hediyyesinin gondərilmə animasiyası
 * Asılılıq yoxdur (vanilla JS).
 *
 * Fayllar (eyni qovluqda):
 *   koktel.png        – nişansız hədiyyə (kiməsə göndərərkən)
 *   koktel_pencere.png – yaşıl "999+" ilə (hədiyyə pəncərəsi üçün)
 *   koktel_ses.mp3 / koktel_ses.ogg – uçuş/düşmə səsi
 *
 * İstifadə:
 *   // 1) Hədiyyə pəncərəsinə ikon qoy
 *   gridElement.appendChild(Koktel.createIcon());
 *
 *   // 2) Göndərərkən (yaşılsız, öz halında) uçur
 *   Koktel.send({
 *     container: document.querySelector('#oyun'),   // mövqeli (relative/absolute) element
 *     fromEl: document.querySelector('#gonderen'),  // göndərənin şəkli (istəyə bağlı)
 *     toEl:   document.querySelector('#alan'),      // alanın şəkli (istəyə bağlı)
 *   }).then(() => console.log('bitdi'));
 *
 * Videodan ölçülmüş standart dəyərlər (1080 px enində ekran əsasında):
 *   ölçü        ≈ 80 px en (ekranın ~7.4%-i), en/hündürlük = 519/730
 *   uçuş        3000 ms, easeOutSine (əvvəl sürətli, sonra yavaş)
 *   düşmə       uçuş boyu ~60 px aşağı (ekran enin ~5.5%-i)
 *   solma       uçuş bitən kimi 800 ms ərzində tam itir
 *   səs         uçuşun əvvəlində başlayır (~4 s)
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Koktel = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var defaults = {
    // fayl yolları
    image: 'koktel.png',              // göndərəndə (yaşılsız)
    windowImage: 'koktel_pencere.png', // pəncərədə (999+ ilə)
    sound: ['koktel_ses.mp3', 'koktel_ses.ogg'],

    // ölçü (konteyner enin nisbəti; 80/1080)
    sizeRatio: 80 / 1080,
    aspect: 519 / 730,                 // en / hündürlük

    // zamanlama (ms)
    flyMs: 3000,                       // uçuş
    fadeMs: 800,                       // solma
    easing: 'easeOutSine',

    // düşmə (konteyner enin nisbəti; 60/1080)
    dropRatio: 60 / 1080,

    // səs
    volume: 1,
    playSound: true,

    // standart mövqe (konteynerə nisbətən, sprite-ın SOL-ÜST küncü)
    // fromEl/toEl verilməsə bunlar işləyir (videodakı 1080x2340 ekrandan)
    from: { x: 790 / 1080, y: 555 / 2340 },
    to:   { x: 329 / 1080, y: 555 / 2340 }, // y düşmə ilə artır

    zIndex: 9999,
    removeOnEnd: true
  };

  var easings = {
    linear: function (t) { return t; },
    easeOutSine: function (t) { return Math.sin(t * Math.PI / 2); },
    easeOutQuad: function (t) { return 1 - (1 - t) * (1 - t); },
    easeOutCubic: function (t) { return 1 - Math.pow(1 - t, 3); }
  };

  function merge(a, b) {
    var o = {}, k;
    for (k in a) o[k] = a[k];
    for (k in b) if (b[k] !== undefined) o[k] = b[k];
    return o;
  }

  function makeAudio(src, volume) {
    var list = Array.isArray(src) ? src : [src];
    var a = new Audio();
    for (var i = 0; i < list.length; i++) {
      var s = document.createElement('source');
      s.src = list[i];
      s.type = /\.ogg$/i.test(list[i]) ? 'audio/ogg' : 'audio/mpeg';
      a.appendChild(s);
    }
    a.preload = 'auto';
    a.volume = volume;
    return a;
  }

  // Hədiyyə pəncərəsi üçün ikon (yaşıl 999+ ilə)
  function createIcon(opts) {
    var o = merge(defaults, opts || {});
    var img = new Image();
    img.src = o.windowImage;
    img.alt = 'Kokteyl';
    img.draggable = false;
    img.style.maxWidth = '100%';
    img.style.height = 'auto';
    return img;
  }

  function centerOf(el, container) {
    var r = el.getBoundingClientRect();
    var c = container.getBoundingClientRect();
    return { x: r.left - c.left + r.width / 2, y: r.top - c.top + r.height / 2 };
  }

  // Göndərmə animasiyası (yaşılsız hədiyyə)
  function send(opts) {
    var o = merge(defaults, opts || {});
    var container = o.container || document.body;
    var cr = container.getBoundingClientRect();
    var W = cr.width, H = cr.height;

    var w = o.size || Math.round(W * o.sizeRatio);
    var h = Math.round(w / o.aspect);
    var drop = o.drop != null ? o.drop : Math.round(W * o.dropRatio);

    // başlanğıc / son nöqtələr (sprite-ın sol-üst küncü)
    var x0, y0, x1, y1;
    if (o.fromEl && o.toEl) {
      var p0 = centerOf(o.fromEl, container), p1 = centerOf(o.toEl, container);
      x0 = p0.x - w / 2; y0 = p0.y - h / 2;
      x1 = p1.x - w / 2; y1 = p1.y - h / 2;
    } else {
      x0 = o.from.x * W; y0 = o.from.y * H;
      x1 = o.to.x * W;   y1 = o.to.y * H;
    }
    y1 += drop; // düşmə

    var el = new Image();
    el.src = o.image;
    el.draggable = false;
    el.style.cssText =
      'position:absolute;left:0;top:0;pointer-events:none;will-change:transform,opacity;' +
      'width:' + w + 'px;height:' + h + 'px;z-index:' + o.zIndex + ';opacity:0;';
    if (getComputedStyle(container).position === 'static') container.style.position = 'relative';
    container.appendChild(el);

    var audio = null;
    if (o.playSound) {
      audio = makeAudio(o.sound, o.volume);
    }

    var ease = typeof o.easing === 'function' ? o.easing : (easings[o.easing] || easings.easeOutSine);

    return new Promise(function (resolve) {
      var start = null, soundStarted = false;

      function begin() {
        if (audio && !soundStarted) {
          soundStarted = true;
          var pr = audio.play();
          if (pr && pr.catch) pr.catch(function () { /* brauzer avtomatik səsi blokladı */ });
        }
        requestAnimationFrame(tick);
      }

      function tick(ts) {
        if (start === null) start = ts;
        var t = ts - start;
        var total = o.flyMs + o.fadeMs;

        var u = Math.min(t / o.flyMs, 1);
        var p = ease(u);
        var x = x0 + (x1 - x0) * p;
        var y = y0 + (y1 - y0) * p;

        var alpha = 1;
        if (t > o.flyMs) alpha = Math.max(0, 1 - (t - o.flyMs) / o.fadeMs);

        el.style.opacity = alpha;
        el.style.transform = 'translate(' + x + 'px,' + y + 'px)';

        if (t < total) requestAnimationFrame(tick);
        else {
          if (o.removeOnEnd && el.parentNode) el.parentNode.removeChild(el);
          resolve();
        }
      }

      if (el.complete) begin();
      else { el.onload = begin; el.onerror = begin; }
    });
  }

  return {
    defaults: defaults,
    createIcon: createIcon,
    send: send,
    easings: easings
  };
});
