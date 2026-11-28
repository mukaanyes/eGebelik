import { describe, expect, it } from "vitest";
import { locales } from "@/i18n/config";
import { anon, createUser } from "./helpers";

describe("locales", () => {
  it("matches src/i18n/config.ts", async () => {
    const { data } = await anon().from("locales").select("code");
    expect(data?.map((r) => r.code).sort()).toEqual([...locales].sort());
  });

  it("cannot be changed by users", async () => {
    const user = await createUser("mother");
    const { error } = await user.client.from("locales").insert({ code: "de" });
    expect(error).not.toBeNull();
  });
});
