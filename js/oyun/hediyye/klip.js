// js/oyun/hediyye/klip.js
const QIYMET = 9;

// Klip sistemi faylının mümkün yolları (hansı işləsə, onu götürür)
const KLIP_YOLLARI = [
    "../klip.js",
    "../klip/klip.js",
    "../../klip.js",
    "../musiqi/klip.js"
];

let klipModulKesh = null;
async function klipModulYukle() {
    if (klipModulKesh) return klipModulKesh;
    const xetalar = [];
    for (const yol of KLIP_YOLLARI) {
        try {
            const m = await import(yol);
            if (m && typeof m.klipQos === "function") {
                klipModulKesh = m;
                return m;
            }
            xetalar.push(yol + " (klipQos tapılmadı)");
        } catch (e) {
            xetalar.push(yol + " → " + (e && e.message ? e.message : e));
        }
    }
    throw new Error("Klip sistemi faylı tapılmadı:\n" + xetalar.join("\n"));
}

function kicikToast(metn) {
    const t = document.createElement("div");
    t.textContent = metn;
    t.style.cssText = "position:fixed;left:50%;bottom:14vh;transform:translateX(-50%);background:rgba(0,0,0,.85);color:#fff;padding:10px 16px;border-radius:10px;z-index:10002;font:14px Roboto,Arial,sans-serif;max-width:86vw;text-align:center";
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 2600);
}

function klipSecimiAc(hedef) {
    if (document.getElementById("klipSecimPenceresi")) return;

    let modul = null;
    klipModulYukle().then(m => { modul = m; try { m.secimSesi(true); } catch (e) {} }).catch(() => {});

    const p = document.createElement("div");
    p.id = "klipSecimPenceresi";
    p.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,.7);display:flex;align-items:center;justify-content:center;z-index:10001";
    p.innerHTML = `
        <div style="background:#fff;padding:16px;border-radius:12px;width:90%;max-width:420px;text-align:center;font-family:Roboto,Arial,sans-serif">
            <h3 style="margin:0 0 10px">🎬 Klip qoş</h3>
            <input id="klipLinkInp" placeholder="YouTube linki yapışdır"
                   style="width:100%;padding:10px;box-sizing:border-box;border:1px solid #ccc;border-radius:8px">
            <p style="margin:10px 0">Qiymət: 🧡 ${QIYMET}</p>
            <button id="klipOkBtn" style="padding:8px 18px;border:0;border-radius:8px;background:#93c83a;color:#fff;font-weight:700">Qoş</button>
            <button id="klipNoBtn" style="padding:8px 18px;border:0;border-radius:8px;background:#ddd;margin-left:6px">Bağla</button>
            <p id="klipXeber" style="color:#d32f2f;font-size:12px;white-space:pre-wrap;margin:10px 0 0"></p>
        </div>`;
    document.body.appendChild(p);

    const xeber = (m) => { p.querySelector("#klipXeber").textContent = m || ""; };
    const bagla = () => {
        p.remove();
        if (modul) { try { modul.secimSesi(false); } catch (e) {} }
    };
    p.querySelector("#klipNoBtn").onclick = bagla;

    p.querySelector("#klipOkBtn").onclick = async () => {
        xeber("");
        const link = p.querySelector("#klipLinkInp").value.trim();
        const m = link.match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([\w-]{11})/);
        if (!m) return xeber("Link düzgün deyil");

        try {
            modul = modul || await klipModulYukle();
        } catch (e) {
            return xeber(e.message);
        }

        // başlığı çəkməyə çalış
        let title = "Klip";
        try {
            const r = await fetch("https://www.youtube.com/oembed?format=json&url=" +
                encodeURIComponent("https://www.youtube.com/watch?v=" + m[1]));
            if (r.ok) title = (await r.json()).title || title;
        } catch (e) {}

        window.__klipHedef = hedef;
        let ok = false;
        try {
            ok = await modul.klipQos({ videoId: m[1], title });
        } catch (e) {
            xeber("Xəta: " + (e && e.message ? e.message : e));
        }
        if (ok) bagla(); else window.__klipHedef = null;
    };
}

window.HediyyeElaveEt({
    id: "klip",
    ad: "Klip",
    sekil: "images/hediyye/klip.png",
    qiymet: QIYMET,
    sira: 50,

    async gonder(hedef) {
        const h = hedef ? { uid: hedef.uid, ad: hedef.ad || hedef.name || "Oyunçu" } : null;

        // 60 saniyə gözləmə yoxlaması (klip sistemi tapılsa)
        try {
            const m = await klipModulYukle();
            const d = m.klipDurumu();
            if (d.calir && !d.benim && d.qalan > 0) {
                kicikToast(`Yeni klip üçün ${d.qalan} san gözləyin`);
                return;
            }
        } catch (e) { /* pəncərə yenə açılacaq, xəta orada göstəriləcək */ }

        window.HediyyePenceresiBagla();
        klipSecimiAc(h);
    }
});
