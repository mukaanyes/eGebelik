import { beforeAll, describe, expect, it } from "vitest";
import { admin, createUser, type TestUser } from "./helpers";

let mother: TestUser;
let partner: TestUser;

beforeAll(async () => {
  mother = await createUser("mother");
  partner = await createUser("partner");
  const { error } = await mother.client
    .from("consents")
    .insert({ type: "explicit_health", document_version: "v0-draft", locale: "tr" });
  if (error) throw error;
});

describe("consents RLS", () => {
  it("lets a user read their own consents", async () => {
    const { data } = await mother.client.from("consents").select("type, user_id");
    expect(data).toEqual([{ type: "explicit_health", user_id: mother.id }]);
  });

  it("hides the mother's consents from an uninvited partner", async () => {
    const { data } = await partner.client.from("consents").select("id").eq("user_id", mother.id);
    expect(data).toEqual([]);
  });

  it("does not let a user grant consent on someone else's behalf", async () => {
    const { error } = await partner.client.from("consents").insert({
      // Typed loosely on purpose: user_id is set by the database, clients may not send it.
      user_id: mother.id,
      type: "kvkk_notice",
      document_version: "v0-draft",
      locale: "tr",
    } as never);
    expect(error).not.toBeNull();
  });

  it("rejects a second active consent for the same version", async () => {
    const { error } = await mother.client
      .from("consents")
      .insert({ type: "explicit_health", document_version: "v0-draft", locale: "tr" });
    expect(error?.code).toBe("23505");
  });

  it("does not let a user delete consents", async () => {
    await mother.client.from("consents").delete().eq("user_id", mother.id);
    const { count } = await admin
      .from("consents")
      .select("id", { count: "exact", head: true })
      .eq("user_id", mother.id);
    expect(count).toBe(1);
  });

  it("lets a user revoke, with the server's timestamp, and never un-revoke", async () => {
    const past = "2000-01-01T00:00:00Z";
    const { error } = await mother.client
      .from("consents")
      .update({ revoked_at: past })
      .eq("type", "explicit_health");
    expect(error).toBeNull();

    const { data } = await admin
      .from("consents")
      .select("revoked_at, granted_at")
      .eq("user_id", mother.id)
      .single();
    expect(data?.revoked_at).not.toBeNull();
    expect(new Date(data!.revoked_at!).getTime()).toBeGreaterThanOrEqual(
      new Date(data!.granted_at).getTime(),
    );

    await mother.client.from("consents").update({ revoked_at: null }).eq("user_id", mother.id);
    const { data: after } = await admin
      .from("consents")
      .select("revoked_at")
      .eq("user_id", mother.id)
      .single();
    expect(after?.revoked_at).not.toBeNull();
  });
});
