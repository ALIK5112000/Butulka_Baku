/* ===== HƏRƏKƏTLİ PROFİL LENTLƏRİ (profil kartı və admin panel eyni faylı istifadə edir) =====
   Yeni üslub əlavə etmək üçün LENT_STILLER siyahısına bir sətir yaz:
     id   - qısa ad (ASCII, boşluqsuz)
     ad   - admin paneldə görünən ad
     cl   - gradient rəngləri (ilk və son rəng EYNİ olmalıdır ki, hərəkət qırılmasın)
     tx   - yazının standart rəngi
     par  - true: üstündən işıq zolağı keçir (parıltı)
     sn   - bir tam dövrün saniyəsi (kiçik = sürətli)
     gl   - ətrafdakı işıq (glow) rəngi
     ang  - gradientin bucağı (100 = bir az maili zolaqlar)
   Oyunçuda saxlanan sahə: users/{id}.lent = { metn, stil, tx, sur, par, c1, c2, c3 } */

export const LENT_STILLER = [
  { id: "qizilgoy", ad: "Qızıl · Göy qurşağı", cl: ["#120d00", "#b8860b", "#ffd400", "#ff4f7b", "#a63bff", "#3b82ff", "#1fd6a0", "#d4e22f", "#ffd400", "#b8860b", "#120d00"], tx: "#ffffff", par: false, sn: 2.6, gl: "#ffd400", ang: 100 },
  { id: "goyqurs", ad: "Göy qurşağı", cl: ["#ff3b3b", "#ff9f1a", "#ffe11a", "#2ee66b", "#22d3ee", "#3b82ff", "#a855f7", "#ff3b3b"], tx: "#ffffff", par: true, sn: 3.2, gl: "#a855f7", ang: 100 },
  { id: "qizil", ad: "Qızıl", cl: ["#7a5200", "#ffd34d", "#fff3b0", "#ffd34d", "#7a5200"], tx: "#3a2600", par: true, sn: 3.6, gl: "#ffcf40", ang: 100 },
  { id: "qaraqizil", ad: "Qara · Qızıl (VIP)", cl: ["#000000", "#b8860b", "#ffd700", "#b8860b", "#000000"], tx: "#ffffff", par: true, sn: 3.4, gl: "#ffd700", ang: 100 },
  { id: "gumus", ad: "Gümüş · Platin", cl: ["#5b6472", "#e5e7eb", "#ffffff", "#9ca3af", "#5b6472"], tx: "#1f2937", par: true, sn: 3.8, gl: "#dbeafe", ang: 100 },
  { id: "alov", ad: "Alov", cl: ["#7f0000", "#ff3b00", "#ffb000", "#fff08a", "#ffb000", "#ff3b00", "#7f0000"], tx: "#ffffff", par: true, sn: 2.2, gl: "#ff6a00", ang: 100 },
  { id: "buz", ad: "Buz", cl: ["#0b3a6b", "#38bdf8", "#e0f7ff", "#38bdf8", "#0b3a6b"], tx: "#06324f", par: true, sn: 3.4, gl: "#7dd3fc", ang: 100 },
  { id: "neon", ad: "Neon", cl: ["#ff2bd6", "#7a5cff", "#2bffea", "#ffe92b", "#ff2bd6"], tx: "#ffffff", par: true, sn: 2.4, gl: "#ff2bd6", ang: 100 },
  { id: "zumrud", ad: "Zümrüd", cl: ["#064e3b", "#10b981", "#a7f3d0", "#10b981", "#064e3b"], tx: "#ffffff", par: true, sn: 3.6, gl: "#34d399", ang: 100 },
  { id: "yaqut", ad: "Yaqut", cl: ["#4c0519", "#e11d48", "#fda4af", "#e11d48", "#4c0519"], tx: "#ffffff", par: true, sn: 3.6, gl: "#fb7185", ang: 100 },
  { id: "okean", ad: "Okean", cl: ["#0f172a", "#2563eb", "#22d3ee", "#2563eb", "#0f172a"], tx: "#ffffff", par: true, sn: 3.2, gl: "#38bdf8", ang: 100 },
  { id: "seher", ad: "Şəfəq", cl: ["#f97316", "#ec4899", "#8b5cf6", "#ec4899", "#f97316"], tx: "#ffffff", par: true, sn: 3, gl: "#f472b6", ang: 100 },
  { id: "cehrayi", ad: "Çəhrayı", cl: ["#be185d", "#f472b6", "#fce7f3", "#f472b6", "#be185d"], tx: "#7a0a3d", par: true, sn: 3.4, gl: "#f9a8d4", ang: 100 },
  { id: "galaktika", ad: "Qalaktika", cl: ["#1e1b4b", "#7c3aed", "#f0abfc", "#38bdf8", "#7c3aed", "#1e1b4b"], tx: "#ffffff", par: true, sn: 3.8, gl: "#a78bfa", ang: 100 },
  { id: "ozel", ad: "Özəl rənglər", cl: null, tx: "#ffffff", par: true, sn: 3.2, gl: "#ffffff", ang: 100 }
];

const SUR_CARPAN = { 1: 1.8, 2: 1, 3: 0.55 };

const CSS = `
.pf-lent{height:calc(var(--lu,1vw)*7.7)}
.pf-lent-i{position:relative;height:100%;box-sizing:border-box;padding:0 calc(var(--lu,1vw)*6) 0 calc(var(--lu,1vw)*3.6);display:flex;align-items:center;justify-content:center;font:800 calc(var(--lu,1vw)*4.2)/1 Roboto,Arial,sans-serif;border-radius:calc(var(--lu,1vw)*1.4) 0 0 calc(var(--lu,1vw)*1.4);clip-path:polygon(0 0,100% 0,94% 50%,100% 100%,0 100%);overflow:hidden;background-size:200% 100%;background-repeat:repeat-x;animation:lentGez 3s linear infinite;text-shadow:0 calc(var(--lu,1vw)*.2) calc(var(--lu,1vw)*.6) rgba(0,0,0,.45)}
.pf-lent-i::before{content:"";position:absolute;inset:0;background:linear-gradient(rgba(255,255,255,.34),rgba(255,255,255,0) 46%,rgba(0,0,0,.2));pointer-events:none}
.pf-lent-i.par::after{content:"";position:absolute;top:-10%;bottom:-10%;width:26%;left:-40%;background:linear-gradient(100deg,rgba(255,255,255,0),rgba(255,255,255,.7),rgba(255,255,255,0));transform:skewX(-20deg);animation:lentPar 2.8s ease-in-out infinite;pointer-events:none}
.pf-lent-i span{position:relative;z-index:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
@keyframes lentGez{to{background-position:200% 0}}
@keyframes lentPar{0%{left:-40%}65%,100%{left:135%}}
`;
if (typeof document !== "undefined" && !document.getElementById("lentCSS")) {
  const s = document.createElement("style");
  s.id = "lentCSS";
  s.textContent = CSS;
  document.head.appendChild(s);
}

const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
export const rengOk = (c, def) => (typeof c === "string" && /^#[0-9a-f]{3,8}$/i.test(c)) ? c : def;

/* lent obyektindən HTML qurur. Köhnə format (yalnız c1,c2,c3) "Özəl rənglər" kimi işləyir. */
export function lentHtml(l) {
  if (!l || typeof l !== "object" || !l.metn) return "";
  let st = LENT_STILLER.find(s => s.id === l.stil);
  if (!st) st = LENT_STILLER[LENT_STILLER.length - 1];
  let cl = st.cl;
  if (!cl) {
    const c1 = rengOk(l.c1, "#8a2be2"), c2 = rengOk(l.c2, "#3b82f6"), c3 = rengOk(l.c3, "#22d3a0");
    cl = [c1, c2, c3, c1];
  }
  const stops = cl.map((c, i) => c + " " + (i / (cl.length - 1) * 100).toFixed(1) + "%").join(",");
  const tx = rengOk(l.tx, st.tx);
  const par = typeof l.par === "boolean" ? l.par : !!st.par;
  const sn = (st.sn * (SUR_CARPAN[l.sur] || 1)).toFixed(2);
  const gl = st.cl ? st.gl : rengOk(l.c2, "#ffffff");
  return '<div class="pf-lent" style="filter:drop-shadow(0 0 calc(var(--lu,1vw)*1.1) ' + gl + ')">' +
    '<div class="pf-lent-i' + (par ? " par" : "") + '" style="color:' + tx + ";background-image:linear-gradient(" + st.ang + "deg," + stops + ");animation-duration:" + sn + 's">' +
    "<span>" + esc(l.metn) + "</span></div></div>";
}
