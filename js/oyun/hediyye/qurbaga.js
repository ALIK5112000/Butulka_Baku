/*!
 * qurbaga.js — "Qurbağa" hədiyyəsi
 *
 * Fayl yerləşməsi:
 *   images/hediyye/qurbaga.png   (arxa fonsuz şəkil)
 *   sesler/qurbaga.mp3           (düşmə / tullanma səsi)
 *
 * İstifadə:
 *   // oyunçunun şəkli (avatar) elementinə qurbağa göndər
 *   Qurbaga.send('#player-2-avatar');
 *   Qurbaga.send(avatarElement, { from: gondericiAvatarElement });
 *
 *   // və ya hədiyyə reyestri vasitəsilə
 *   Hediyyeler.qurbaga.oynat(avatarElement);
 *
 *   // avatardakı bütün qurbağaları sil
 *   Qurbaga.clear(avatarElement);
 *
 * Nə edir:
 *   - Qurbağa oyunçunun şəklinin üstünə təsadüfi yerə düşür / tullanır,
 *     təsadüfi ölçüdə (avatarın ~40–55%-i) və təsadüfi bucaqla qonur.
 *   - Tullanma qövsü, havada fırlanma, yerə dəyəndə əzilmə (squash & stretch)
 *     və qonandan sonra yüngül tərpənmə var.
 *   - Səs göndərmə anında bir dəfə çalınır.
 *   - Qurbağalar avatarın üstündə qalır (stayMs verilməyibsə) və avatar
 *     hərəkət etsə / scroll olsa onu izləyir.
 *   - Hədiyyələr pəncərəsinə qeydiyyatdan keçir (window.HediyyeElaveEt + gonder())
 *     və Firebase ilə masadakı bütün oyunçulara canlı görünür (meymun.js kimi).
 */
(function (global) {
  'use strict';

  /* ------------------------------------------------------------------ *
   *  Ayarlar
   * ------------------------------------------------------------------ */
  var CFG = {
    img: 'images/hediyye/qurbaga.png',
    ses: 'sesler/qurbaga.mp3',            // göndərmə səsi (hədiyyə çıxanda)
    sesDus: 'sesler/qurbaga_dusme.mp3',   // düşmə səsi (qurbağa yerinə qonanda)
    volume: 1,            // 0..1
    sizeMin: 0.38,        // qurbağanın eni / avatarın eni (minimum)
    sizeMax: 0.55,        // qurbağanın eni / avatarın eni (maksimum)
    maxPerTarget: 10,     // bir avatarda eyni anda maksimum qurbağa
    stayMs: 0,            // 0 = silinənə qədər qalır, >0 = bu qədər ms sonra solub gedir
    zIndex: 99999,
    aspect: 0.925         // şəkil yüklənənə qədər hündürlük/en nisbəti
  };

  /* ------------------------------------------------------------------ *
   *  Köməkçilər
   * ------------------------------------------------------------------ */
  function rand(a, b) { return a + Math.random() * (b - a); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function now() { return (global.performance && performance.now) ? performance.now() : Date.now(); }

  function resolve(target) {
    if (!target) return null;
    if (typeof target === 'string') return document.querySelector(target);
    if (target.jquery && target[0]) return target[0];
    return target.nodeType === 1 ? target : null;
  }

  /* ------------------------------------------------------------------ *
   *  Şəkil və səs
   * ------------------------------------------------------------------ */
  var preImg = null;
  function preloadImage() {
    if (preImg) return;
    preImg = new Image();
    preImg.onload = function () {
      if (preImg.naturalWidth) CFG.aspect = preImg.naturalHeight / preImg.naturalWidth;
    };
    preImg.src = CFG.img;
  }

  var audioCache = {};
  function getAudio(src) {
    var b = audioCache[src];
    if (!b) {
      b = audioCache[src] = new Audio(src);
      b.preload = 'auto';
    }
    return b;
  }
  function playSound(volume, src) {
    if (volume === 0) return;
    try {
      // hər dəfə klon: üst-üstə düşən səslər kəsilmir
      var a = getAudio(src || CFG.ses).cloneNode(true);
      a.volume = clamp(volume == null ? CFG.volume : volume, 0, 1);
      var p = a.play();
      if (p && p.catch) p.catch(function () { /* brauzer autoplay-i bloklayıb */ });
    } catch (e) { /* səs işləməsə animasiya davam edir */ }
  }

  /* ------------------------------------------------------------------ *
   *  Qat (layer)
   * ------------------------------------------------------------------ */
  var layer = null;
  function getLayer() {
    if (layer && layer.isConnected) return layer;
    layer = document.createElement('div');
    layer.setAttribute('data-qurbaga-layer', '');
    layer.style.cssText =
      'position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;' +
      'overflow:hidden;z-index:' + CFG.zIndex + ';';
    document.body.appendChild(layer);
    return layer;
  }

  /* ------------------------------------------------------------------ *
   *  Qurbağaların siyahısı və əsas dövr
   * ------------------------------------------------------------------ */
  var frogs = [];
  var rafId = 0;

  function loop() {
    var t = now();
    for (var i = frogs.length - 1; i >= 0; i--) {
      var f = frogs[i];
      if (!f.target.isConnected) { destroy(f); continue; }
      update(f, t);
    }
    rafId = frogs.length ? requestAnimationFrame(loop) : 0;
  }
  function ensureLoop() { if (!rafId) rafId = requestAnimationFrame(loop); }

  function destroy(f) {
    var idx = frogs.indexOf(f);
    if (idx > -1) frogs.splice(idx, 1);
    if (f.el && f.el.parentNode) f.el.parentNode.removeChild(f.el);
  }

  function fadeOut(f) {
    if (f.dying) return;
    f.dying = now();
  }

  /* ------------------------------------------------------------------ *
   *  Hərəkət planı
   *  Koordinatlar avatarın ölçüsünə nisbətdədir: (0,0) sol-üst, (1,1) sağ-alt.
   * ------------------------------------------------------------------ */
  function planHops(x0, y0, x1, y1) {
    // Göndərənin avatarından hədəfə qədər bir neçə tullanma
    var dx = x1 - x0, dy = y1 - y0;
    var dist = Math.sqrt(dx * dx + dy * dy);
    var n = clamp(Math.round(dist / 0.9), 2, 5);
    var nx = -dy / (dist || 1), ny = dx / (dist || 1); // perpendikulyar
    var segs = [], px = x0, py = y0;
    for (var i = 1; i <= n; i++) {
      var k = i / n;
      var tx = lerp(x0, x1, k), ty = lerp(y0, y1, k);
      if (i < n) {
        var j = rand(-0.18, 0.18);
        tx += nx * j; ty += ny * j;
      }
      segs.push({
        type: 'hop', x0: px, y0: py, x1: tx, y1: ty,
        h: rand(0.35, 0.6) * (i === n ? 1.1 : 1), d: rand(330, 430)
      });
      px = tx; py = ty;
    }
    return segs;
  }

  function planDrop(x1, y1) {
    // Yuxarıdan düşür, sonra 2 dəfə sıçrayıb yerində dayanır
    var sx = x1 + rand(-0.5, 0.5);
    var segs = [{
      type: 'drop', x0: sx, y0: -1.6, x1: x1, y1: y1, h: 0, d: rand(380, 460)
    }];
    var bx = x1 + rand(-0.12, 0.12), by = clamp(y1 + rand(-0.06, 0.06), 0.05, 0.95);
    segs.push({ type: 'hop', x0: x1, y0: y1, x1: bx, y1: by, h: rand(0.3, 0.45), d: rand(260, 330) });
    segs.push({ type: 'hop', x0: bx, y0: by, x1: x1, y1: y1, h: rand(0.12, 0.2), d: rand(200, 260) });
    return segs;
  }

  /* ------------------------------------------------------------------ *
   *  Bir qurbağa yaratmaq
   * ------------------------------------------------------------------ */
  function spawn(target, opts, delay) {
    var r = target.getBoundingClientRect();
    if (!r.width) return null;

    var from = resolve(opts.from);
    var fx, fy;                                   // qonma yeri (avatara nisbətdə)
    fx = rand(0.15, 0.85);
    fy = rand(0.12, 0.85);

    var segs;
    if (from && from !== target) {
      var fr = from.getBoundingClientRect();
      var sx = ((fr.left + fr.width / 2) - r.left) / r.width;
      var sy = ((fr.top + fr.height / 2) - r.top) / r.height;
      segs = planHops(sx, sy, fx, fy);
    } else {
      segs = planDrop(fx, fy);
    }

    var total = 0;
    for (var i = 0; i < segs.length; i++) { segs[i].t0 = total; total += segs[i].d; }

    var el = document.createElement('img');
    el.src = CFG.img;
    el.alt = '';
    el.draggable = false;
    var wFrac = rand(CFG.sizeMin, CFG.sizeMax);
    el.style.cssText =
      'position:absolute;left:0;top:0;opacity:0;will-change:transform,opacity;' +
      'user-select:none;-webkit-user-drag:none;transform-origin:50% 60%;';
    getLayer().appendChild(el);

    var f = {
      el: el, target: target, segs: segs, total: total,
      start: now() + (delay || 0),
      wFrac: wFrac,
      ang0: rand(-50, 50),                         // başlanğıc bucaq
      ang1: rand(-35, 35),                         // son (qonma) bucaq
      spin: (Math.random() < 0.5 ? -1 : 1) * rand(0, 1), // hop zamanı fırlanma istiqaməti
      phase: rand(0, 6.28),
      fx: fx, fy: fy,
      stayMs: opts.stayMs != null ? opts.stayMs : CFG.stayMs,
      mute: !!opts.mute, volume: opts.volume,
      dying: 0, landed: false
    };
    frogs.push(f);
    return f;
  }

  /* ------------------------------------------------------------------ *
   *  Hər kadr yenilənmə
   * ------------------------------------------------------------------ */
  function update(f, t) {
    var r = f.target.getBoundingClientRect();
    var w = r.width * f.wFrac;
    var h = w * CFG.aspect;
    var el = f.el;
    var el_t = t - f.start;

    if (el_t < 0) return;                          // gecikmə gözlənilir

    var x, y, ang, sx = 1, sy = 1, opacity = 1;

    if (el_t < f.total) {
      // ---- uçuş mərhələsi ----
      var s = f.segs[f.segs.length - 1];
      for (var i = 0; i < f.segs.length; i++) {
        if (el_t < f.segs[i].t0 + f.segs[i].d) { s = f.segs[i]; break; }
      }
      var u = clamp((el_t - s.t0) / s.d, 0, 1);
      var ux = u, uy = u;
      if (s.type === 'drop') uy = u * u;           // sərbəst düşmə (təcil)
      x = lerp(s.x0, s.x1, ux);
      y = lerp(s.y0, s.y1, uy);
      if (s.type === 'hop') y -= s.h * 4 * u * (1 - u);   // qövs

      var prog = el_t / f.total;
      ang = lerp(f.ang0, f.ang1, prog);
      if (s.type === 'hop') {
        ang += f.spin * Math.sin(Math.PI * u) * 22;       // havada fırlanma
        var st = Math.sin(Math.PI * u);
        sy = 1 + 0.10 * st; sx = 1 - 0.06 * st;           // havada uzanma
      } else {
        ang += f.spin * u * 40;
      }
      // yerə dəyəndən sonrakı əzilmə (əvvəlki seqmentin sonu)
      var since = el_t - s.t0;
      if (s.t0 > 0 && since < 220) {
        var q = Math.exp(-since / 70) * Math.cos(since / 38);
        sy *= 1 - 0.22 * q; sx *= 1 + 0.18 * q;
      }
      opacity = clamp(el_t / 90, 0, 1);
    } else {
      // ---- qonub, yerində tərpənir ----
      if (!f.landed) {
        f.landed = true;
        f.landT = t;
        if (!f.mute) playSound(f.volume, CFG.sesDus);   // düşmə səsi
        if (f.stayMs > 0) f.dieAt = t + f.stayMs;
      }
      var lt = t - f.landT;
      x = f.fx; y = f.fy;
      ang = f.ang1 + Math.sin(t / 650 + f.phase) * 2.5;
      var sq = Math.exp(-lt / 70) * Math.cos(lt / 38);    // son əzilmə
      sy = 1 - 0.22 * sq + 0.015 * Math.sin(t / 480 + f.phase);
      sx = 1 + 0.18 * sq - 0.010 * Math.sin(t / 480 + f.phase);
      if (f.dieAt && t > f.dieAt) fadeOut(f);
    }

    if (f.dying) {
      var k = (t - f.dying) / 350;
      if (k >= 1) { destroy(f); return; }
      opacity *= 1 - k;
    }

    var px = r.left + x * r.width;
    var py = r.top + y * r.height;
    el.style.width = w + 'px';
    el.style.height = h + 'px';
    el.style.opacity = opacity;
    el.style.transform =
      'translate3d(' + (px - w / 2) + 'px,' + (py - h / 2) + 'px,0) ' +
      'rotate(' + ang + 'deg) scale(' + sx + ',' + sy + ')';
  }

  /* ------------------------------------------------------------------ *
   *  İctimai API
   * ------------------------------------------------------------------ */
  function send(target, opts) {
    opts = opts || {};
    var el = resolve(target);
    if (!el) return null;
    preloadImage();

    // avatarda limit aşılıbsa ən köhnələri sil
    var mine = frogs.filter(function (f) { return f.target === el && !f.dying; });
    while (mine.length >= CFG.maxPerTarget) fadeOut(mine.shift());

    var count = Math.max(1, opts.count | 0 || 1);
    var made = [];
    for (var i = 0; i < count; i++) {
      var f = spawn(el, opts, i * 180);
      if (f) made.push(f);
    }
    if (!made.length) return null;

    if (!opts.mute) playSound(opts.volume);
    ensureLoop();
    return made;
  }

  function clear(target) {
    var el = target ? resolve(target) : null;
    frogs.forEach(function (f) { if (!el || f.target === el) fadeOut(f); });
  }

  var Qurbaga = {
    config: CFG,
    send: send,
    clear: clear,
    preload: function () { preloadImage(); getAudio(CFG.ses); getAudio(CFG.sesDus); }
  };

  /* Hədiyyə reyestri (hədiyyə siyahısına əlavə etmək üçün) */
  Qurbaga.hediyye = {
    id: 'qurbaga',
    ad: 'Qurbağa',
    qiymet: 2,                       // ürək sayı (şəkildə ❤ 2)
    ikon: CFG.img,                   // hədiyyə siyahısındakı şəkil
    ses: CFG.ses,
    sesAt: CFG.ses,                  // göndərmə səsi
    sesDus: CFG.sesDus,              // düşmə səsi
    oynat: function (target, opts) { return send(target, opts); }
  };
  global.Hediyyeler = global.Hediyyeler || {};
  global.Hediyyeler.qurbaga = Qurbaga.hediyye;

  /* ------------------------------------------------------------------ *
   *  Hədiyyələr pəncərəsinə qeydiyyat + Firebase sinxronu (meymun.js kimi)
   * ------------------------------------------------------------------ */
  var HD = Qurbaga.hediyye;
  HD.baha = 2;
  HD.sira = 8;                         // pəncərədəki yeri (lazım olsa dəyiş)
  HD.sekil = CFG.img;
  HD.sekiller = [CFG.img];

  var db = null, serverOfset = 0, goruldu = {}, gozleyen = [];
  var FOMR_OMUR = 8;                   // saniyə: bundan köhnə qeydlər göstərilmir

  function menimUid() {
    try {
      var c = JSON.parse(localStorage.getItem('currentUser'));
      return c && c.docId ? String(c.docId) : null;
    } catch (e) { return null; }
  }

  function avatarTap(uid) {
    if (!uid) return null;
    var s = String(uid).replace(/"/g, '');
    var sel = ['.orta[data-uid="' + s + '"]', '.yer[data-uid="' + s + '"]'];
    for (var i = 0; i < sel.length; i++) {
      var list = document.querySelectorAll(sel[i]);
      for (var j = list.length - 1; j >= 0; j--) {
        var f = list[j].classList.contains('foto') ? list[j] : (list[j].querySelector('.foto') || list[j]);
        var r = f.getBoundingClientRect();
        if (r.width > 4 && r.height > 4) return f;
      }
    }
    return null;
  }

  function lokalGoster(alanUid, gonderenUid, say) {
    var t = avatarTap(alanUid);
    if (!t) return;
    var from = (gonderenUid && String(gonderenUid) !== String(alanUid)) ? avatarTap(gonderenUid) : null;
    send(t, { from: from, count: say || 1 });
  }

  function yaz(alanUid, gonderenUid, say, paketId) {
    goruldu[alanUid + '_' + paketId] = true;
    if (!db) { gozleyen.push([alanUid, gonderenUid, say, paketId]); return; }
    db.set(db.ref(db.rtdb, db.yol + '/' + alanUid + '/qurbaga/' + paketId), {
      id: paketId,
      kimden: gonderenUid ? String(gonderenUid) : '',
      say: say,
      vaxt: db.serverTimestamp()
    }).catch(function (e) { console.warn('Qurbaga: bazaya yazılmadı', e); });
  }

  function bazadanGoster(uid, g, deneme) {
    deneme = deneme || 0;
    if (!avatarTap(uid)) {
      if (deneme < 25) setTimeout(function () { bazadanGoster(uid, g, deneme + 1); }, 300);
      return;
    }
    lokalGoster(uid, g.kimden, g.say);
  }

  function dinle() {
    db.onValue(db.ref(db.rtdb, '.info/serverTimeOffset'), function (s) { serverOfset = s.val() || 0; });
    db.onValue(db.ref(db.rtdb, db.yol), function (snap) {
      var data = snap.val() || {};
      Object.keys(data).forEach(function (uid) {
        var node = data[uid] && data[uid].qurbaga;
        if (!node) return;
        Object.keys(node).forEach(function (paketId) {
          var g = node[paketId], acar = uid + '_' + paketId;
          if (!g || typeof g.vaxt !== 'number') return;
          var yas = (Date.now() + serverOfset - g.vaxt) / 1000;
          if (yas > 30) {   // köhnə qeydi bazadan təmizlə
            db.remove(db.ref(db.rtdb, db.yol + '/' + uid + '/qurbaga/' + paketId)).catch(function () {});
            return;
          }
          if (goruldu[acar]) return;
          goruldu[acar] = true;
          if (yas <= FOMR_OMUR) bazadanGoster(uid, g, 0);
        });
      });
    });
  }

  Promise.all([
    import('../../core/firebase.js'),
    import('../../core/config.js'),
    import('https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js')
  ]).then(function (m) {
    db = {
      rtdb: m[0].rtdb, ref: m[2].ref, set: m[2].set, remove: m[2].remove,
      onValue: m[2].onValue, serverTimestamp: m[2].serverTimestamp,
      yol: 'masalar/' + m[1].MASA_NOMRESI + '/hediyyeYapisan'
    };
    dinle();
    while (gozleyen.length) yaz.apply(null, gozleyen.shift());
  }).catch(function (e) { console.warn('Qurbaga: Firebase sinxronu qoşulmadı', e); });

  // Hədiyyələr pəncərəsi bunu çağırır
  HD.gonder = function (hedefOyuncu, opts) {
    var uid = hedefOyuncu && hedefOyuncu.uid ? String(hedefOyuncu.uid) : null;
    if (!uid) return Promise.resolve();
    var say = (opts && opts.say) || 1;
    var gonderenUid = (opts && opts.kimdenUid != null) ? opts.kimdenUid : menimUid();
    var paketId = Date.now() + '_' + Math.random().toString(36).slice(2, 6);
    if (!(opts && opts.yalnizLokal)) yaz(uid, gonderenUid, say, paketId);
    lokalGoster(uid, gonderenUid || uid, say);
    return Promise.resolve();
  };

  // Katalogə qoş (katalog sonra yüklənərsə 10 saniyəyə qədər gözləyir)
  function qeydiyyat() {
    if (typeof global.HediyyeElaveEt !== 'function') return false;
    global.HediyyeElaveEt(HD);
    return true;
  }
  if (!qeydiyyat()) {
    var cehd = 0;
    var iv = setInterval(function () {
      if (qeydiyyat() || ++cehd > 50) clearInterval(iv);
    }, 200);
  }

  global.Qurbaga = Qurbaga;
  if (typeof module !== 'undefined' && module.exports) module.exports = Qurbaga;
})(typeof window !== 'undefined' ? window : this);
