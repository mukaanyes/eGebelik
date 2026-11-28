"use client";

import { useTranslations } from "next-intl";
import type { ComponentProps } from "react";
import type { AuthErrorKey } from "../schemas";

export function Field({ label, ...props }: { label: string } & ComponentProps<"input">) {
  return (
    <label className="flex flex-col gap-1 text-sm font-medium">
      {label}
      <input
        className="rounded-lg border border-border bg-surface px-3 py-2 text-base font-normal"
        {...props}
      />
    </label>
  );
}

export function SubmitButton({ children, pending }: { children: string; pending: boolean }) {
  return (
    <button
      type="submit"
      disabled={pending}
      className="rounded-full bg-primary px-5 py-2.5 font-medium text-primary-foreground disabled:opacity-60"
    >
      {children}
    </button>
  );
}

export function FormError({ error }: { error?: AuthErrorKey }) {
  const t = useTranslations("auth.errors");
  if (!error) return null;
  return (
    <p role="alert" className="rounded-lg bg-primary/15 px-3 py-2 text-sm">
      {t(error)}
    </p>
  );
}
