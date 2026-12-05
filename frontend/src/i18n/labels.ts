import type { Language } from "../api/types";

// Human labels for the controlled vocabularies of the Farm, Weather and Disease services.
type Labels = Record<string, Partial<Record<Language, string>>>;

export const LABELS: Record<string, Labels> = {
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
