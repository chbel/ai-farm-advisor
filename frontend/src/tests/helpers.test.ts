import { describe, expect, it } from "vitest";
import { errorMessage } from "../api/client";
import { aeb } from "../i18n/aeb";
import { en } from "../i18n/en";
import { fr } from "../i18n/fr";
import { labelFor, skyKey } from "../i18n/labels";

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
