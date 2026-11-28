import { describe, expect, it } from "vitest";
import { homePathForRole, SIGNUP_ROLES } from "./roles";

describe("roles", () => {
  it("never lets people pick admin or content_expert at signup", () => {
    expect(SIGNUP_ROLES).not.toContain("admin");
    expect(SIGNUP_ROLES).not.toContain("content_expert");
  });

  it("sends doctors to the doctor portal and patients home", () => {
    expect(homePathForRole("obgyn_doctor")).toBe("/doctor");
    expect(homePathForRole("mother")).toBe("/");
    expect(homePathForRole("partner")).toBe("/");
  });
});
