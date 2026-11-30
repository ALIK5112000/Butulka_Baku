// js/oyun/hediyye/klip.js
import { klipQos, klipDurumu, secimSesi } from "../klip.js";      // klip sistemi faylının yolu
import { KLIP_QIYMETI } from "../../core/config.js";
import { toast } from "../yardimci.js";

function klipSecimiAc(hedef) {
    if (document.getElementById("klipSecimPenceresi")) return;
    secimSesi(true); // açıq olanda chatdakı klip yalnız bu oyunçuda səssiz olur

    const p = document.createElement("div");
    p.id = "klipSecimPenceresi";
    p.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,.7);display:flex;align-items:center;justify-content:center;z-index:10001";
    p.innerHTML = `
        <div style="background:#fff;padding:16px;border-radius:12px;width:90%;max-width:420px;text-align:center;font-family:Roboto,Arial,sans-serif">
            <h3 style="margin:0 0 10px">🎬 Klip qoş</h3>
            <input id="klipLinkInp" placeholder="YouTube linki yapışdır"
                   style="width:100%;padding:10px;box-sizing:border-box;border:1px solid #ccc;border-radius:8px">
            <p style="margin:10px 0">Qiymət: 🧡 ${KLIP_QIYMETI}</p>
            <button id="klipOkBtn" style="padding:8px 18px;border:0;border-radius:8px;background:#93c83a;color:#fff;font-weight:700">Qoş</button>
            <button id="klipNoBtn" style="padding:8px 18px;border:0;border-radius:8px;background:#ddd;margin-left:6px">Bağla</button>
        </div>`;
    document.body.appendChild(p);

    const bagla = () => { p.remove(); secimSesi(false); };
    p.querySelector("#klipNoBtn").onclick = bagla;

    p.querySelector("#klipOkBtn").onclick = async () => {
        const link = p.querySelector("#klipLinkInp").value.trim();
        const m = link.match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([\w-]{11})/);
        if (!m) return toast("Link düzgün deyil");

        // başlığı çəkməyə çalış (alınmasa "Klip" yazılır)
        let title = "Klip";
        try {
            const r = await fetch("https://www.youtube.com/oembed?format=json&url=" + encodeURIComponent("https://www.youtube.com/watch?v=" + m[1]));
            if (r.ok) title = (await r.json()).title || title;
        } catch (e) {}

        window.__klipHedef = hedef;   // kiminsə adına qoşulursa chatda görünür
        const ok = await klipQos({ videoId: m[1], title });
        if (ok) bagla(); else window.__klipHedef = null;
    };
}

window.HediyyeElaveEt({
    id: "klip",
    ad: "Klip",
    sekil: "images/hediyye/klip.png",   // ikonun real yolu
    qiymet: KLIP_QIYMETI,
    sira: 50,

    gonder(hedef) {
        const d = klipDurumu();
        if (d.calir && !d.benim && d.qalan > 0) {
            toast(`Yeni klip üçün ${d.qalan} san gözləyin`);
            return;
        }
        const h = hedef ? { uid: hedef.uid, ad: hedef.ad || hedef.name || "Oyunçu" } : null;
        window.HediyyePenceresiBagla();   // hədiyyə pəncərəsini bağla
        klipSecimiAc(h);                  // klip yeri açılır
    }
});
