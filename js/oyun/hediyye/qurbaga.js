/*!
 * qurbaga.js — "Qurbağa" hədiyyəsi (videodakı orijinal oyunun hərəkəti ilə 1:1)
 *
 * Fayl yerləşməsi:
 *   images/hediyye/qurbaga.png   (arxa fonsuz şəkil)
 *   sesler/qurbaga.mp3           (göndərmə səsi)
 *   sesler/qurbaga_dusme.mp3     (yerinə qonanda səs)
 *
 * İstifadə:
 *   Qurbaga.send('#player-2-avatar');
 *   Qurbaga.send(avatarElement, { from: gondericiAvatarElement });
 *   Qurbaga.clear(avatarElement);
 *
 * Videodan ölçülmüş hərəkət (hər atışda eynidir):
 *   • Qurbağa göndərənin fotosunda (eninin 0.475, hündürlüyünün 0.58 nöqtəsində) bir anda çıxır,
 *     0.81 ölçüdən 1.0-a 0.22 san.-də böyüyür
 *   • Tullanmır, qövs çəkmir: alanın fotosundakı təsadüfi yerə DÜZ XƏTLƏ süzülür.
 *     Uçuş cəmi 4.95 san. çəkir, sürət əvvəldə böyükdür, sonra yavaş-yavaş azalır
 *     (irəliləmə = 1 - (1 - t/4.95)^2.4)
 *   • Fırlanma: dik vəziyyətdən (0°) başlayıb saat əqrəbi istiqamətində, yolun irəliləməsi ilə
 *     eyni əyri üzrə hər atışda təsadüfi SON BUCAĞA (0..360°) qədər dönür
 *   • Uçuş ölçüsü fotonun eninin 0.44-ü, 3.4 → 4.7 san. arasında 0.32-yə kiçilir
 *     və qonandan sonra bu ölçüdə sakit dayanır (yırğalanma / əzilmə YOXDUR)
 *   • Qonma səsi uçuşun sonunda (atışdan 4.95 san. sonra) çalınır
 *   • Masadakı bütün oyunçulara Firebase ilə canlı görünür (yer, ölçü və bucaq hamıda eynidir)
 *   • Oyunçu ortaya (.orta) çıxanda da, yerinə qayıdanda da qurbağa onun fotosunu izləyir
 *   • Oyunçu yer dəyişəndə və ya masadan çıxanda hamıda silinir
 *   • Çoxlu atılanda hamısı qalır, sonuncu qonandan 12 san. sonra tək-tək solur (ən əvvəl atılan birinci);
 *     SONUNCU atılan isə başqa hədiyyə atılana qədər qalır
 *   • Şəkil üzərinə düşən başqa hədiyyə (opus, pomidor, gül, çiyələk, meymun və s.) atılanda qurbağalar tədricən solur
 *
 * İstəyə bağlı: videodakı kimi ayaqları tərpənən (üzmə) kadrlar əlavə etmək üçün
 *   Qurbaga.config.ucusKadrlar = ['images/hediyye/qurbaga_1.png', 'images/hediyye/qurbaga_2.png', ...];
 *   Kadrlar uçuş boyu 1.45 san.-lik dövrlə dəyişir, kiçilmə başlayanda isə qurbaga.png-yə keçir.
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
    sizeMin: 0.32,        // qonmuş qurbağanın eni / avatarın eni (videoda hamısı eyni: 0.32)
    sizeMax: 0.32,        // (müxtəlif ölçü istəsən sizeMin / sizeMax fərqli yaz)
    stayMs: 0,            // 0 = silinənə qədər qalır, >0 = bu qədər ms sonra solub gedir
    zIndex: 99999,        // uçuş zamanı
    landZIndex: 45,       // qonandan sonra
    aspect: 0.925,        // şəkil yüklənənə qədər hündürlük/en nisbəti

    // ---- Videodan ölçülmüş hərəkət ----
    ucusMs: 4950,           // atışdan qonmağa qədər cəmi müddət (qonma səsi də bu anda çalınır)
    yavaslama: 2.4,         // irəliləmə = 1 - (1 - t/ucusMs)^yavaslama  (böyük = sonda daha çox yavaşlayır)
    baslangicX: 0.475,      // göndərənin fotosunda çıxma nöqtəsi (eninə nisbətən)
    baslangicY: 0.58,       // göndərənin fotosunda çıxma nöqtəsi (hündürlüyünə nisbətən)
    yedekBaslangicX: 1.78,  // göndərən tapılmasa: alanın fotosuna nisbətən çıxma nöqtəsi
    yedekBaslangicY: 0.58,
    baslangicOlcu: 0.81,    // çıxan anda uçuş ölçüsünün neçə hissəsi
    dogmaMs: 220,           // 0.81 → 1.0 böyümə müddəti
    ucusOran: 1.375,        // uçuş eni / qonmuş eni  (0.44 / 0.32)
    kicilmeBaslaMs: 3400,   // kiçilmənin başlanğıcı
    kicilmeMs: 1300,        // kiçilmə müddəti (1.0 → 1/ucusOran)

    // İstəyə bağlı üzmə kadrları (boşdursa qurbaga.png istifadə olunur)
    ucusKadrlar: [],
    ucusKadrMs: 1450,       // üzmə dövrünün müddəti

    sonAciMin: 0, sonAciMax: 360,    // hər atılanda təsadüfi son bucaq (tam çevrə)

    yerMinX: 0.15, yerMaxX: 0.85,    // foto üzərində düşə biləcəyi sahə
    yerMinY: 0.12, yerMaxY: 0.85,

    // Limit YOXDUR: çoxlu atılanda hamısı qalır.
    // Sonuncu qonandan kalmaSaniye sonra əvvəlkilər ən əvvəl atılandan başlayaraq TƏK-TƏK solur.
    // Ən son atılan solmur — yeni hədiyyə atılana qədər qalır.
    kalmaSaniye: 12,
    kohneSolmaSaniye: 1.8,   // hər birinin solma müddəti
    solmaUmumiMs: 4000,      // bütün yığının tam solması təxminən bu qədər çəkir
    omurSaniye: 30,          // bazada qeydin saxlanma müddəti
    digerSolmaSaniye: 3.5,
    solduranlar: [
      'opus', 'pomidor', 'gul', 'ciyelek', 'meymun',
      'yumurta', 'tort', 'urey', 'urek', 'tac', 'buz', 'alov', 'su'
    ],
    soldurmayanlar: ['klip', 'mahni', 'musiqi', 'ses', 'mesaj', 'gizli']
  };

  /* ------------------------------------------------------------------ *
   *  Köməkçilər
   * ------------------------------------------------------------------ */
  function rand(a, b) { return a + Math.random() * (b - a); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function now() { return (global.performance && performance.now) ? performance.now() : Date.now(); }

  // Uçuşun irəliləməsi (0..1): əvvəldə sürətli, sonda yavaş-yavaş dayanır (videodan ölçülüb)
  function irelileme(ms) {
    var tau = clamp(ms / CFG.ucusMs, 0, 1);
    return 1 - Math.pow(1 - tau, CFG.yavaslama);
  }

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
  var kadrEn = {};   // üzmə kadrlarının hündürlük/en nisbəti
  function preloadImage() {
    if (!preImg) {
      preImg = new Image();
      preImg.onload = function () {
        if (preImg.naturalWidth) CFG.aspect = preImg.naturalHeight / preImg.naturalWidth;
      };
      preImg.src = CFG.img;
    }
    (CFG.ucusKadrlar || []).forEach(function (src) {
      if (kadrEn[src] !== undefined) return;
      kadrEn[src] = 0;
      var im = new Image();
      im.onload = function () { if (im.naturalWidth) kadrEn[src] = im.naturalHeight / im.naturalWidth; };
      im.src = src;
    });
  }
  preloadImage();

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
      var a = getAudio(src || CFG.ses).cloneNode(true);
      a.volume = clamp(volume == null ? CFG.volume : volume, 0, 1);
      var p = a.play();
      if (p && p.catch) p.catch(function () {});
    } catch (e) {}
  }

  /* ------------------------------------------------------------------ *
   *  Avatar tapma (çiyelek.js ilə eyni)
   * ------------------------------------------------------------------ */
  function fotoOf(el) {
    if (!el) return null;
    if (el.classList && el.classList.contains('foto')) return el;
    return el.querySelector('.foto') || el;
  }

  function gorunur(el) {
    if (!el || el.isConnected === false) return false;
    var r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) return false;
    if (r.right < 0 || r.bottom < 0 || r.left > innerWidth || r.top > innerHeight) return false;
    var p = el, n = 0;
    while (p && n++ < 8) {
      var cs = window.getComputedStyle(p);
      if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) < 0.05) return false;
      p = p.parentElement;
    }
    return true;
  }

  function sekilUrl(el) {
    if (!el) return '';
    if (el.tagName === 'IMG') return el.currentSrc || el.src || '';
    var b = (el.style && el.style.backgroundImage) || window.getComputedStyle(el).backgroundImage || '';
    var m = /url\((['"]?)(.*?)\1\)/.exec(b);
    return m ? m[2] : '';
  }

  function eyniSekil(a, b) {
    if (!a || !b) return false;
    if (a === b) return true;
    if (a.length < 8 || b.length < 8) return false;
    return a.slice(-b.length) === b || b.slice(-a.length) === a;
  }

  function avatarTap(uid) {
    if (!uid) return null;
    var s = String(uid).replace(/"/g, '');

    var ortaList = document.querySelectorAll('.orta[data-uid="' + s + '"]');
    for (var i = ortaList.length - 1; i >= 0; i--) {
      var ofoto = fotoOf(ortaList[i]);
      if (gorunur(ofoto)) return ofoto;
    }

    var yerEl = document.querySelector('.yer.dolu[data-uid="' + s + '"]');
    if (yerEl) {
      var yerSekil = sekilUrl(fotoOf(yerEl));
      if (yerSekil) {
        var butunOrta = document.querySelectorAll('#masa .orta');
        for (var j = butunOrta.length - 1; j >= 0; j--) {
          var mf = fotoOf(butunOrta[j]);
          if (gorunur(mf) && eyniSekil(sekilUrl(mf), yerSekil)) return mf;
        }
      }
    }

    var yerList = document.querySelectorAll('.yer[data-uid="' + s + '"]');
    for (var k = yerList.length - 1; k >= 0; k--) {
      var yf = fotoOf(yerList[k]);
      if (gorunur(yf)) return yf;
    }

    return yerEl ? fotoOf(yerEl) : null;
  }

  /* ------------------------------------------------------------------ *
   *  Qatlar (uçuş qatı yuxarıda, qonmuş qurbağalar aşağıda)
   * ------------------------------------------------------------------ */
  var layer = null, landLayer = null;
  function makeLayer(z, attr) {
    var l = document.createElement('div');
    l.setAttribute(attr, '');
    l.style.cssText =
      'position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;' +
      'overflow:hidden;z-index:' + z + ';';
    document.body.appendChild(l);
    return l;
  }
  function getLayer() {
    if (!layer || !layer.isConnected) layer = makeLayer(CFG.zIndex, 'data-qurbaga-layer');
    return layer;
  }
  function getLandLayer() {
    if (!landLayer || !landLayer.isConnected) landLayer = makeLayer(CFG.landZIndex, 'data-qurbaga-land-layer');
    return landLayer;
  }

  /* ------------------------------------------------------------------ *
   *  Qurbağaların siyahısı (atılma ardıcıllığı ilə) və əsas dövr
   * ------------------------------------------------------------------ */
  var frogs = [];
  var rafId = 0;
  var solmaPlanlari = {};

  function loop() {
    var t = now();
    for (var i = frogs.length - 1; i >= 0; i--) {
      var f = frogs[i];
      if (!f.uid && !f.target.isConnected) { destroy(f); continue; }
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

  function fadeOut(f, ms) {
    if (f.dying) return;
    f.dying = now();
    f.dyingMs = ms || 350;
  }

  /* ------------------------------------------------------------------ *
   *  Solma (çiyelek.js ilə eyni prinsip)
   * ------------------------------------------------------------------ */
  function qurbagaSolsun(uid, saniye, sonuSaxla) {
    if (!uid) return;
    var s = String(uid);
    if (solmaPlanlari[s]) { clearTimeout(solmaPlanlari[s]); delete solmaPlanlari[s]; }
    // Həm artıq qonmuş, həm də hələ uçuşda olan qurbağaları tapır
    var aktiv = frogs.filter(function (f) { return f.uid === s && !f.dying; });
    if (sonuSaxla && aktiv.length) aktiv.pop();   // ən son atılan qalır
    if (!aktiv.length) return;

    var addim = clamp(CFG.solmaUmumiMs / Math.max(1, aktiv.length), 90, 350);
    var ms = (saniye || CFG.kohneSolmaSaniye) * 1000;
    aktiv.forEach(function (f, novbe) {
      setTimeout(function () { fadeOut(f, ms); }, novbe * addim);
    });
  }

  // Hər yeni qurbağa qonanda sayğac sıfırlanır; sonuncudan kalmaSaniye sonra hamısı tək-tək solur
  function solmaPlanla(uid) {
    if (!uid) return;
    var s = String(uid);
    if (solmaPlanlari[s]) clearTimeout(solmaPlanlari[s]);
    solmaPlanlari[s] = setTimeout(function () {
      delete solmaPlanlari[s];
      qurbagaSolsun(s, CFG.kohneSolmaSaniye, true);
    }, CFG.kalmaSaniye * 1000);
  }

  function silDerhal(uid) {
    if (!uid) return;
    var s = String(uid);
    if (solmaPlanlari[s]) { clearTimeout(solmaPlanlari[s]); delete solmaPlanlari[s]; }
    frogs.filter(function (f) { return f.uid === s; }).forEach(destroy);
  }

  /* ------------------------------------------------------------------ *
   *  Bir qurbağa yaratmaq
   *  Koordinatlar alanın avatarının ölçüsünə nisbətdədir: (0,0) sol-üst, (1,1) sağ-alt.
   *  opts: uid, from, rx, ry, w, aci, baslangic (ms), oturmus, mute, volume, stayMs
   * ------------------------------------------------------------------ */
  function spawn(target, opts, delay) {
    var r = target.getBoundingClientRect();
    if (!r.width) return null;

    var from = resolve(opts.from);
    var fx = (opts.rx != null) ? opts.rx : rand(CFG.yerMinX, CFG.yerMaxX);
    var fy = (opts.ry != null) ? opts.ry : rand(CFG.yerMinY, CFG.yerMaxY);
    var wFrac = (opts.w != null) ? opts.w : rand(CFG.sizeMin, CFG.sizeMax);
    var sonAci = (opts.aci != null) ? opts.aci : rand(CFG.sonAciMin, CFG.sonAciMax);

    // çıxma nöqtəsi: göndərənin fotosunda (videodakı kimi 0.475 / 0.58)
    var x0, y0;
    if (from && from !== target) {
      var fr = from.getBoundingClientRect();
      x0 = ((fr.left + fr.width * CFG.baslangicX) - r.left) / r.width;
      y0 = ((fr.top + fr.height * CFG.baslangicY) - r.top) / r.height;
    } else {
      x0 = CFG.yedekBaslangicX;
      y0 = CFG.yedekBaslangicY;
    }

    var el = document.createElement('img');
    el.src = CFG.img;
    el.alt = '';
    el.draggable = false;
    el.style.cssText =
      'position:absolute;left:0;top:0;opacity:0;will-change:transform,opacity;' +
      'user-select:none;-webkit-user-drag:none;transform-origin:50% 50%;';
    getLayer().appendChild(el);

    var total = CFG.ucusMs;
    var t = now();
    var f = {
      el: el, target: target, uid: opts.uid ? String(opts.uid) : null,
      total: total,
      start: opts.oturmus ? (t - total - 1) : (t + (delay || 0) - (opts.baslangic || 0)),
      wFrac: wFrac,
      sonAci: sonAci,
      x0: x0, y0: y0,
      fx: fx, fy: fy,
      stayMs: opts.stayMs != null ? opts.stayMs : CFG.stayMs,
      mute: !!opts.mute || !!opts.oturmus, volume: opts.volume,
      oturmus: !!opts.oturmus,
      kadr: -1, aspect: 0,
      dying: 0, dyingMs: 350, landed: false
    };
    frogs.push(f);
    return f;
  }

  /* ------------------------------------------------------------------ *
   *  Hər kadr yenilənmə
   * ------------------------------------------------------------------ */
  function update(f, t) {
    var el = f.el;

    // solma bitibsə sil (foto görünməzdirsə də)
    if (f.dying && (t - f.dying) / f.dyingMs >= 1) { destroy(f); return; }

    var el_t = t - f.start;
    if (el_t < 0) return;                          // gecikmə gözlənilir

    var tgt = f.uid ? avatarTap(f.uid) : f.target;
    if (!tgt || (f.uid && !gorunur(tgt))) { el.style.visibility = 'hidden'; return; }
    el.style.visibility = 'visible';

    // ---- qonma anı (uçuş bitdi) ----
    if (el_t >= f.total && !f.landed) {
      f.landed = true;
      getLandLayer().appendChild(el);                  // qonanda aşağı qata keçir
      if (!f.mute) playSound(f.volume, CFG.sesDus);    // düşmə səsi
      if (f.uid && !f.dying) solmaPlanla(f.uid);
      if (f.stayMs > 0) f.dieAt = t + f.stayMs;
    }

    // ---- üzmə kadrları (istəyə bağlı): uçuşda kadrlar, kiçilmə başlayanda qurbaga.png ----
    var kadrlar = CFG.ucusKadrlar;
    if (kadrlar && kadrlar.length && el_t < CFG.kicilmeBaslaMs) {
      var ki = Math.floor((el_t % CFG.ucusKadrMs) / CFG.ucusKadrMs * kadrlar.length);
      if (f.kadr !== ki) {
        f.kadr = ki;
        el.src = kadrlar[ki];
        f.aspect = kadrEn[kadrlar[ki]] || 0;
      }
    } else if (f.kadr !== -1) {
      f.kadr = -1;
      el.src = CFG.img;
      f.aspect = 0;
    }

    var r = tgt.getBoundingClientRect();

    // ---- yer: göndərəndən düz xətlə, sonda yavaşlayaraq ----
    var u = irelileme(el_t);
    var x = lerp(f.x0, f.fx, u);
    var y = lerp(f.y0, f.fy, u);

    // ---- fırlanma: 0° (dik) → sonAci, saat əqrəbi istiqamətində, yolla eyni əyri ilə ----
    var ang = f.sonAci * u;

    // ---- ölçü: 0.81 → 1.0 böyüyür, sonda qonma ölçüsünə (1/ucusOran) kiçilir ----
    var sc = lerp(CFG.baslangicOlcu, 1, clamp(el_t / CFG.dogmaMs, 0, 1));
    var k = clamp((el_t - CFG.kicilmeBaslaMs) / CFG.kicilmeMs, 0, 1);
    k = k * k * (3 - 2 * k);
    sc *= lerp(1, 1 / CFG.ucusOran, k);

    var w = r.width * f.wFrac * CFG.ucusOran * sc;
    var h = w * (f.aspect || CFG.aspect);

    var opacity = 1;
    if (f.dieAt && t > f.dieAt) fadeOut(f);
    if (f.dying) {
      var fk = (t - f.dying) / f.dyingMs;               // xətti solma
      opacity *= 1 - clamp(fk, 0, 1);
    }

    var px = r.left + x * r.width;
    var py = r.top + y * r.height;
    el.style.width = w + 'px';
    el.style.height = h + 'px';
    el.style.opacity = opacity;
    el.style.transform =
      'translate3d(' + (px - w / 2) + 'px,' + (py - h / 2) + 'px,0) ' +
      'rotate(' + ang + 'deg)';
  }

  /* ------------------------------------------------------------------ *
   *  İctimai API
   * ------------------------------------------------------------------ */
  function send(target, opts) {
    opts = opts || {};
    var el = resolve(target);
    if (!el) return null;
    preloadImage();

    var count = Math.max(1, opts.count | 0 || 1);
    var made = [];
    for (var i = 0; i < count; i++) {
      var f = spawn(el, opts, i * 180);
      if (f) made.push(f);
    }
    if (!made.length) return null;

    if (!opts.mute && !opts.oturmus && !(opts.baslangic > 500)) playSound(opts.volume);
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
    solsun: qurbagaSolsun,
    preload: function () { preloadImage(); getAudio(CFG.ses); getAudio(CFG.sesDus); }
  };

  /* Hədiyyə reyestri */
  Qurbaga.hediyye = {
    id: 'qurbaga',
    ad: 'Qurbağa',
    qiymet: 2,
    ikon: CFG.img,
    ses: CFG.ses,
    sesAt: CFG.ses,
    sesDus: CFG.sesDus,
    oynat: function (target, opts) { return send(target, opts); }
  };
  global.Hediyyeler = global.Hediyyeler || {};
  global.Hediyyeler.qurbaga = Qurbaga.hediyye;

  /* ------------------------------------------------------------------ *
   *  Hədiyyələr pəncərəsinə qeydiyyat + Firebase sinxronu
   * ------------------------------------------------------------------ */
  var HD = Qurbaga.hediyye;
  HD.baha = 2;
  HD.sira = 8;
  HD.sekil = CFG.img;
  HD.sekiller = [CFG.img];

  var db = null, serverOfset = 0, goruldu = {}, gozleyen = [];
  var digerAcilanlar = {}, ilkBazaOxundu = false;

  function serverVaxt() { return Date.now() + serverOfset; }

  function menimUid() {
    try {
      var c = JSON.parse(localStorage.getItem('currentUser'));
      return c && c.docId ? String(c.docId) : null;
    } catch (e) { return null; }
  }

  // p: { rx, ry, w, aci, baslangic, oturmus }
  function lokalGoster(alanUid, gonderenUid, p) {
    var t = avatarTap(alanUid);
    if (!t) return;
    var from = (gonderenUid && String(gonderenUid) !== String(alanUid)) ? avatarTap(gonderenUid) : null;
    p = p || {};
    send(t, {
      uid: String(alanUid), from: from,
      rx: p.rx, ry: p.ry, w: p.w, aci: p.aci,
      baslangic: p.baslangic, oturmus: p.oturmus
    });
  }

  function yaz(alanUid, gonderenUid, p, paketId) {
    var uidStr = String(alanUid);
    goruldu[uidStr + '_' + paketId] = true;
    if (!db) { gozleyen.push([uidStr, gonderenUid, p, paketId]); return; }
    db.set(db.ref(db.rtdb, db.yol + '/' + uidStr + '/qurbaga/' + paketId), {
      id: paketId,
      kimden: gonderenUid ? String(gonderenUid) : '',
      rx: p.rx,
      ry: p.ry,
      w: p.w,
      aci: p.aci,
      vaxt: db.serverTimestamp()
    }).catch(function (e) { console.warn('Qurbaga: bazaya yazılmadı', e); });
  }

  function bazadanGoster(uid, g, deneme, son) {
    deneme = deneme || 0;
    var uidStr = String(uid);
    if (!avatarTap(uidStr)) {
      if (deneme < 25) setTimeout(function () { bazadanGoster(uidStr, g, deneme + 1, son); }, 300);
      return;
    }

    var yas = typeof g.vaxt === 'number' ? Math.max(0, (serverVaxt() - g.vaxt) / 1000) : 0;
    if (yas >= CFG.omurSaniye && !son) return;   // ən son atılan həmişə göstərilir

    var p = { rx: g.rx, ry: g.ry, w: g.w, aci: g.aci };
    if (son && yas >= CFG.omurSaniye) p.oturmus = true;
    else if (yas * 1000 >= CFG.ucusMs) p.oturmus = true;   // uçuş çoxdan bitib
    else p.baslangic = yas * 1000;

    lokalGoster(uidStr, g.kimden || uidStr, p);
  }

  function dinle() {
    db.onValue(db.ref(db.rtdb, '.info/serverTimeOffset'), function (s) { serverOfset = s.val() || 0; });
    db.onValue(db.ref(db.rtdb, db.yol), function (snap) {
      var data = snap.val() || {};
      var aktivUidler = {};

      Object.keys(data).forEach(function (uid) {
        var uNode = data[uid] || {};

        // Başqa oyunçu bu istifadəçiyə şəkil-üstü hədiyyə atıbsa, qurbağalar tədricən solsun
        Object.keys(uNode).forEach(function (tip) {
          if (tip === 'qurbaga' || CFG.soldurmayanlar.indexOf(tip) >= 0) return;
          var tNode = uNode[tip];
          if (!tNode || typeof tNode !== 'object') return;
          var acarlar = tNode.vaxt ? ['tek_' + tNode.vaxt] : Object.keys(tNode);
          acarlar.forEach(function (k) {
            var aç = uid + '_' + tip + '_' + k;
            if (digerAcilanlar[aç]) return;
            digerAcilanlar[aç] = true;
            if (!ilkBazaOxundu) return;
            var obj = tNode.vaxt ? tNode : tNode[k];
            var yas = (obj && typeof obj.vaxt === 'number') ? (serverVaxt() - obj.vaxt) / 1000 : 0;
            if (yas < 6) {
              qurbagaSolsun(uid, CFG.digerSolmaSaniye);
              setTimeout(function () {
                if (db) db.remove(db.ref(db.rtdb, db.yol + '/' + uid + '/qurbaga')).catch(function () {});
              }, (CFG.digerSolmaSaniye + 1) * 1000);
            }
          });
        });

        var node = uNode.qurbaga;
        if (!node) return;
        aktivUidler[uid] = true;

        // köhnə tək-qeyd formatı
        if (node.vaxt) {
          var tekAcar = uid + '_' + (node.id || node.vaxt);
          if (!goruldu[tekAcar]) {
            goruldu[tekAcar] = true;
            bazadanGoster(uid, node, 0, true);
          }
          return;
        }

        var paketIdler = Object.keys(node).sort();
        var sonId = paketIdler[paketIdler.length - 1];
        paketIdler.forEach(function (paketId) {
          var g = node[paketId];
          if (!g || !g.vaxt) return;
          var acar = uid + '_' + paketId;

          // köhnəlmiş (və artıq ən son olmayan) qeydləri bazadan təmizlə
          if (paketId !== sonId && typeof g.vaxt === 'number' &&
              (serverVaxt() - g.vaxt) / 1000 > CFG.omurSaniye) {
            db.remove(db.ref(db.rtdb, db.yol + '/' + uid + '/qurbaga/' + paketId)).catch(function () {});
            return;
          }

          if (goruldu[acar]) return;
          goruldu[acar] = true;
          bazadanGoster(uid, g, 0, paketId === sonId);
        });
      });

      ilkBazaOxundu = true;

      // oyunçu masadan çıxıbsa / yer dəyişibsə hamıda sil
      Object.keys(goruldu).forEach(function (acar) {
        var uid = acar.split('_')[0];
        if (!aktivUidler[uid]) {
          delete goruldu[acar];
          silDerhal(uid);
        }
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

    for (var i = 0; i < say; i++) {
      (function (n) {
        setTimeout(function () {
          var p = {
            rx: rand(CFG.yerMinX, CFG.yerMaxX),
            ry: rand(CFG.yerMinY, CFG.yerMaxY),
            w: rand(CFG.sizeMin, CFG.sizeMax),
            aci: rand(CFG.sonAciMin, CFG.sonAciMax)   // hər atılanda yeni təsadüfi son bucaq
          };
          var paketId = Date.now() + '_' + n + '_' + Math.random().toString(36).slice(2, 6);
          if (!(opts && opts.yalnizLokal)) yaz(uid, gonderenUid, p, paketId);
          lokalGoster(uid, gonderenUid || uid, p);
        }, n * 400);
      })(i);
    }
    return Promise.resolve();
  };

  // Başqa şəkil-üstü hədiyyə (opus, pomidor, gül, çiyələk, meymun və s.) atılanda qurbağalar solsun
  function solduranHediyyedir(h) {
    if (!h || h.id === 'qurbaga') return false;
    if (CFG.soldurmayanlar.indexOf(h.id) >= 0) return false;
    if (CFG.solduranlar.indexOf(h.id) >= 0) return true;
    return h.sekilUstu !== false;
  }

  function digeriniSar(h) {
    if (!h || h.__qurbagaSarilmis || typeof h.gonder !== 'function') return h;
    if (!solduranHediyyedir(h)) return h;
    var orig = h.gonder;
    h.gonder = function (hedefOyuncu) {
      if (hedefOyuncu && hedefOyuncu.uid) {
        var u = String(hedefOyuncu.uid);
        qurbagaSolsun(u, CFG.digerSolmaSaniye);
        if (db) {
          setTimeout(function () {
            db.remove(db.ref(db.rtdb, db.yol + '/' + u + '/qurbaga')).catch(function () {});
          }, (CFG.digerSolmaSaniye + 1) * 1000);
        }
      }
      return orig.apply(this, arguments);
    };
    h.__qurbagaSarilmis = true;
    return h;
  }

  function hamisiniSar() {
    (global.HediyyelerBaza || []).forEach(digeriniSar);
    if (global.Hediyyeler && typeof global.Hediyyeler === 'object') {
      Object.keys(global.Hediyyeler).forEach(function (k) { digeriniSar(global.Hediyyeler[k]); });
    }
  }

  // Katalogə qoş (sonradan yüklənən hədiyyələri də tutur)
  function qeydiyyat() {
    hamisiniSar();
    if (typeof global.HediyyeElaveEt !== 'function') return false;

    var origElave = global.HediyyeElaveEt;
    if (!origElave.__qurbagaSarilmis) {
      var yeni = function (h) {
        digeriniSar(h);
        return origElave.apply(this, arguments);
      };
      yeni.__qurbagaSarilmis = true;
      global.HediyyeElaveEt = yeni;
    }

    global.HediyyeElaveEt(HD);
    return true;
  }

  if (!qeydiyyat()) {
    var cehd = 0;
    var iv = setInterval(function () {
      if (qeydiyyat() || ++cehd > 50) clearInterval(iv);
    }, 200);
  }
  // Hədiyyələr səhifədə fərqli ardıcıllıqla yüklənərsə əlavə yoxlama
  setTimeout(hamisiniSar, 800);
  setTimeout(hamisiniSar, 2500);

  global.Qurbaga = Qurbaga;
  if (typeof module !== 'undefined' && module.exports) module.exports = Qurbaga;
})(typeof window !== 'undefined' ? window : this);
