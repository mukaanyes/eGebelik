import { describe, expect, it } from "vitest";
import { isPublicPath, safeNextPath, stripLocale } from "./paths";

describe("stripLocale", () => {
  it.each([
    ["/tr", "/"],
    ["/en/", "/"],
    ["/tr/login", "/login"],
    ["/en/doctor/calendar", "/doctor/calendar"],
    ["/login", "/login"],
  ])("%s → %s", (input, expected) => {
    expect(stripLocale(input)).toBe(expected);
  });
});

describe("isPublicPath", () => {
  it("allows auth pages without a session", () => {
    expect(isPublicPath("/tr/login")).toBe(true);
    expect(isPublicPath("/en/reset-password/update")).toBe(true);
  });

  it("protects app pages", () => {
    expect(isPublicPath("/tr")).toBe(false);
    expect(isPublicPath("/tr/doctor")).toBe(false);
    expect(isPublicPath("/tr/consent")).toBe(false);
    expect(isPublicPath("/tr/login-help")).toBe(false);
  });
});

describe("safeNextPath", () => {
  it("accepts local paths and strips the locale", () => {
    expect(safeNextPath("/tr/tools")).toBe("/tools");
  });

  it.each(["//evil.com", "https://evil.com", "/\\evil.com", "evil", 42, undefined])(
    "rejects %s",
    (value) => {
      expect(safeNextPath(value)).toBeNull();
    },
  );
});
