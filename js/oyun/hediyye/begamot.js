// js/oyun/hediyye/begamot.js
// Hədiyyə: BEGEMOT (çəhrayı begemot). Qiymət: 1 ürək.
// Uçuş, fırlanma, ölçü və səs vaxtları ekran videosundan kadr-kadr ölçülüb (30 kadr/san).
// Bütün ölçülər videonun eni (1080px = 100vw) ilə müqayisədə verilib, ona görə hər ekranda eyni görünür.
//
// İSTİFADƏ:
//   import { begamotUc } from "./begamot.js";
//   begamotUc({ gonderen: gonderenAvatarElementi, hedef: hedefAvatarElementi });
// və ya koordinatla:  begamotUc({ gonderen: {x: 500, y: 700}, hedef: {x: 480, y: 450} });

export const BEGAMOT = {
    id: "begamot",
    ad: "Begemot",
    qiymet: 1,
    sekil: "images/hediyye/begamot.png",
    sesler: {
        ucus: "sesler/begamot-ucus.mp3",    // hədiyyə çıxanda (pop)
        qonma: "sesler/begamot-qonma.mp3"   // hədiyyə yerinə oturanda
    },
    // Ölçü: videoda uçan begemotun eni 63px / 1080px = 5.85vw, hündürlüyü 67px = 6.2vw
    olcu: { enVw: 5.85, hundurVw: 6.2 },
    // Yerinə oturandan sonra kiçilir: 0.69 qat (≈ 4.04vw)
    sonOlcek: 0.69
};

/* ---------------- Videodan ölçülmüş açar kadrlar ----------------
   t   = saniyə (hədiyyənin göründüyü andan başlayır)
   x,y = başlanğıc nöqtədən yerdəyişmə, videonun 1080px eninə görə (px)
   r   = fırlanma, dərəcə (saat əqrəbi istiqamətində, CSS rotate)
   s   = ölçək (1 = tam ölçü)                                              */
const REF_EN = 1080;

const KADR_YOL = [
    // t,     x,    y
    [0.000,    0,    0],
    [0.233,    2,  -25],
    [0.567,    4,  -53],
    [0.867,    3,  -75],
    [1.367,   -4, -108],
    [1.867,  -14, -140],
    [2.367,  -22, -173],
    [2.867,  -27, -201],
    [3.367,  -33, -230],
    [3.867,  -34, -242],
    [4.367,  -34, -249],
    [4.600,  -28, -252],
    [4.867,  -28, -253]
];

const KADR_FIRLANMA = [
    [0.000,   0],
    [0.567,  66],
    [0.867,  96],
    [1.167, 125],
    [1.367, 144],
    [1.667, 171],
    [1.867, 186],
    [2.067, 200],
    [2.367, 221],
    [2.667, 239],
    [2.867, 249],
    [3.367, 271],
    [3.667, 287],
    [3.867, 288],
    [4.367, 290],
    [4.567, 298],
    [4.867, 300]
];

const KADR_OLCEK = [
    [0.000, 0.77],   // pop: kiçik başlayır
    [0.270, 1.00],   // 0.27 saniyəyə tam ölçü
    [3.600, 1.00],
    [4.570, 0.69]    // yerinə oturanda kiçilir
];

const UCUS_MUDDETI = 4.867;   // saniyə: hərəkət bitir
const SES_UCUS_VAXT = 0.18;   // saniyə: çıxış səsi
const SES_QONMA_VAXT = 5.15;  // saniyə: oturma səsi

/* ---------------- Hamar interpolyasiya (kubik Hermit) ---------------- */
function _egri(kadrlar, t, d) {
    const n = kadrlar.length;
    if (t <= kadrlar[0][0]) return kadrlar[0][d];
    if (t >= kadrlar[n - 1][0]) return kadrlar[n - 1][d];
    let i = 0;
    while (i < n - 2 && t > kadrlar[i + 1][0]) i++;
    const t0 = kadrlar[i][0], t1 = kadrlar[i + 1][0];
    const v0 = kadrlar[i][d], v1 = kadrlar[i + 1][d];
    const tg = (k) => {
        if (k <= 0) return (kadrlar[1][d] - kadrlar[0][d]) / (kadrlar[1][0] - kadrlar[0][0]);
        if (k >= n - 1) return (kadrlar[n - 1][d] - kadrlar[n - 2][d]) / (kadrlar[n - 1][0] - kadrlar[n - 2][0]);
        return (kadrlar[k + 1][d] - kadrlar[k - 1][d]) / (kadrlar[k + 1][0] - kadrlar[k - 1][0]);
    };
    const h = t1 - t0, u = (t - t0) / h;
    const u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * v0 + (u3 - 2 * u2 + u) * h * tg(i) +
           (-2 * u3 + 3 * u2) * v1 + (u3 - u2) * h * tg(i + 1);
}

function _merkez(x) {
    if (!x) return null;
    if (typeof x.getBoundingClientRect === "function") {
        const r = x.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }
    return { x: x.x, y: x.y };
}

function _sesCal(url, volume) {
    try {
        const a = new Audio(url);
        a.volume = volume == null ? 1 : volume;
        const p = a.play();
        if (p && p.catch) p.catch(() => {});
    } catch (e) {}
}

/**
 * Begemot hədiyyəsini uçurur.
 * @param {Object} o
 *   gonderen : Element | {x,y}   göndərənin avatarı (hədiyyə buradan çıxır)
 *   hedef    : Element | {x,y}   alanın avatarı (hədiyyə buraya gedir). Verilməsə videodakı məsafə (≈23vw yuxarı) istifadə olunur.
 *   ses      : true/false        səslər (standart true)
 *   seviyye  : 0..1              səs səviyyəsi
 *   qalmaMs  : yerinə oturandan sonra neçə ms qalsın (standart 8000, 0 = dərhal silinsin)
 *   konteyner: Element           harada yaradılsın (standart document.body)
 * @returns {Promise<{element, sil}>} hərəkət bitəndə həll olunur
 */
export function begamotUc(o) {
    o = o || {};
    const br = innerWidth / REF_EN;                 // videodakı px -> bu ekranın px
    const vw = innerWidth / 100;
    const basla = _merkez(o.gonderen) || { x: innerWidth * 0.87, y: innerHeight * 0.37 };
    const son = _merkez(o.hedef);

    // Elementlər verilibsə: yol sender -> target xəttidir, videodakı yan əyri (bow) saxlanır.
    let dxSon = KADR_YOL[KADR_YOL.length - 1][1] * br;
    let dySon = KADR_YOL[KADR_YOL.length - 1][2] * br;
    let xetli = false;
    if (son) {
        dxSon = son.x - basla.x;
        dySon = son.y - basla.y;
        xetli = true;
    }
    const olcuEn = BEGAMOT.olcu.enVw * vw;
    const olcuHun = BEGAMOT.olcu.hundurVw * vw;

    const img = document.createElement("img");
    img.src = BEGAMOT.sekil;
    img.alt = "";
    img.draggable = false;
    img.style.cssText =
        "position:fixed;left:0;top:0;z-index:10010;pointer-events:none;user-select:none;" +
        "-webkit-user-select:none;will-change:transform;opacity:0;" +
        "width:" + olcuEn + "px;height:" + olcuHun + "px;";
    (o.konteyner || document.body).appendChild(img);

    const sesAcildi = o.ses !== false;
    const seviyye = o.seviyye;
    const timers = [];
    if (sesAcildi) {
        timers.push(setTimeout(() => _sesCal(BEGAMOT.sesler.ucus, seviyye), SES_UCUS_VAXT * 1000));
        timers.push(setTimeout(() => _sesCal(BEGAMOT.sesler.qonma, seviyye), SES_QONMA_VAXT * 1000));
    }

    const yolSon = KADR_YOL[KADR_YOL.length - 1];
    function pozisiya(t) {
        const vx = _egri(KADR_YOL, t, 1) * br;
        const vy = _egri(KADR_YOL, t, 2) * br;
        if (!xetli) return { x: basla.x + vx, y: basla.y + vy };
        const p = vy / (yolSon[2] * br);            // 0..1 şaquli irəliləmə
        const bowX = vx - (yolSon[1] * br) * p;      // videodakı yan əyri
        return { x: basla.x + dxSon * p + bowX, y: basla.y + dySon * p };
    }

    return new Promise((resolve) => {
        const t0 = performance.now();
        let bitdi = false;

        function sil() {
            timers.forEach(clearTimeout);
            if (img.parentNode) img.parentNode.removeChild(img);
        }

        function kadr(now) {
            const t = Math.min(UCUS_MUDDETI, (now - t0) / 1000);
            const p = pozisiya(t);
            const rot = _egri(KADR_FIRLANMA, t, 1);
            const sc = _egri(KADR_OLCEK, t, 1);
            img.style.opacity = "1";
            img.style.transform =
                "translate(" + (p.x - olcuEn / 2) + "px," + (p.y - olcuHun / 2) + "px) " +
                "rotate(" + rot + "deg) scale(" + sc + ")";
            if (t < UCUS_MUDDETI) {
                requestAnimationFrame(kadr);
            } else if (!bitdi) {
                bitdi = true;
                const qal = o.qalmaMs == null ? 8000 : o.qalmaMs;
                if (qal <= 0) sil();
                else {
                    timers.push(setTimeout(() => {
                        img.style.transition = "opacity .4s";
                        img.style.opacity = "0";
                        setTimeout(sil, 450);
                    }, qal));
                }
                resolve({ element: img, sil });
            }
        }
        requestAnimationFrame(kadr);
    });
}

// Hədiyyə kataloqu varsa avtomatik qeydiyyat (kataloq fayllarını göndərsən dəqiq uyğunlaşdırım)
if (typeof window !== "undefined") {
    window.HEDIYYELER = window.HEDIYYELER || {};
    window.HEDIYYELER[BEGAMOT.id] = Object.assign({}, BEGAMOT, { uc: begamotUc });
}

export default BEGAMOT;
