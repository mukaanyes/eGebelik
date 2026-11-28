import { beforeAll, describe, expect, it } from "vitest";
import { admin, anon, createUser, type TestUser } from "./helpers";

let mother: TestUser;
let partner: TestUser;

beforeAll(async () => {
  mother = await createUser("mother", { preferred_locale: "en", full_name: "Ayşe" });
  // A partner who signed up without an invite (Kaan's rule: no access to any mother's data).
  partner = await createUser("partner");
});

describe("signup trigger", () => {
  it("creates a profile with the requested role and locale", async () => {
    const { data } = await mother.client.from("profiles").select("*").eq("id", mother.id).single();
    expect(data).toMatchObject({ role: "mother", preferred_locale: "en", full_name: "Ayşe" });
  });

  it.each(["admin", "content_expert", "unknown"])(
    "rejects the self-selected role %s",
    async (role) => {
      const { error } = await admin.auth.admin.createUser({
        email: `${role}-${crypto.randomUUID()}@rls.test`,
        password: "rls-test-password",
        email_confirm: true,
        user_metadata: { role },
      });
      expect(error).not.toBeNull();
    },
  );

  it("falls back to tr for an unsupported locale", async () => {
    const user = await createUser("mother", { preferred_locale: "de" });
    const { data } = await user.client.from("profiles").select("preferred_locale").single();
    expect(data?.preferred_locale).toBe("tr");
  });
});

describe("profiles RLS", () => {
  it("lets a user read only their own profile", async () => {
    const { data } = await mother.client.from("profiles").select("id");
    expect(data?.map((r) => r.id)).toEqual([mother.id]);
  });

  it("does not let an uninvited partner read the mother's profile", async () => {
    const { data } = await partner.client.from("profiles").select("id").eq("id", mother.id);
    expect(data).toEqual([]);
  });

  it("does not let an uninvited partner change the mother's profile", async () => {
    await partner.client.from("profiles").update({ full_name: "x" }).eq("id", mother.id);
    const { data } = await admin.from("profiles").select("full_name").eq("id", mother.id).single();
    expect(data?.full_name).toBe("Ayşe");
  });

  it("lets a user update their own name and language", async () => {
    const { error } = await partner.client
      .from("profiles")
      .update({ full_name: "Mehmet", preferred_locale: "en" })
      .eq("id", partner.id);
    expect(error).toBeNull();
  });

  it("does not let a user make themselves admin", async () => {
    const { error } = await partner.client
      .from("profiles")
      // Typed loosely on purpose: the hand-written types forbid this, the generated ones allow it.
      .update({ role: "admin" } as never)
      .eq("id", partner.id);
    expect(error).not.toBeNull();
    const { data } = await admin.from("profiles").select("role").eq("id", partner.id).single();
    expect(data?.role).toBe("partner");
  });

  it("shows nothing to anonymous requests", async () => {
    const { data } = await anon().from("profiles").select("id");
    expect(data ?? []).toEqual([]);
  });
});
