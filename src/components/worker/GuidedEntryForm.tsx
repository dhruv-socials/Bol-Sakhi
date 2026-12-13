"use client";

import * as React from "react";
import { ArrowLeft, ArrowRight, Check, Mic } from "lucide-react";
import type { Lang } from "@/lib/domain/types";
import { t } from "@/lib/i18n";
import { cn } from "@/components/ui/cn";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Select } from "@/components/ui/select";

export interface GuidedField {
  key: string;
  label: string;
  type: "number" | "decimal" | "text" | "longtext" | "date" | "select";
  required?: boolean;
  hint?: string;
  unit?: string;
  options?: { value: string; label: string }[];
}

export interface GuidedEntryFormProps {
  lang: Lang;
  title: string;
  fields: GuidedField[];
  values: Record<string, string>;
  /** Validation messages by field key (already localised). */
  errors?: Record<string, string>;
  /** Index of the field on screen. Controlled. */
  step: number;
  onStepChange: (step: number) => void;
  onValueChange: (key: string, value: string) => void;
  /** Called on the last step; the parent shows ConfirmationCard next. */
  onReview: () => void;
  /** Return to voice. */
  onUseVoice?: () => void;
  className?: string;
}

/** REVIEW: native speaker. */
const stepOf: Record<Lang, (a: number, b: number) => string> = {
  en: (a, b) => `Step ${a} of ${b}`,
  hi: (a, b) => `${b} में से ${a}`,
  ta: (a, b) => `${b} இல் ${a}`,
  te: (a, b) => `${b} లో ${a}`,
};
const nextL: Record<Lang, string> = { en: "Next", hi: "आगे", ta: "அடுத்து", te: "తదుపరి" };
const reviewL: Record<Lang, string> = { en: "Review", hi: "जाँचें", ta: "சரிபார்", te: "సమీక్షించు" };
const voiceL: Record<Lang, string> = { en: "Use voice", hi: "बोलकर भरें", ta: "குரலில் சொல்லுங்கள்", te: "మాటతో చెప్పండి" };

/**
 * Manual fallback: one question per screen, big input, numeric keypad for
 * numbers. Same order as the voice flow so the worker can switch either way.
 */
export function GuidedEntryForm({
  lang,
  title,
  fields,
  values,
  errors = {},
  step,
  onStepChange,
  onValueChange,
  onReview,
  onUseVoice,
  className,
}: GuidedEntryFormProps) {
  const f = fields[step];
  const last = step === fields.length - 1;
  const inputRef = React.useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  const firstRender = React.useRef(true);
  React.useEffect(() => {
    // Move focus to the new question on step change, not on first mount.
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    inputRef.current?.focus();
  }, [step]);
  if (!f) return null;
  const err = errors[f.key];
  return (
    <form
      lang={lang}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (last) onReview();
        else onStepChange(step + 1);
      }}
      className={cn("flex flex-col gap-5", className)}
    >
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between text-sm text-ink-soft">
          <span>{title}</span>
          <span>{stepOf[lang](step + 1, fields.length)}</span>
        </div>
        <div className="flex gap-1" aria-hidden>
          {fields.map((x, i) => (
            <span
              key={x.key}
              className={cn("h-1.5 flex-1 rounded-full", i < step ? "bg-neel" : i === step ? "bg-haldi-strong" : "bg-line", errors[x.key] && "bg-danger")}
            />
          ))}
        </div>
      </div>

      <Field label={<span className="text-xl">{f.label}</span>} hint={f.hint} error={err} required={f.required} id={`g-${f.key}`}>
        {({ id, describedBy, invalid }) =>
          f.type === "longtext" ? (
            <Textarea
              ref={inputRef}
              id={id}
              aria-describedby={describedBy}
              aria-invalid={invalid}
              value={values[f.key] ?? ""}
              onChange={(e) => onValueChange(f.key, e.target.value)}
              rows={4}
            />
          ) : f.type === "select" ? (
            <Select
              id={id}
              aria-describedby={describedBy}
              invalid={invalid}
              value={values[f.key]}
              onValueChange={(v) => onValueChange(f.key, v)}
              options={f.options ?? []}
            />
          ) : (
            <div className="flex items-baseline gap-2">
              <Input
                ref={inputRef}
                id={id}
                aria-describedby={describedBy}
                aria-invalid={invalid}
                inputSize={f.type === "number" || f.type === "decimal" ? "xl" : "touch"}
                type={f.type === "date" ? "date" : "text"}
                inputMode={f.type === "number" ? "numeric" : f.type === "decimal" ? "decimal" : undefined}
                pattern={f.type === "number" ? "[0-9]*" : undefined}
                autoComplete="off"
                value={values[f.key] ?? ""}
                onChange={(e) => onValueChange(f.key, e.target.value)}
                className={f.type === "number" || f.type === "decimal" ? "max-w-48" : undefined}
              />
              {f.unit && <span className="text-lg text-ink-soft">{f.unit}</span>}
            </div>
          )
        }
      </Field>

      <div className="grid grid-cols-2 gap-2">
        <Button
          type="button"
          variant="secondary"
          size="xl"
          disabled={step === 0}
          icon={<ArrowLeft aria-hidden className="size-5" />}
          onClick={() => onStepChange(step - 1)}
        >
          {t(lang, "common.back")}
        </Button>
        <Button type="submit" size="xl" icon={last ? <Check aria-hidden className="size-5" /> : <ArrowRight aria-hidden className="size-5" />}>
          {last ? reviewL[lang] : nextL[lang]}
        </Button>
      </div>
      {onUseVoice && (
        <Button type="button" variant="voice" size="touch" icon={<Mic aria-hidden className="size-5" />} onClick={onUseVoice} className="self-center">
          {voiceL[lang]}
        </Button>
      )}
    </form>
  );
}
