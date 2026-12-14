// js/oyun/texniki.js
// Texniki işlər rejimi: icazəli ID-lərdən (məs: Admin, 511) başqa hamıya pəncərə göstərir.
import { rtdb, fsdb } from "../core/firebase.js";
import { ref, onValue } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js";
import { doc, getDoc } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const MAIN_ADMIN_DOC = "ErC7uig5zDYVzXPQpal2"; // baş admin heç vaxt bloklanmasın

let myIds = [];
let isMainAdmin = false;
let last = {};

function show() {
    if (document.getElementById("maintOverlay")) return;
    const box = document.createElement("div");
    box.id = "maintOverlay";
    box.style.cssText =
        "position:fixed;inset:0;z-index:2147483647;background:#070811;color:#fff;" +
        "display:flex;flex-direction:column;align-items:center;justify-content:center;" +
        "font:800 24px/1.3 'Segoe UI',system-ui,sans-serif;text-align:center;padding:20px;gap:12px";
    box.innerHTML = "<div style='font-size:56px'>🛠️</div><div>Texniki işlər gedir</div>" +
        "<div style='font-size:14px;font-weight:500;opacity:.7'>Tezliklə geri qayıdacağıq</div>";
    document.body.appendChild(box);
}

function hide() {
    const box = document.getElementById("maintOverlay");
    if (box) box.remove();
}

function apply(v) {
    last = v || {};
    const allowed = isMainAdmin || (last.icazeli || []).some(x => myIds.includes(String(x).toLowerCase()));
    if (last.aktiv && !allowed) show();
    else hide();
}

async function start() {
    const sess = JSON.parse(localStorage.getItem("currentUser") || "null");
    if (sess && sess.docId) {
        isMainAdmin = sess.docId === MAIN_ADMIN_DOC;
        try {
            const s = await getDoc(doc(fsdb, "users", sess.docId));
            const u = s.exists() ? s.data() : {};
            myIds = [u.customId, u.id].filter(x => x != null && x !== "").map(x => String(x).toLowerCase());
        } catch (e) {}
    }
    onValue(ref(rtdb, "sistem/texniki"), (snap) => apply(snap.val()));
}

start();
