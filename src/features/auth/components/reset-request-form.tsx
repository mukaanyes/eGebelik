"use client";

import { useLocale, useTranslations } from "next-intl";
import { useActionState } from "react";
import { requestPasswordReset } from "../actions";
import type { FormState } from "../schemas";
import { Field, FormError, SubmitButton } from "./ui";

export function ResetRequestForm() {
  const t = useTranslations("auth");
  const locale = useLocale();
  const [state, action, pending] = useActionState<FormState, FormData>(requestPasswordReset, {});

  if (state.done) return <p role="status">{t("resetPassword.sent")}</p>;

  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="locale" value={locale} />
      <Field label={t("fields.email")} name="email" type="email" autoComplete="email" required />
      <FormError error={state.error} />
      <SubmitButton pending={pending}>{t("resetPassword.submit")}</SubmitButton>
    </form>
  );
}
