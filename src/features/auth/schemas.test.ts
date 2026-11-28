import { describe, expect, it } from "vitest";
import { consentSchema, firstErrorKey, signUpSchema } from "./schemas";

const valid = {
  email: "anne@example.com",
  password: "guvenli-sifre",
  role: "mother",
  locale: "tr",
};

describe("signUpSchema", () => {
  it("accepts a valid signup", () => {
    expect(signUpSchema.safeParse(valid).success).toBe(true);
  });

  it.each([
    [{ ...valid, email: "not-an-email" }, "invalidEmail"],
    [{ ...valid, password: "short" }, "passwordTooShort"],
    [{ ...valid, role: "admin" }, "invalidRole"],
    [{ ...valid, role: "content_expert" }, "invalidRole"],
    [{ ...valid, locale: "de" }, "generic"],
  ])("rejects %o with %s", (input, key) => {
    const result = signUpSchema.safeParse(input);
    expect(result.success).toBe(false);
    if (!result.success) expect(firstErrorKey(result.error)).toBe(key);
  });

  it("drops an empty full name", () => {
    const result = signUpSchema.parse({ ...valid, fullName: "   " });
    expect(result.fullName).toBeUndefined();
  });
});

describe("consentSchema", () => {
  it("maps checkboxes to booleans", () => {
    expect(consentSchema.parse({ kvkk_notice: "on", locale: "en" })).toEqual({
      kvkk_notice: true,
      explicit_health: false,
      marketing: false,
      locale: "en",
    });
  });
});
