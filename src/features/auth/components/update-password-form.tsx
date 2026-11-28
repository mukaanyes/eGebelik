"use client";

import { useLocale, useTranslations } from "next-intl";
import { useActionState } from "react";
import { updatePassword } from "../actions";
import type { FormState } from "../schemas";
import { Field, FormError, SubmitButton } from "./ui";

export function UpdatePasswordForm() {
  const t = useTranslations("auth");
  const locale = useLocale();
  const [state, action, pending] = useActionState<FormState, FormData>(updatePassword, {});

  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="locale" value={locale} />
      <Field
        label={t("fields.newPassword")}
        name="password"
        type="password"
        autoComplete="new-password"
        minLength={8}
        required
      />
      <FormError error={state.error} />
      <SubmitButton pending={pending}>{t("updatePassword.submit")}</SubmitButton>
    </form>
  );
}
