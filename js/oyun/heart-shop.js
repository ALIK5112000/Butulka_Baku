(function () {
  const IMG = 'images/bonus/';
  const PACKS = [
    { top: 'PREMIUM<br>İCAZƏNAMƏ', icon: '🎟️', img: 'premium.png', btn: 'Təfərrüatlar', color: 'blue' },
    { top: '<b>VIP</b><small>STATUS</small>', icon: '👑', img: 'vip.png', btn: 'Təfərrüatlar', color: 'blue' },
    { hearts: 14000, bonus: 40, icon: '🧰', img: 'sandiq.png', btn: '10000', color: 'green', tag: ['Ən yaxşı təklif', 'pink'] },
    { hearts: 6500, bonus: 30, icon: '🛢️', img: 'cellek.png', btn: '5000', color: 'green' },
    { hearts: 1200, bonus: 20, icon: '🏺', img: 'qazan.png', btn: '1000', color: 'green', tag: ['Ən yaxşı', 'purple'] },
    { hearts: 575, bonus: 15, icon: '👝', img: 'kise.png', btn: '500', color: 'green' },
    { hearts: 270, bonus: 8, icon: '🎁', img: 'hediyye.png', btn: '250', color: 'green' },
    { hearts: 300, icon: '❤️', img: 'urekler.png', btn: 'Götür', color: 'cyan', tag: ['Pulsuz', 'purple'], free: true }
  ];

  // ===== Üslub (qara-qızıl pəncərə) =====
  if (!document.getElementById('hs-style')) {
    const st = document.createElement('style');
    st.id = 'hs-style';
    st.textContent = `
body .hs-overlay{position:fixed;inset:0;z-index:99990;display:none;align-items:center;justify-content:center;background:rgba(0,0,0,.62)}
body .hs-overlay.open{display:flex;opacity:1;visibility:visible;pointer-events:auto}
body .hs-overlay .hs-modal{position:relative;width:min(94vw,430px);max-height:92vh;display:flex;flex-direction:column;box-sizing:border-box;padding:12px 11px 13px;border-radius:22px;border:2px solid #6e5646;
  background:radial-gradient(120% 60% at 15% 0%,rgba(150,105,70,.18),transparent 60%),radial-gradient(90% 50% at 100% 80%,rgba(150,105,70,.14),transparent 60%),linear-gradient(165deg,#1f1b21,#121014);
  box-shadow:0 10px 40px rgba(0,0,0,.7),inset 0 0 0 1px rgba(255,210,160,.10);transform:none}
body .hs-overlay .hs-close{position:absolute;top:-14px;right:-8px;width:46px;height:46px;padding:0;border:0;background:url(${IMG}baglamaq.png?v=1) center/contain no-repeat;font-size:0;color:transparent;cursor:pointer;z-index:5;box-shadow:none}
body .hs-overlay .hs-title{text-align:center;font:700 22px/1.2 Arial,sans-serif;color:#ead9bf;margin:2px 0 12px;text-shadow:0 2px 3px rgba(0,0,0,.6)}
body .hs-overlay .hs-scroll{overflow-y:auto;overflow-x:hidden;-webkit-overflow-scrolling:touch;padding-top:12px;margin-top:-6px}
body .hs-overlay .hs-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:9px}
body .hs-overlay .hs-card{position:relative;display:flex;flex-direction:column;align-items:center;box-sizing:border-box;aspect-ratio:285/445;padding:9px 6px 8px;border-radius:14px;border:2px solid #8b6c58;
  background:linear-gradient(180deg,#27232b,#16131a);box-shadow:inset 0 0 0 1px rgba(255,205,160,.12),0 3px 8px rgba(0,0,0,.5);overflow:visible}
body .hs-overlay .hs-top{min-height:2.5em;text-align:center;color:#f2e4cf;font:700 22px/1.1 Arial,sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;white-space:nowrap}
body .hs-overlay .hs-top small{display:block;font-size:12px;font-weight:700;color:#e3d3bb;margin-top:3px;letter-spacing:.2px}
body .hs-overlay .hs-top .hs-h{width:.8em;height:.8em;margin-right:5px;vertical-align:-1px}
body .hs-overlay .hs-top.gold{color:#dfb67a;font-size:13px;letter-spacing:.3px;text-transform:uppercase}
body .hs-overlay .hs-top.gold b{font-size:19px}
body .hs-overlay .hs-top.gold small{color:#dfb67a;font-size:14px;margin-top:0}
body .hs-overlay .hs-card.big .hs-top{visibility:hidden}
body .hs-overlay .hs-img{flex:1;min-height:0;width:100%;display:flex;align-items:center;justify-content:center;font-size:44px}
body .hs-overlay .hs-img img{max-width:100%;max-height:100%;object-fit:contain;display:block;pointer-events:none}
body .hs-overlay .hs-card.big .hs-img{margin-top:-18px}
body .hs-overlay .hs-card.big .hs-img img{transform:scale(1.18)}
body .hs-overlay .hs-btn{width:100%;box-sizing:border-box;padding:7px 2px;border-radius:9px;font:700 17px Arial,sans-serif;cursor:pointer;margin-top:4px}
body .hs-overlay .hs-btn.blue{background:linear-gradient(#f3d9a8,#cf9f62);border:1px solid #f7e4be;color:#4b3120;font-size:15px;box-shadow:0 2px 4px rgba(0,0,0,.5)}
body .hs-overlay .hs-btn.green,body .hs-overlay .hs-btn.cyan{background:linear-gradient(#5d5d69,#2c2c37);border:2px solid #cfcfda;color:#f4ead8;outline:2px dotted rgba(255,255,255,.35);outline-offset:-5px;box-shadow:0 2px 4px rgba(0,0,0,.55)}
body .hs-overlay .hs-card.big .hs-btn.green{background:linear-gradient(#2d7d5a,#15513a);border:2px solid #c9a47a;color:#fff;outline:0}
body .hs-overlay .hs-tag{position:absolute;top:-2px;left:50%;transform:translateX(-50%);width:94%;box-sizing:border-box;text-align:center;padding:4px 2px 6px;font:700 11px Arial,sans-serif;color:#f1e2c4;
  background:linear-gradient(#21614a,#143a2d);border:1px solid #b79266;border-radius:4px 4px 12px 12px;z-index:2;white-space:nowrap}
body .hs-overlay .hs-tag.purple{display:none}
body .hs-overlay .hs-card.free .hs-tag.purple{display:block;top:-13px;width:auto;padding:3px 9px;background:#2b2731;border:1px solid #6f6470;border-radius:8px;color:#e8dccb}
body .hs-overlay .hs-sellers{position:relative;margin-top:13px;padding:13px 40px 13px 12px;text-align:center;font:700 22px Arial,sans-serif;color:#e4d1b3;border-radius:12px;border:2px solid #7e6454;
  background:linear-gradient(#5f4e46,#3a2e29);box-shadow:0 2px 6px rgba(0,0,0,.5);cursor:pointer}
body .hs-overlay .hs-sellers::after{content:'›';position:absolute;right:22px;top:50%;transform:translateY(-52%);font-size:30px;line-height:1}
`;
    document.head.appendChild(st);
  }

  const HEART = '<svg class="hs-h" viewBox="0 0 24 24"><path fill="#e63946" d="M12 21s-8-5.2-8-11a4.6 4.6 0 0 1 8-3 4.6 4.6 0 0 1 8 3c0 5.8-8 11-8 11z"/><path fill="#ff9aa2" opacity=".7" d="M7 8.2a2.3 2.3 0 0 1 3-1.3c-1.6-.2-2.8.5-3 1.3z"/></svg>';

  const ov = document.createElement('div');
  ov.className = 'hs-overlay';
  ov.innerHTML = '<div class="hs-modal"><button class="hs-close">×</button><div class="hs-title">Ürəklər satın al</div><div class="hs-scroll"><div class="hs-grid"></div><div class="hs-sellers">Satıcılardan al</div></div></div>';
  const grid = ov.querySelector('.hs-grid');

  PACKS.forEach(p => {
    const c = document.createElement('div');
    const best = !!(p.tag && p.tag[1] === 'pink');
    c.className = 'hs-card' + (best ? ' big' : '') + (p.free ? ' free' : '');
    const top = p.hearts
      ? '<div class="hs-top"><span>' + HEART + p.hearts + '</span>' + (p.bonus ? '<small>' + p.bonus + '% BONUS</small>' : '') + '</div>'
      : '<div class="hs-top gold">' + p.top + '</div>';
    const img = p.img
      ? '<img src="' + IMG + p.img + '?v=1" alt="" onerror="this.replaceWith(document.createTextNode(\'' + p.icon + '\'))">'
      : p.icon;
    c.innerHTML = (p.tag ? '<div class="hs-tag ' + p.tag[1] + '">' + p.tag[0] + '</div>' : '') + top +
      '<div class="hs-img">' + img + '</div><button class="hs-btn ' + p.color + '">' + p.btn + '</button>';
    // satın alma / pulsuz götürmə məntiqi sonra bu hadisəyə bağlanacaq
    c.querySelector('button').onclick = () => window.dispatchEvent(new CustomEvent('hearts:buy', { detail: p }));
    grid.appendChild(c);
  });

  let openedAt = 0;
  const open = () => { openedAt = Date.now(); ov.classList.add('open'); };
  const close = () => ov.classList.remove('open');
  ov.querySelector('.hs-close').onclick = close;
  ov.addEventListener('click', e => { if (e.target === ov && Date.now() - openedAt > 500) close(); });
  document.body.appendChild(ov);

  // Üst panelin üstünü hansısa qat örtsə belə işləsin deyə: toxunuşun koordinatına baxırıq
  function inside(el, x, y) {
    if (!el) return false;
    var r = el.getBoundingClientRect();
    if (!r.width || !r.height) return false;
    return x >= r.left - 10 && x <= r.right + 10 && y >= r.top - 10 && y <= r.bottom + 10;
  }
  var lastOpen = 0;
  function check(e) {
    if (ov.classList.contains('open')) return;
    if (Date.now() - lastOpen < 400) return;
    var x = e.clientX, y = e.clientY;
    if (inside(document.getElementById('urekBtn'), x, y) || inside(document.getElementById('urekSayi'), x, y)) {
      lastOpen = Date.now();
      open();
    }
  }
  window.addEventListener('click', check, true);

  window.HeartShop = { open, close };

  // TEST: fayl yükləndiyini göstərir (təsdiqləndikdən sonra silin)
  var tt = document.createElement('div');
  tt.textContent = 'heart-shop v4 yükləndi';
  tt.style.cssText = 'position:fixed;bottom:70px;left:50%;transform:translateX(-50%);background:#222;color:#fff;padding:6px 12px;border-radius:8px;font:13px Arial;z-index:100000';
  document.body.appendChild(tt);
  setTimeout(function () { tt.remove(); }, 3000);
})();
