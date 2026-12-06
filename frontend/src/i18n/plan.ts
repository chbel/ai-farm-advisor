import type { Language, PlanAction } from "../api/types";
import { labelFor } from "./labels";

// Sentences for the weekly action plan. The advisor returns structured values
// (kind, topic, numbers, dates); the wording lives here, in the three languages.

export interface ActionText {
  icon: string;
  title: string;
  detail: string;
}

type Words = {
  weather: Record<string, [string, string]>; // topic -> [title, advice]
  disease: Record<string, [string, string]>;
  pest: Record<string, [string, string]>;
  days: (n: number) => string;
  from: (date: string) => string;
  sprayTitle: (needed: boolean) => string;
  sprayDetail: (day: string, start: string, end: string, wind: string, others: number) => string;
  noSprayTitle: string;
  noSprayDetail: string;
  irrigateTitle: (field: string) => string;
  irrigateDetail: (m3: string, perPlant: string | null, per: string | null, interval: number | null) => string;
  noIrrigationTitle: (field: string) => string;
  noIrrigationDetail: (rain: string) => string;
  stageTitle: (crop: string, field: string) => string;
  stageDetail: (days: number | null) => string;
};

const FR: Words = {
  weather: {
    frost: ["Risque de gel", "Protégez les jeunes plants et les cultures sous serre."],
    heat_stress: ["Forte chaleur", "Irriguez tôt le matin et évitez les traitements aux heures chaudes."],
    heavy_rain: ["Fortes pluies", "Vérifiez le drainage ; reportez engrais et traitements."],
    strong_wind: ["Vent fort", "Ne pulvérisez pas (dérive) ; vérifiez tuteurs et bâches de serre."],
  },
  disease: {
    late_blight: ["Risque de mildiou (tomate)", "Inspectez les plants. Une protection préventive n'agit qu'avant l'infection."],
    peacock_spot: ["Risque d'œil de paon (olivier)", "Feuilles mouillées par temps doux : inspectez les jeunes feuilles. Le traitement est préventif."],
  },
  pest: {
    olive_fly: ["Mouche de l'olive : conditions favorables", "Contrôlez les pièges et les olives (piqûres) avant tout traitement."],
  },
  days: (n) => (n > 1 ? `${n} jours` : "1 jour"),
  from: (d) => `à partir du ${d}`,
  sprayTitle: (needed) => (needed ? "Meilleur moment pour traiter" : "Créneau favorable à la pulvérisation"),
  sprayDetail: (day, s, e, wind, others) =>
    `${day}, ${s}–${e} : vent ≤ ${wind} km/h, pas de pluie prévue.` + (others > 0 ? ` ${others} autre(s) créneau(x) sur 3 jours.` : ""),
  noSprayTitle: "Aucun créneau de traitement favorable",
  noSprayDetail: "Vent ou pluie prévus pendant 3 jours : reportez si possible et surveillez vos cultures.",
  irrigateTitle: (f) => `Irriguer : ${f}`,
  irrigateDetail: (m3, perPlant, per, interval) =>
    `${m3} m³ cette semaine` + (perPlant ? ` (${perPlant} L par plant)` : "") +
    (per && interval ? (interval === 1 ? `, soit environ ${per} m³ par jour.` : `, soit environ ${per} m³ tous les ${interval} jours.`) : "."),
  noIrrigationTitle: (f) => `Pas d'irrigation nécessaire : ${f}`,
  noIrrigationDetail: (rain) => `La pluie prévue (${rain} mm) couvre les besoins de la semaine.`,
  stageTitle: (c, f) => `Mettez à jour le stade : ${c} (${f})`,
  stageDetail: (d) =>
    (d === null ? "Aucun stade enregistré." : `Dernier stade enregistré il y a ${d} jours.`) +
    " Le stade sert au calcul de l'irrigation et des risques.",
};

const EN: Words = {
  weather: {
    frost: ["Frost risk", "Protect young plants and greenhouse crops."],
    heat_stress: ["Heat stress", "Irrigate early in the morning and avoid treatments in the heat."],
    heavy_rain: ["Heavy rain", "Check drainage; postpone fertiliser and treatments."],
    strong_wind: ["Strong wind", "Do not spray (drift); check stakes and greenhouse covers."],
  },
  disease: {
    late_blight: ["Late blight risk (tomato)", "Inspect plants. Preventive protection only works before infection."],
    peacock_spot: ["Olive leaf spot risk", "Wet leaves in mild weather: inspect young leaves. Treatment is preventive."],
  },
  pest: {
    olive_fly: ["Olive fly: favourable conditions", "Check traps and fruit for stings before any treatment."],
  },
  days: (n) => (n > 1 ? `${n} days` : "1 day"),
  from: (d) => `from ${d}`,
  sprayTitle: (needed) => (needed ? "Best time to treat" : "Good spraying window"),
  sprayDetail: (day, s, e, wind, others) =>
    `${day}, ${s}–${e}: wind ≤ ${wind} km/h, no rain expected.` + (others > 0 ? ` ${others} more window(s) in 3 days.` : ""),
  noSprayTitle: "No good spraying window",
  noSprayDetail: "Wind or rain expected for 3 days: postpone if you can and keep watching your crops.",
  irrigateTitle: (f) => `Irrigate: ${f}`,
  irrigateDetail: (m3, perPlant, per, interval) =>
    `${m3} m³ this week` + (perPlant ? ` (${perPlant} L per plant)` : "") +
    (per && interval ? (interval === 1 ? `, about ${per} m³ per day.` : `, about ${per} m³ every ${interval} days.`) : "."),
  noIrrigationTitle: (f) => `No irrigation needed: ${f}`,
  noIrrigationDetail: (rain) => `Expected rain (${rain} mm) covers this week's needs.`,
  stageTitle: (c, f) => `Update the growth stage: ${c} (${f})`,
  stageDetail: (d) =>
    (d === null ? "No stage recorded yet." : `Last stage recorded ${d} days ago.`) +
    " The stage drives irrigation and risk calculations.",
};

const AEB: Words = {
  weather: {
    frost: ["خطر الجليدة", "احمي الغراسات الصغار والزرع اللي في البيوت المكيفة."],
    heat_stress: ["سخانة قوية", "اسقي الصباح بكري وما تداويش في وقت السخانة."],
    heavy_rain: ["مطر قوي", "ثبت في تصريف الماء وأجّل السماد والدوا."],
    strong_wind: ["ريح قوية", "ما ترشّش (الدوا يطير) وثبّت في الركايز وبلاستيك البيوت."],
  },
  disease: {
    late_blight: ["خطر الميلديو (طماطم)", "عاين الزرع. الدوا الوقائي ينفع كان قبل ما يصير المرض."],
    peacock_spot: ["خطر عين الطاووس (زيتون)", "الورق مبلول والطقس معتدل: عاين الورق الصغير. الدوا وقائي."],
  },
  pest: {
    olive_fly: ["ذبابة الزيتون: ظروف مناسبة ليها", "ثبّت في المصائد والحب (اللسعات) قبل ما تداوي."],
  },
  days: (n) => (n > 1 ? `${n} أيام` : "نهار"),
  from: (d) => `من ${d}`,
  sprayTitle: (needed) => (needed ? "أحسن وقت باش تداوي" : "وقت مناسب للرش"),
  sprayDetail: (day, s, e, wind, others) =>
    `${day}، ${s}–${e}: ريح أقل من ${wind} كم/س وما فماش مطر.` + (others > 0 ? ` و${others} أوقات أخرين في 3 أيام.` : ""),
  noSprayTitle: "ما فماش وقت مناسب للرش",
  noSprayDetail: "ريح ولا مطر لمدة 3 أيام: أجّل كان تنجم وراقب الزرع.",
  irrigateTitle: (f) => `اسقي: ${f}`,
  irrigateDetail: (m3, perPlant, per, interval) =>
    `${m3} م³ الجمعة هاذي` + (perPlant ? ` (${perPlant} لتر للعرق)` : "") +
    (per && interval ? (interval === 1 ? `، يعني تقريب ${per} م³ في النهار.` : `، يعني تقريب ${per} م³ كل ${interval} أيام.`) : "."),
  noIrrigationTitle: (f) => `ما يلزمش سقي: ${f}`,
  noIrrigationDetail: (rain) => `المطر المنتظر (${rain} مم) يكفي حاجة الجمعة.`,
  stageTitle: (c, f) => `حدّث مرحلة النمو: ${c} (${f})`,
  stageDetail: (d) =>
    (d === null ? "ما تسجلت حتى مرحلة." : `آخر مرحلة تسجلت قبل ${d} يوم.`) +
    " المرحلة تستعمل في حساب السقي والمخاطر.",
};

const WORDS: Record<Language, Words> = { fr: FR, en: EN, aeb: AEB };

const ICONS: Record<string, string> = {
  frost: "❄️", heat_stress: "🌡️", heavy_rain: "🌧️", strong_wind: "💨",
  late_blight: "🍅", peacock_spot: "🫒", olive_fly: "🪰",
};

export function actionText(a: PlanAction, lang: Language, locale: string): ActionText {
  const w = WORDS[lang];
  const p = a.params;
  const n = (v: unknown, digits = 0) =>
    typeof v === "number" ? v.toLocaleString(locale, { maximumFractionDigits: digits }) : "—";
  const day = (iso: string | null) =>
    iso ? new Date(iso + "T12:00:00").toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long" }) : "";
  const when = () => {
    const count = typeof p.days === "number" ? p.days : a.dates.length || 1;
    return `${w.from(day(a.date))} · ${w.days(count)}`;
  };
  const crop = labelFor("crop", a.crop, lang);
  const field = a.field ?? "";

  switch (a.kind) {
    case "weather_alert": {
      const [title, advice] = w.weather[a.topic ?? ""] ?? [a.topic ?? "", ""];
      return { icon: ICONS[a.topic ?? ""] ?? "⚠️", title, detail: `${when()}. ${advice}` };
    }
    case "disease_risk": {
      const [title, advice] = w.disease[a.topic ?? ""] ?? [a.topic ?? "", ""];
      return { icon: ICONS[a.topic ?? ""] ?? "🦠", title, detail: `${when()}. ${advice}` };
    }
    case "pest_risk": {
      const [title, advice] = w.pest[a.topic ?? ""] ?? [a.topic ?? "", ""];
      return { icon: ICONS[a.topic ?? ""] ?? "🐛", title, detail: `${when()}. ${advice}` };
    }
    case "spray_window":
      return {
        icon: "🧴",
        title: w.sprayTitle(Boolean(p.needed)),
        detail: w.sprayDetail(day(a.date), String(p.start), String(p.end), n(p.max_wind_kmh),
          typeof p.other_windows === "number" ? p.other_windows : 0),
      };
    case "no_spray_window":
      return { icon: "⛔", title: w.noSprayTitle, detail: w.noSprayDetail };
    case "irrigate":
      return {
        icon: "💧",
        title: w.irrigateTitle(`${field} (${crop})`),
        detail: w.irrigateDetail(n(p.gross_m3), typeof p.litres_per_plant === "number" ? n(p.litres_per_plant) : null,
          typeof p.per_irrigation_m3 === "number" ? n(p.per_irrigation_m3, 1) : null,
          typeof p.interval_days === "number" ? p.interval_days : null),
      };
    case "no_irrigation_needed":
      return { icon: "🌦️", title: w.noIrrigationTitle(`${field} (${crop})`), detail: w.noIrrigationDetail(n(p.effective_rain_mm, 1)) };
    case "update_stage":
      return {
        icon: "🌱",
        title: w.stageTitle(crop, field),
        detail: w.stageDetail(typeof p.days_since === "number" ? p.days_since : null),
      };
  }
}
