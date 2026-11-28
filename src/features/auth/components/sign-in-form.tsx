"use client";

import { useLocale, useTranslations } from "next-intl";
import { useActionState } from "react";
import { signIn } from "../actions";
import type { FormState } from "../schemas";
import { Field, FormError, SubmitButton } from "./ui";

export function SignInForm({ next }: { next?: string }) {
  const t = useTranslations("auth");
  const locale = useLocale();
  const [state, action, pending] = useActionState<FormState, FormData>(signIn, {});

  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="locale" value={locale} />
      {next ? <input type="hidden" name="next" value={next} /> : null}
      <Field label={t("fields.email")} name="email" type="email" autoComplete="email" required />
      <Field
        label={t("fields.password")}
        name="password"
        type="password"
        autoComplete="current-password"
        required
      />
      <FormError error={state.error} />
      <SubmitButton pending={pending}>{t("login.submit")}</SubmitButton>
    </form>
  );
}
