"use client";

import { useLocale, useTranslations } from "next-intl";
import { useActionState } from "react";
import type { ConsentType } from "@/types/database";
import { giveConsents } from "../actions";
import type { FormState } from "../schemas";
import { FormError, SubmitButton } from "./ui";

const ORDER: readonly ConsentType[] = ["kvkk_notice", "explicit_health", "marketing"];

export function ConsentForm({ required }: { required: readonly ConsentType[] }) {
  const t = useTranslations("consent");
  const locale = useLocale();
  const [state, action, pending] = useActionState<FormState, FormData>(giveConsents, {});

  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="locale" value={locale} />
      {ORDER.filter((type) => type === "marketing" || required.includes(type)).map((type) => (
        <section key={type} className="rounded-2xl border border-border bg-surface p-4">
          <h2 className="font-semibold">{t(`${type}.title`)}</h2>
          <div className="mt-2 max-h-48 overflow-y-auto text-sm whitespace-pre-line text-muted">
            {t(`${type}.body`)}
          </div>
          <label className="mt-3 flex items-start gap-3 text-sm font-medium">
            <input type="checkbox" name={type} required={type !== "marketing"} className="mt-1" />
            <span>{t(`${type}.accept`)}</span>
          </label>
        </section>
      ))}
      <FormError error={state.error} />
      <SubmitButton pending={pending}>{t("submit")}</SubmitButton>
    </form>
  );
}
