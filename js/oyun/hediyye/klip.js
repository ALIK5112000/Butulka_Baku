// js/oyun/hediyye/klip.js
// Hədiyyə pəncərəsində "Klip" ikonu. Basanda oyunun öz klip seçim pəncərəsi (Populyar/Sevimli/Axtarış) açılır.
const QIYMET = 9; // yalnız ikonun yanında görünən rəqəm (real ödəniş klip sistemində KLIP_QIYMETI ilə edilir)

function kicikToast(metn) {
    const t = document.createElement("div");
    t.textContent = metn;
    t.style.cssText = "position:fixed;left:50%;bottom:14vh;transform:translateX(-50%);background:rgba(0,0,0,.85);color:#fff;padding:10px 16px;border-radius:10px;z-index:10002;font:14px Roboto,Arial,sans-serif;max-width:86vw;text-align:center";
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 2400);
}

window.HediyyeElaveEt({
    id: "klip",
    ad: "Klip",
    sekil: "images/hediyye/klip.png",
    qiymet: QIYMET,
    sira: 50,

    gonder(hedef) {
        const dugme = document.getElementById("musiqiBtn1");
        const pen = document.getElementById("klipPenceresi");
        if (!dugme || !pen) {
            kicikToast("Klip pəncərəsi tapılmadı");
            return;
        }

        // Kiminsə adına qoşulur: chatda onun adı görünsün
        window.__klipHedef = hedef
            ? { uid: hedef.uid, ad: hedef.ad || hedef.name || "Oyunçu" }
            : null;

        window.HediyyePenceresiBagla();   // hədiyyə pəncərəsini bağla

        // Toxunuş/klik ardıcıllığı tam bitsin (bonus düyməsinə keçməsin), sonra klip pəncərəsini aç
        setTimeout(() => {
            dugme.click();   // oyunun öz klip seçim pəncərəsini aç

            // Seçmədən bağlasa, hədəf qalıb sonrakı klipə yapışmasın
            const mo = new MutationObserver(() => {
                if (pen.hidden) {
                    window.__klipHedef = null;
                    mo.disconnect();
                }
            });
            mo.observe(pen, { attributes: true, attributeFilter: ["hidden"] });
        }, 350);
    }
});
