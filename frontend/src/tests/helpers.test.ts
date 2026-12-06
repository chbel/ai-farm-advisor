import { describe, expect, it } from "vitest";
import { errorMessage } from "../api/client";
import { aeb } from "../i18n/aeb";
import { en } from "../i18n/en";
import { fr } from "../i18n/fr";
import { labelFor, skyKey } from "../i18n/labels";
import { actionText } from "../i18n/plan";
import { speakableText } from "../hooks/useSpeech";

describe("errorMessage", () => {
  it("reads FastAPI string details", () => {
    expect(errorMessage({ detail: "Incorrect email or password." }, "x")).toBe("Incorrect email or password.");
  });

  it("joins validation error messages", () => {
    const body = { detail: [{ msg: "Field required" }, { msg: "Value error, too short" }] };
    expect(errorMessage(body, "x")).toBe("Field required · Value error, too short");
  });

  it("falls back for unknown bodies", () => {
    expect(errorMessage(null, "HTTP 500")).toBe("HTTP 500");
  });
});

describe("i18n", () => {
  it("every language defines every key", () => {
    const keys = Object.keys(fr).sort();
    expect(Object.keys(en).sort()).toEqual(keys);
    expect(Object.keys(aeb).sort()).toEqual(keys);
    for (const dict of [fr, en, aeb]) {
      for (const value of Object.values(dict)) expect(value.trim()).not.toBe("");
    }
  });

  it("labels fall back to French, then to a readable key", () => {
    expect(labelFor("stage", "pit_hardening", "en")).toBe("Pit hardening");
    expect(labelFor("governorate", "sidi_bouzid", "aeb")).toBe("Sidi Bouzid");
    expect(labelFor("stage", "brand_new_stage", "fr")).toBe("brand new stage");
    expect(labelFor("stage", null, "fr")).toBe("—");
  });
});

describe("skyKey", () => {
  it("groups WMO weather codes into translated sky labels", () => {
    expect(skyKey(1)).toBe("mainly_clear");
    expect(skyKey(63)).toBe("rain");
    expect(skyKey(81)).toBe("showers");
    expect(skyKey(96)).toBe("thunderstorm");
    expect(skyKey(null)).toBeNull();
    expect(labelFor("sky", skyKey(1), "fr")).toBe("Plutôt dégagé");
  });
});

describe("weekly plan texts", () => {
  const base = { id: "x", priority: "this_week" as const, topic: null, date: "2026-12-06", dates: [],
    field: "Oliveraie Nord", crop: "olive" as const, rule: null, source: null };

  it("renders irrigation in every language with the numbers", () => {
    const action = { ...base, kind: "irrigate" as const,
      params: { gross_m3: 978.8, litres_per_plant: 1223.4, per_irrigation_m3: 139.8, interval_days: 1 } };
    expect(actionText(action, "fr", "fr-FR").detail).toContain("979 m³ cette semaine");
    expect(actionText(action, "en", "en-GB").title).toBe("Irrigate: Oliveraie Nord (Olive)");
    expect(actionText(action, "aeb", "ar-TN").title).toContain("اسقي");
  });

  it("names the disease and the spray window", () => {
    const risk = { ...base, kind: "disease_risk" as const, topic: "peacock_spot", params: { days: 2, level: "high" } };
    expect(actionText(risk, "fr", "fr-FR").title).toBe("Risque d'œil de paon (olivier)");
    const spray = { ...base, kind: "spray_window" as const,
      params: { start: "07:00", end: "11:00", max_wind_kmh: 9, other_windows: 0, needed: true } };
    expect(actionText(spray, "en", "en-GB").title).toBe("Best time to treat");
    expect(actionText(spray, "en", "en-GB").detail).toContain("07:00–11:00");
  });
});

describe("speakableText", () => {
  it("drops markdown and citation tags before reading aloud", () => {
    expect(speakableText("**Mildiou** probable [DISEASE].\n- Retirez les feuilles [S3]"))
      .toBe("Mildiou probable . Retirez les feuilles");
  });
});
