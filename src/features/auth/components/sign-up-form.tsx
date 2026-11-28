"use client";

import { useLocale, useTranslations } from "next-intl";
import { useActionState, useState } from "react";
import { SIGNUP_ROLES, type SignupRole } from "@/lib/auth/roles";
import { signUp } from "../actions";
import type { FormState } from "../schemas";
import { Field, FormError, SubmitButton } from "./ui";

export function SignUpForm() {
  const t = useTranslations("auth");
  const locale = useLocale();
  const [state, action, pending] = useActionState<FormState, FormData>(signUp, {});
  const [role, setRole] = useState<SignupRole>("mother");

  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="locale" value={locale} />
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-medium">{t("fields.role")}</legend>
        {SIGNUP_ROLES.map((r) => (
          <label
            key={r}
            className="flex items-center gap-3 rounded-lg border border-border bg-surface px-3 py-2"
          >
            <input
              type="radio"
              name="role"
              value={r}
              checked={role === r}
              onChange={() => setRole(r)}
            />
            <span>{t(`roles.${r}`)}</span>
          </label>
        ))}
        {role === "partner" ? <p className="text-sm text-muted">{t("roleHints.partner")}</p> : null}
        {role === "obgyn_doctor" ? (
          <p className="text-sm text-muted">{t("roleHints.obgynDoctor")}</p>
        ) : null}
      </fieldset>
      <Field label={t("fields.fullName")} name="fullName" autoComplete="name" maxLength={120} />
      <Field label={t("fields.email")} name="email" type="email" autoComplete="email" required />
      <Field
        label={t("fields.password")}
        name="password"
        type="password"
        autoComplete="new-password"
        minLength={8}
        required
      />
      <p className="-mt-2 text-xs text-muted">{t("signup.passwordHint")}</p>
      <FormError error={state.error} />
      <SubmitButton pending={pending}>{t("signup.submit")}</SubmitButton>
    </form>
  );
}
