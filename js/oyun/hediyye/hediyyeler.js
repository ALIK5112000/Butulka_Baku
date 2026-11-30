/* hediyyeler.js — hediyye.js-dən ayrılıb (js/oyun/hediyye/). Kod dəyişdirilməyib, yalnız import/export əlavə olunub. */
import { PREMIUM_HEDIYYELER } from "../premium-hediyye.js";
import { CILEK_HEDIYYE } from "./cilek.js";
import { GUL_HEDIYYE } from "./gul.js";
import { HIPPO_HEDIYYE, PINQVIN_HEDIYYE } from "./oyuncaq.js";
import { KOKTEL_HEDIYYE } from "./koktel.js";
import { OPUS, OPUS_HEDIYYE } from "./opus.js";
import { ORDEK_HEDIYYE } from "./ordek.js";
import { PAPAQ_HEDIYYE } from "./papaq.js";
import { POMIDOR_HEDIYYE } from "./pomidor.js";
import { RASTA_HEDIYYE } from "./rasta.js";
import { SOSKA_HEDIYYE } from "./soska.js";
import { TAC_HEDIYYE } from "./tac.js";
import { TOPAZ_HEDIYYE } from "./topaz.js";

export const SADE_HEDIYYELER = [
  OPUS_HEDIYYE, POMIDOR_HEDIYYE, CILEK_HEDIYYE, GUL_HEDIYYE, TAC_HEDIYYE, PAPAQ_HEDIYYE, RASTA_HEDIYYE,
  KOKTEL_HEDIYYE, TOPAZ_HEDIYYE, SOSKA_HEDIYYE, ORDEK_HEDIYYE, HIPPO_HEDIYYE, PINQVIN_HEDIYYE,
];

/* animasiya və göndərmə kodu hədiyyəni id ilə axtarır: sadə + premium hamısı bir siyahıda */
export const HEDIYYELER = [...SADE_HEDIYYELER, ...PREMIUM_HEDIYYELER];

/* yığılan hədiyyənin uçuşdakı baza ölçüsü (şəkil enində pay) və düşəndən sonrakı son ölçü əmsalı */
export const yigBaza = g => g.olcu || OPUS.OLCU;

export const yigSon = g => g.olcuEgri ? g.olcuEgri[g.olcuEgri.length - 1][1] : 1;
