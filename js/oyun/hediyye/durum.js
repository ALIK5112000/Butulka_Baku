/* durum.js — hediyye.js-dən ayrılıb (js/oyun/hediyye/). Kod dəyişdirilməyib, yalnız import/export əlavə olunub. */

export let oturacaqlar = {}, spin = null, offset = 0, aktivKlip = null;

export let meHearts = null, meJeton = null, meXerc = null;

export let yigQat = null; /* yığım qatı: yığım (ogelen/yigimCiz) hissəsi bunu yaradanda yigQatQoy(...) çağırmalıdır */
export function oturacaqlarQoy(v) { oturacaqlar = v; }
export function spinQoy(v) { spin = v; }
export function offsetQoy(v) { offset = v; }
export function aktivKlipQoy(v) { aktivKlip = v; }
export function meHeartsQoy(v) { meHearts = v; }
export function meJetonQoy(v) { meJeton = v; }
export function meXercQoy(v) { meXerc = v; }
export function yigQatQoy(v) { yigQat = v; }
