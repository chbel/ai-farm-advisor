import type { Language } from "../api/types";

// Human labels for the controlled vocabularies of the Farm, Weather and Disease services.
type Labels = Record<string, Partial<Record<Language, string>>>;

export const LABELS: Record<string, Labels> = {
  role: {
    farmer: { fr: "Agriculteur", en: "Farmer", aeb: "فلاح" },
    technician: { fr: "Technicien", en: "Technician", aeb: "تقني" },
    consultant: { fr: "Conseiller", en: "Consultant", aeb: "مستشار" },
    admin: { fr: "Administrateur", en: "Administrator", aeb: "مسؤول" },
  },
  crop: {
    olive: { fr: "Olivier", en: "Olive", aeb: "زيتون" },
    tomato: { fr: "Tomate", en: "Tomato", aeb: "طماطم" },
  },
  stage: {
    initial: { fr: "Initial", en: "Initial", aeb: "البداية" },
    development: { fr: "Développement", en: "Development", aeb: "النمو" },
    mid_season: { fr: "Mi-saison", en: "Mid-season", aeb: "وسط الموسم" },
    late_season: { fr: "Fin de saison", en: "Late season", aeb: "آخر الموسم" },
    dormancy: { fr: "Repos hivernal", en: "Dormancy", aeb: "الراحة الشتوية" },
    vegetative_growth: { fr: "Croissance végétative", en: "Vegetative growth", aeb: "نمو الأغصان" },
    flowering: { fr: "Floraison", en: "Flowering", aeb: "النوار" },
    fruit_set: { fr: "Nouaison", en: "Fruit set", aeb: "عقد الثمار" },
    pit_hardening: { fr: "Durcissement du noyau", en: "Pit hardening", aeb: "تصلب النواة" },
    fruit_maturation: { fr: "Maturation", en: "Maturation", aeb: "النضج" },
  },
  soil: {
    sand: { fr: "Sableux", en: "Sand", aeb: "رملية" },
    loamy_sand: { fr: "Sablo-limoneux", en: "Loamy sand", aeb: "رملية طفيفة" },
    sandy_loam: { fr: "Limono-sableux", en: "Sandy loam", aeb: "طينية رملية" },
    loam: { fr: "Limoneux", en: "Loam", aeb: "متوازنة" },
    silt_loam: { fr: "Limon fin", en: "Silt loam", aeb: "غرين" },
    clay_loam: { fr: "Argilo-limoneux", en: "Clay loam", aeb: "طينية" },
    clay: { fr: "Argileux", en: "Clay", aeb: "طين" },
    unknown: { fr: "Inconnu", en: "Unknown", aeb: "ما نعرفش" },
  },
  irrigation: {
    drip: { fr: "Goutte-à-goutte", en: "Drip", aeb: "قطرة قطرة" },
    sprinkler: { fr: "Aspersion", en: "Sprinkler", aeb: "رشّ" },
    surface: { fr: "Gravitaire", en: "Surface", aeb: "سقي بالساقية" },
    rainfed: { fr: "Pluvial (sec)", en: "Rainfed", aeb: "بعلي" },
  },
  status: {
    planned: { fr: "Prévue", en: "Planned", aeb: "مبرمجة" },
    active: { fr: "En place", en: "Active", aeb: "مزروعة" },
    harvested: { fr: "Récoltée", en: "Harvested", aeb: "تجنات" },
    removed: { fr: "Arrachée", en: "Removed", aeb: "تقلعت" },
  },
  activity: {
    planting: { fr: "Plantation", en: "Planting", aeb: "غراسة" },
    irrigation: { fr: "Irrigation", en: "Irrigation", aeb: "سقي" },
    fertilization: { fr: "Fertilisation", en: "Fertilization", aeb: "تسميد" },
    pesticide_treatment: { fr: "Traitement", en: "Treatment", aeb: "مداواة" },
    pruning: { fr: "Taille", en: "Pruning", aeb: "زبيرة" },
    soil_tillage: { fr: "Travail du sol", en: "Tillage", aeb: "حرث" },
    harvest: { fr: "Récolte", en: "Harvest", aeb: "جني" },
    observation: { fr: "Observation", en: "Observation", aeb: "ملاحظة" },
    other: { fr: "Autre", en: "Other", aeb: "أخرى" },
  },
  alert: {
    frost: { fr: "Gel", en: "Frost", aeb: "جليدة" },
    heat_stress: { fr: "Chaleur", en: "Heat stress", aeb: "سخانة" },
    heavy_rain: { fr: "Fortes pluies", en: "Heavy rain", aeb: "مطر قوي" },
    strong_wind: { fr: "Vent fort", en: "Strong wind", aeb: "ريح قوية" },
    late_blight_conditions: { fr: "Risque de mildiou", en: "Late blight risk", aeb: "خطر الميلديو" },
    peacock_spot_conditions: { fr: "Risque d'œil de paon", en: "Olive leaf spot risk", aeb: "خطر عين الطاووس" },
    olive_fly_conditions: { fr: "Mouche de l'olive", en: "Olive fly", aeb: "ذبابة الزيتون" },
  },
  // Simplified WMO weather codes (see skyKey below).
  sky: {
    clear: { fr: "Ciel dégagé", en: "Clear sky", aeb: "صحو" },
    mainly_clear: { fr: "Plutôt dégagé", en: "Mainly clear", aeb: "صحو في الغالب" },
    partly_cloudy: { fr: "Partiellement nuageux", en: "Partly cloudy", aeb: "شوية سحاب" },
    overcast: { fr: "Couvert", en: "Overcast", aeb: "مغيّمة" },
    fog: { fr: "Brouillard", en: "Fog", aeb: "ضباب" },
    drizzle: { fr: "Bruine", en: "Drizzle", aeb: "رذاذ" },
    rain: { fr: "Pluie", en: "Rain", aeb: "مطر" },
    freezing_rain: { fr: "Pluie verglaçante", en: "Freezing rain", aeb: "مطر متجمّد" },
    snow: { fr: "Neige", en: "Snow", aeb: "ثلج" },
    showers: { fr: "Averses", en: "Showers", aeb: "رشّات مطر" },
    thunderstorm: { fr: "Orage", en: "Thunderstorm", aeb: "عواصف رعدية" },
  },
  governorate: {
    ariana: { fr: "Ariana" }, beja: { fr: "Béja" }, ben_arous: { fr: "Ben Arous" },
    bizerte: { fr: "Bizerte" }, gabes: { fr: "Gabès" }, gafsa: { fr: "Gafsa" },
    jendouba: { fr: "Jendouba" }, kairouan: { fr: "Kairouan" }, kasserine: { fr: "Kasserine" },
    kebili: { fr: "Kébili" }, kef: { fr: "Le Kef" }, mahdia: { fr: "Mahdia" },
    manouba: { fr: "La Manouba" }, medenine: { fr: "Médenine" }, monastir: { fr: "Monastir" },
    nabeul: { fr: "Nabeul" }, sfax: { fr: "Sfax" }, sidi_bouzid: { fr: "Sidi Bouzid" },
    siliana: { fr: "Siliana" }, sousse: { fr: "Sousse" }, tataouine: { fr: "Tataouine" },
    tozeur: { fr: "Tozeur" }, tunis: { fr: "Tunis" }, zaghouan: { fr: "Zaghouan" },
  },
};

/** Label for a vocabulary value, falling back to French, then to a readable key. */
export function labelFor(group: string, value: string | null | undefined, lang: Language): string {
  if (!value) return "—";
  const entry = LABELS[group]?.[value];
  return entry?.[lang] ?? entry?.fr ?? value.replace(/_/g, " ");
}

/** Groups a WMO weather interpretation code (as used by Open-Meteo) into a "sky" label key. */
export function skyKey(code: number | null | undefined): string | null {
  if (code === null || code === undefined) return null;
  if (code === 0) return "clear";
  if (code === 1) return "mainly_clear";
  if (code === 2) return "partly_cloudy";
  if (code === 3) return "overcast";
  if (code === 45 || code === 48) return "fog";
  if (code >= 51 && code <= 55) return "drizzle";
  if (code === 56 || code === 57 || code === 66 || code === 67) return "freezing_rain";
  if (code >= 61 && code <= 65) return "rain";
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "snow";
  if (code >= 80 && code <= 82) return "showers";
  if (code >= 95) return "thunderstorm";
  return null;
}
