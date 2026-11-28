import { describe, expect, it } from "vitest";
import { missingConsents, requiredConsentsForRole } from "./consents";

const active = (type: "kvkk_notice" | "explicit_health", version = "v1") => ({
  type,
  document_version: version,
  revoked_at: null,
});

describe("requiredConsentsForRole", () => {
  it("requires explicit health consent from mothers and partners", () => {
    expect(requiredConsentsForRole("mother")).toContain("explicit_health");
    expect(requiredConsentsForRole("partner")).toContain("explicit_health");
  });

  it("requires only the notice from doctors", () => {
    expect(requiredConsentsForRole("obgyn_doctor")).toEqual(["kvkk_notice"]);
  });
});

describe("missingConsents", () => {
  it("returns nothing when all required consents are active", () => {
    expect(
      missingConsents("mother", [active("kvkk_notice"), active("explicit_health")], "v1"),
    ).toEqual([]);
  });

  it("treats revoked consents as missing", () => {
    const revoked = { ...active("explicit_health"), revoked_at: "2026-11-28T10:00:00Z" };
    expect(missingConsents("mother", [active("kvkk_notice"), revoked], "v1")).toEqual([
      "explicit_health",
    ]);
  });

  it("treats consents to an older text version as missing", () => {
    expect(missingConsents("obgyn_doctor", [active("kvkk_notice", "v0")], "v1")).toEqual([
      "kvkk_notice",
    ]);
  });
});
