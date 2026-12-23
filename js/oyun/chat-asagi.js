/* js/oyun/chat-asagi.js
 * Oyunçu çatda yuxarı qalxıb köhnə mesajları oxuyanda çat aşağı "atılmır".
 * Yeni mesaj gəlsə "Yeni mesajlar" düyməsi çıxır, toxunanda ən son mesaja sürüşür.
 */
const qutu = document.getElementById("mesajlar");

const dugme = document.createElement("button");
dugme.type = "button";
dugme.id = "yeniMesajBtn";
dugme.hidden = true;
dugme.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M7.5 10.5L12 15l4.5-4.5"/></svg><span>Yeni mesajlar</span>';
qutu.parentNode.appendChild(dugme);

let asagida = true;    // oyunçu çatın sonundadır?
let suruslur = false;  // düyməyə basılıb, hamar sürüşmə gedir

const sondadir = () => qutu.scrollHeight - qutu.scrollTop - qutu.clientHeight < 40;

// Yalnız oyunçu sondadırsa çatı aşağıda saxlayır
export function asagidaSaxla() {
  if (asagida) qutu.scrollTop = qutu.scrollHeight;
}

// Mütləq aşağı en (öz mesajını göndərəndə)
export function asagiEn() {
  asagida = true;
  dugme.hidden = true;
  qutu.scrollTop = qutu.scrollHeight;
}

qutu.addEventListener("scroll", () => {
  if (suruslur) {
    if (sondadir()) suruslur = false;
    return;
  }
  asagida = sondadir();
  if (asagida) dugme.hidden = true;
}, { passive: true });

// Oyunçu sürüşmə vaxtı çata toxunsa, idarə yenə onundur
qutu.addEventListener("touchstart", () => { suruslur = false; }, { passive: true });

dugme.onclick = () => {
  asagida = true;
  suruslur = true;
  dugme.hidden = true;
  qutu.scrollTo({ top: qutu.scrollHeight, behavior: "smooth" });
};

// Yeni sətir əlavə olunanda (sətrin dəyişdirilməsi və silinməsi sayılmır)
new MutationObserver((deyisikler) => {
  const yeni = deyisikler.some((d) => !d.removedNodes.length &&
    Array.from(d.addedNodes).some((n) => n.style && n.style.display !== "none"));
  if (yeni && !asagida) dugme.hidden = false;
  if (!qutu.children.length) asagiEn();
}).observe(qutu, { childList: true });

// Klaviatura açılanda çatın hündürlüyü dəyişir: sondadırsa sonda qalsın
if (window.ResizeObserver) new ResizeObserver(asagidaSaxla).observe(qutu);
