/* ortaq.js — hediyye.js-dən ayrılıb (js/oyun/hediyye/). Kod dəyişdirilməyib, yalnız import/export əlavə olunub. */
import { cariOyuncu } from "../yardimci.js";
import { OTURAN_SEKIL, SEKIL_PAPKA } from "./ayarlar.js";

export const UREK = '<svg viewBox="0 0 24 22"><path d="M12 21C5 16 1 12 1 7.2A5.2 5.2 0 0 1 12 4.5 5.2 5.2 0 0 1 23 7.2C23 12 19 16 12 21z" fill="#dc5a22"/></svg>';

export const GEM = '<svg viewBox="0 0 24 22"><path d="M6 1h12l5 6-11 14L1 7z" fill="#3aa0ff"/><path d="M1 7h22M6 1l3 6 3 14M18 1l-3 6-3 14M9 7h6" fill="none" stroke="#bfe3ff" stroke-width="1"/></svg>';

export const STAR = '<svg viewBox="0 0 24 24"><path d="M12 2l3 6.5 7 .9-5.2 4.8 1.4 7L12 17.8 5.8 21.2l1.4-7L2 9.4l7-.9z" fill="#ffd54a"/></svg>';

export const esc = t => String(t == null ? "" : t).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export const gorsel = g => g.img
  ? '<img src="' + g.img + '" alt="" onerror="this.replaceWith(document.createTextNode(\'' + g.e + '\'))">'
  : g.e;

export function gorselStk(g) {
  const src = OTURAN_SEKIL[g.id];
  if (!src) return gorsel(g);
  return '<img src="' + src + '" alt="" onerror="this.onerror=function(){this.replaceWith(document.createTextNode(\'' + g.e + '\'))};this.src=\'' + g.img + '\'">';
}

/* variantlı hədiyyə (topaz, gül, soska): v = variantlar siyahısındakı sıra nömrəsi; yoxsa adi şəkil */
export const gorselV = (g, v) => (g.variantlar && v != null && g.variantlar[v])
  ? gorsel({ img: SEKIL_PAPKA + g.variantlar[v], e: g.e })
  : gorsel(g);

export const num = v => Number(v) || 0;

export const MEN = (cariOyuncu() || {}).docId || null;

export let tT = null;

export function toast(msg) {
  let t = document.getElementById("hdToast");
  if (!t) { t = document.createElement("div"); t.id = "hdToast"; t.className = "hd-t"; document.body.appendChild(t); }
  t.textContent = msg; t.style.display = "block";
  clearTimeout(tT); tT = setTimeout(() => { t.style.display = "none"; }, 2600);
}

export const HD_DEBUG = false;

export function dbg(m) {
  if (!HD_DEBUG) return;
  console.log("[hediyye]", m);
  let b = document.getElementById("hdDbg");
  if (!b) {
    b = document.createElement("div"); b.id = "hdDbg";
    b.style.cssText = "position:fixed;left:1vw;top:13vw;z-index:20001;max-width:74vw;pointer-events:none;font:600 2.9vw/1.25 monospace;color:#fff;background:rgba(0,0,0,.75);padding:1vw 1.6vw;border-radius:1.4vw;display:none";
    document.body.appendChild(b);
  }
  const l = document.createElement("div"); l.textContent = m; b.appendChild(l); b.style.display = "block";
  while (b.childNodes.length > 8) b.removeChild(b.firstChild);
  setTimeout(() => { l.remove(); if (!b.childNodes.length) b.style.display = "none"; }, 9000);
}

/* ---------- Səs ---------- */
export const sesKes = {};

export function sesCal(url) {
  if (!url) return;
  try {
    const a = sesKes[url] || (sesKes[url] = new Audio(url));
    const c = a.cloneNode();
    const pr = c.play();
    if (pr && pr.then) pr.then(() => dbg("səs çalır: " + url)).catch(e => dbg("SƏS XƏTASI: " + url + " → " + e.name));
  } catch (e) { dbg("SƏS XƏTASI: " + url + " → " + e.name); }
}

export const merkez = el => {
  const r = (el.querySelector(".foto") || el).getBoundingClientRect();
  return r.width ? [r.left + r.width / 2, r.top + r.height / 2] : null;
};

export const fotoRect = el => {
  const r = (el.querySelector(".foto") || el).getBoundingClientRect();
  return r.width ? r : null;
};

export function bez(x1, y1, x2, y2) {
  return t => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    let a = 0, b = 1, m = 0.5;
    for (let i = 0; i < 24; i++) {
      m = (a + b) / 2;
      const xx = 3 * (1 - m) * (1 - m) * m * x1 + 3 * (1 - m) * m * m * x2 + m * m * m;
      if (xx < t) a = m; else b = m;
    }
    m = (a + b) / 2;
    return 3 * (1 - m) * (1 - m) * m * y1 + 3 * (1 - m) * m * m * y2 + m * m * m;
  };
}

export function egri(e, u) {
  for (let i = 1; i < e.length; i++) {
    if (u <= e[i][0]) {
      const a = e[i - 1], b = e[i];
      return a[1] + (b[1] - a[1]) * ((u - a[0]) / ((b[0] - a[0]) || 1));
    }
  }
  return e[e.length - 1][1];
}

export const tr = (dx, dy, s, rot) => "translate(calc(-50% + " + dx + "px),calc(-50% + " + dy + "px)) scale(" + s + ") rotate(" + rot + "deg)";

export function ulduz(x, y) {
  const s = document.createElement("div");
  s.className = "hd-spark";
  s.textContent = ["✦", "★", "✧"][Math.floor(Math.random() * 3)];
  s.style.left = x + "px"; s.style.top = y + "px";
  s.style.color = ["#ffe34d", "#ff5fa2", "#7dff6a"][Math.floor(Math.random() * 3)];
  fxLayer().appendChild(s);
  s.animate([{ opacity: 1, transform: "scale(1)" }, { opacity: 0, transform: "scale(.2) translateY(3vw)" }], { duration: 600 }).onfinish = () => s.remove();
}

export function ulduzIzi(d) {
  return setInterval(() => {
    const q = d.getBoundingClientRect();
    if (q.width) ulduz(q.left + q.width / 2 + (Math.random() * 16 - 8), q.top + q.height / 2 + (Math.random() * 16 - 8));
  }, 45);
}

/* ORTAQ KÖRPÜ: fxLayer, canli, ogelen, yigimCiz hediyye.js-in daxili vəziyyətindən (qat kalibrləmə, hedef, yığım) asılı olduğu üçün
   hediyye.js-də qalır; hədiyyə faylları onları buradakı sarğılar vasitəsilə çağırır. hediyye.js açılışda K-nı doldurur. */
export const K = {};
export function fxLayer(...a) { return K.fxLayer(...a); }
export function canli(...a) { return K.canli(...a); }
export function ogelen(...a) { return K.ogelen(...a); }
export function yigimCiz(...a) { return K.yigimCiz(...a); }
