// Types mirroring the backend response schemas (see each service's OpenAPI docs).

export type Language = "fr" | "en" | "aeb";
export type CropType = "olive" | "tomato";

export interface User {
  id: number;
  email: string;
  full_name: string;
  role: "farmer" | "technician" | "consultant" | "admin";
  preferred_language: Language;
  preferences: Preferences;
  is_active: boolean;
  created_at: string;
}

/** Settings stored with the account (Identity Service). */
export interface Preferences {
  save_chat_history: boolean;
  show_history_panel: boolean;
  auto_read_aloud: boolean;
  default_farm_id: number | null;
}

export interface ConversationSummary {
  id: number;
  title: string;
  farm_id: number | null;
  created_at: string;
  updated_at: string;
}

export interface ConversationDetail extends ConversationSummary {
  messages: { id: number; role: "user" | "assistant"; content: string; answer: AdvisorAnswer | null; created_at: string }[];
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
}

export interface Farm {
  id: number;
  owner_id: number;
  name: string;
  governorate: string | null;
  latitude: number;
  longitude: number;
  total_area_ha: number | null;
  notes: string | null;
}

export interface Page<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
}

export interface Field {
  id: number;
  farm_id: number;
  name: string;
  area_ha: number;
  soil_texture: string;
  irrigation_method: string;
}

export interface Crop {
  id: number;
  field_id: number;
  crop_type: CropType;
  variety: string | null;
  planting_date: string;
  growth_stage: string | null;
  status: "planned" | "active" | "harvested" | "removed";
  plant_count: number | null;
  days_since_planting: number | null;
}

export interface Activity {
  id: number;
  farm_id: number;
  field_id: number | null;
  crop_id: number | null;
  activity_type: string;
  performed_on: string;
  quantity: number | null;
  unit: string | null;
  product: string | null;
  notes: string | null;
}

export interface Catalog {
  governorates: string[];
  soil_textures: string[];
  irrigation_methods: string[];
  crop_statuses: string[];
  activity_types: string[];
  crops: Record<CropType, { growth_stages: string[] }>;
}

export interface DailyWeather {
  date: string;
  temperature_max_c: number | null;
  temperature_min_c: number | null;
  precipitation_mm: number | null;
  precipitation_probability_pct: number | null;
  et0_mm: number | null;
  wind_speed_max_kmh: number | null;
  weather_code: number | null;
  weather_description: string | null;
  indicators: { growing_degree_days: number | null; water_balance_mm: number | null };
}

export interface RiskAlert {
  type: string;
  level: "moderate" | "high";
  date: string;
  crops: string[];
  message: string;
  rule: string;
  basis: string;
}

export interface FarmWeather {
  farm: { id: number; name: string };
  current: {
    observed_at: string;
    temperature_c: number | null;
    relative_humidity_pct: number | null;
    wind_speed_kmh: number | null;
    weather_code: number | null;
    weather_description: string | null;
  };
  daily: DailyWeather[];
  summary: {
    days: number;
    total_precipitation_mm: number | null;
    total_et0_mm: number | null;
    water_balance_mm: number | null;
  };
  alerts: RiskAlert[];
  source: { attribution: string; url: string; license: string };
  disclaimer: string;
}

export interface IrrigationResult {
  crop_type: CropType;
  growth_stage: string;
  crop_coefficient: { value: number; curve_position: string };
  totals: {
    days: number;
    etc_mm: number;
    effective_rain_mm: number;
    net_irrigation_mm: number;
    gross_irrigation_mm: number | null;
    gross_volume_m3: number | null;
    litres_per_plant: number | null;
  };
  schedule: {
    interval_days: number | null;
    gross_per_irrigation_m3: number | null;
    beyond_forecast: boolean;
    advice: string;
  };
  assumptions: string[];
  limitations: string[];
}

export interface FieldRecommendation {
  field_name: string;
  forecast_days: number;
  recommendations: { crop_id: number; variety: string | null; result: IrrigationResult }[];
  skipped: { crop_id: number; crop_type: string; reason: string }[];
  disclaimer: string;
}

export interface DiseaseCandidate {
  label: string;
  name_en: string;
  name_fr: string;
  cause_type: string;
  causal_agent: string | null;
  probability: number;
}

export interface DiseaseAnalysis {
  crop: string;
  outcome: "likely" | "uncertain";
  message: string;
  top_prediction: DiseaseCandidate;
  candidates: DiseaseCandidate[];
  model: { version: string; field_test_accuracy: number | null; lab_test_accuracy: number | null };
  disclaimer: string;
}

export interface Citation {
  id: string;
  title: string;
  organization: string;
  authors: string | null;
  year: number;
  url: string;
  license: string;
  location: string;
  excerpt: string;
  relevance: number;
}

export interface AdvisorAnswer {
  answer: string;
  confidence: "low" | "medium" | "high";
  citations: Citation[];
  data_used: string[];
  specialists: string[];
  llm: { provider: string; model: string } | null;
  limitations: string[];
  disclaimer: string;
  conversation_id?: number | null;
}

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

export type PlanPriority = "urgent" | "this_week" | "info";
export type PlanActionKind =
  | "weather_alert" | "disease_risk" | "pest_risk" | "spray_window" | "no_spray_window"
  | "irrigate" | "no_irrigation_needed" | "update_stage";

export interface PlanAction {
  id: string;
  kind: PlanActionKind;
  priority: PlanPriority;
  topic: string | null;
  date: string | null;
  dates: string[];
  field: string | null;
  crop: CropType | null;
  params: Record<string, number | string | boolean | null>;
  rule: string | null;
  source: string | null;
}

export interface FarmPlan {
  farm_id: number;
  farm_name: string;
  generated_on: string;
  summary: Record<PlanPriority, number>;
  actions: PlanAction[];
  unavailable: string[];
  disclaimer: string;
}
