"use client";

import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  CircleAlert,
  CircleCheck,
  Minus,
  Plus,
  Siren,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import {
  Controller,
  useWatch,
  type Control,
  type UseFormRegister,
  type UseFormSetValue,
} from "react-hook-form";
import { SafetyNotice } from "@/components/shared/safety-notice";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Combobox } from "@/components/ui/combobox";
import { Checkbox, Field, Input, Textarea, describedBy } from "@/components/ui/field";
import { BLOOD_GROUPS } from "@/lib/constants/blood-groups";
import { DISTRICTS } from "@/lib/constants/locations";
import { LIMITS, type Urgency } from "@/lib/constants/site";
import { formatDate, formatNumber, interpolate, translate } from "@/lib/i18n/format";
import { useLocale, useT } from "@/lib/i18n/locale-context";
import { cn } from "@/lib/utils/cn";
import { addDays } from "@/lib/utils/dates";
import type { BloodRequestInput, BloodRequestValues } from "@/lib/validators/request";
import { useBloodRequestForm } from "../hooks/use-blood-request-form";
import { PrescriptionUpload } from "./prescription-upload";

type FormControl = Control<BloodRequestInput, unknown, BloodRequestValues>;
type Register = UseFormRegister<BloodRequestInput>;

// cn() doesn't merge conflicting utilities, so the border colour is passed separately.
const choiceClasses = (invalid: boolean) =>
  cn(
    "relative cursor-pointer rounded-button border bg-surface transition-colors hover:border-muted/60 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand",
    invalid ? "border-brand/60" : "border-outline",
  );

const STEP_KEYS = ["blood", "hospital", "review"] as const;

/** Which fields each wizard step owns, in screen order. */
const STEP_FIELDS: (keyof BloodRequestInput)[][] = [
  ["bloodGroup", "units", "neededDate", "urgency"],
  ["hospitalName", "district", "contactPhone", "allowPhoneReveal"],
  ["description", "documentKey", "shareDocumentWithDonors"],
];
const LAST_STEP = STEP_FIELDS.length - 1;

/** The patient-side "Post a blood request" form. All logic lives in useBloodRequestForm. */
export function BloodRequestForm({ viewerName }: { viewerName: string }) {
  const { lang, t } = useLocale();
  const copy = t.requestForm;
  const [step, setStep] = useState(0);
  const [focusField, setFocusField] = useState<{ name: keyof BloodRequestInput } | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const stepChanged = useRef(false);
  const { form, onSubmit, onKeyDown, isPending, serverError, submitted, upload, dateRange } =
    useBloodRequestForm((fields) => {
      const first = STEP_FIELDS.findIndex((owned) => owned.some((name) => fields.includes(name)));
      const name = STEP_FIELDS[first]?.find((owned) => fields.includes(owned));
      if (!name) return;
      setStep(first);
      setFocusField({ name });
    });
  const { register, control, setValue, setFocus, trigger, formState } = form;
  const { errors } = formState;

  // Labels follow the language; the stored value stays the English district name.
  const districtOptions = useMemo(
    () =>
      DISTRICTS.map((d) => ({
        value: d.name,
        label: t.geo.districts[d.name],
        hint: t.geo.divisions[d.division],
      })),
    [t],
  );

  // A hidden field can't take focus, so this runs once its step is on screen.
  useEffect(() => {
    if (focusField) setFocus(focusField.name);
  }, [focusField, setFocus]);

  // Bring the new step into view, but leave the page alone on first load.
  useEffect(() => {
    if (!stepChanged.current) return;
    stepChanged.current = false;
    formRef.current?.scrollIntoView({ block: "start" });
  }, [step]);

  const goTo = (target: number) => {
    stepChanged.current = true;
    setStep(target);
  };
  const next = async () => {
    if (await trigger(STEP_FIELDS[step], { shouldFocus: true })) goTo(step + 1);
  };
  // Enter on an earlier step moves forward instead of posting a half-filled request.
  const handleFormSubmit = (event: FormEvent<HTMLFormElement>) => {
    if (step === LAST_STEP) return void onSubmit(event);
    event.preventDefault();
    void next();
  };

  if (submitted) return <SuccessPanel />;

  // Schema and server errors arrive as message keys; translate them here.
  const message = (key?: string) => (key ? translate(t.feedback, key) : undefined);
  const documentError =
    upload.state.status === "error" ? upload.state.message : message(errors.documentKey?.message);
  const [beforeName, afterName = ""] = copy.postingAs.split("{name}");

  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={handleFormSubmit}
      onKeyDown={onKeyDown}
      className="flex scroll-mt-24 flex-col gap-6"
      aria-busy={isPending || undefined}
    >
      <p className="text-sm text-muted">
        {beforeName}
        <span className="font-medium text-foreground">{viewerName}</span>
        {afterName} {copy.requiredNote}
      </p>

      <StepBar step={step} onSelect={goTo} />

      <Section title={copy.sections.blood} hidden={step !== 0}>
        <ChoiceGroup id="bloodGroup" legend={copy.bloodGroup} error={message(errors.bloodGroup?.message)}>
          <div className="grid grid-cols-4 gap-2 sm:gap-3">
            {BLOOD_GROUPS.map((group) => (
              <label
                key={group}
                className={cn(
                  choiceClasses(!!errors.bloodGroup),
                  "flex min-h-14 items-center justify-center text-lg font-semibold tracking-tight has-checked:border-brand-strong has-checked:bg-brand-strong has-checked:shadow-glow",
                )}
              >
                <input type="radio" value={group} className="sr-only" {...register("bloodGroup")} />
                {group}
              </label>
            ))}
          </div>
        </ChoiceGroup>

        <div className="grid gap-5 sm:grid-cols-2">
          <UnitsStepper
            control={control}
            register={register}
            setValue={setValue}
            error={message(errors.units?.message)}
          />
          <Field
            id="neededDate"
            label={copy.neededDate.label}
            error={message(errors.neededDate?.message)}
            hint={interpolate(copy.neededDate.hint, { days: formatNumber(LIMITS.maxDaysAhead, lang) })}
          >
            <Input
              id="neededDate"
              type="date"
              min={dateRange.min}
              max={dateRange.max}
              aria-invalid={errors.neededDate ? true : undefined}
              aria-describedby={describedBy("neededDate", errors.neededDate?.message, true)}
              {...register("neededDate")}
            />
            <div className="flex gap-2">
              {[copy.wizard.today, copy.wizard.tomorrow].map((label, offset) => (
                <Button
                  key={label}
                  type="button"
                  variant="secondary"
                  onClick={() =>
                    setValue("neededDate", addDays(dateRange.min, offset), {
                      shouldValidate: true,
                      shouldDirty: true,
                    })
                  }
                >
                  {label}
                </Button>
              ))}
            </div>
          </Field>
        </div>

        <UrgencyPicker register={register} error={message(errors.urgency?.message)} />
      </Section>

      <Section title={copy.sections.hospital} hidden={step !== 1}>
        <Field id="hospitalName" label={copy.hospital.label} error={message(errors.hospitalName?.message)}>
          <Input
            id="hospitalName"
            autoCapitalize="words"
            enterKeyHint="next"
            placeholder={copy.hospital.placeholder}
            aria-invalid={errors.hospitalName ? true : undefined}
            aria-describedby={describedBy("hospitalName", errors.hospitalName?.message)}
            {...register("hospitalName")}
          />
        </Field>

        <div className="grid gap-5 sm:grid-cols-2">
          <Controller
            control={control}
            name="district"
            render={({ field, fieldState }) => (
              <Field
                id="district"
                label={copy.district.label}
                error={message(fieldState.error?.message)}
                hint={copy.district.hint}
              >
                {/* Combobox has no ref prop; hand RHF its input so focus-on-error works. */}
                <div ref={(el) => field.ref(el?.querySelector("input") ?? null)}>
                  <Combobox
                    id="district"
                    value={field.value ?? ""}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    options={districtOptions}
                    placeholder={copy.district.placeholder}
                    invalid={!!fieldState.error}
                    describedBy={describedBy("district", fieldState.error?.message, true)}
                  />
                </div>
              </Field>
            )}
          />
          <Field
            id="contactPhone"
            label={copy.phone.label}
            error={message(errors.contactPhone?.message)}
            hint={copy.phone.hint}
          >
            <Input
              id="contactPhone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              enterKeyHint="next"
              placeholder={copy.phone.placeholder}
              aria-invalid={errors.contactPhone ? true : undefined}
              aria-describedby={describedBy("contactPhone", errors.contactPhone?.message, true)}
              {...register("contactPhone")}
            />
          </Field>
        </div>

        <Checkbox
          id="allowPhoneReveal"
          label={copy.allowPhone.label}
          description={copy.allowPhone.description}
          {...register("allowPhoneReveal")}
        />
      </Section>

      {step === LAST_STEP && <Summary control={control} onEdit={goTo} />}

      <Section title={copy.sections.details} hidden={step !== LAST_STEP}>
        <DescriptionField
          control={control}
          register={register}
          error={message(errors.description?.message)}
        />

        <Field
          id="document"
          label={copy.document.label}
          optional
          error={documentError}
          hint={copy.document.hint}
        >
          <PrescriptionUpload
            id="document"
            controller={upload}
            invalid={!!documentError}
            describedBy={describedBy("document", documentError, true)}
          />
        </Field>

        <Checkbox
          id="shareDocumentWithDonors"
          label={copy.document.shareLabel}
          description={
            upload.state.status === "done" ? copy.document.shareReady : copy.document.shareNeedsUpload
          }
          disabled={upload.state.status !== "done"}
          className="has-disabled:cursor-not-allowed has-disabled:opacity-60"
          {...register("shareDocumentWithDonors")}
        />
      </Section>

      {step === LAST_STEP && <SafetyNotice />}

      {serverError && (
        <div
          role="alert"
          className="flex gap-3 rounded-card border border-brand/40 bg-brand/10 p-4 text-sm text-foreground"
        >
          <CircleAlert className="mt-0.5 size-5 shrink-0 text-brand-bright" aria-hidden="true" />
          <p>{serverError}</p>
        </div>
      )}

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
        {step > 0 ? (
          <Button type="button" variant="secondary" size="lg" onClick={() => goTo(step - 1)}>
            <ArrowLeft className="size-4" aria-hidden="true" />
            {copy.wizard.back}
          </Button>
        ) : (
          <span />
        )}
        {step === LAST_STEP && (
          <p className="text-xs text-muted" aria-live="polite">
            {upload.isUploading ? copy.footer.uploading : copy.footer.review}
          </p>
        )}
        {/* Separate keys: Continue must not turn into the submit button mid-click. */}
        {step === LAST_STEP ? (
          <Button
            key="submit"
            type="submit"
            size="lg"
            pending={isPending}
            disabled={upload.isUploading}
            className="w-full sm:w-auto"
          >
            {isPending ? copy.submitting : copy.submit}
          </Button>
        ) : (
          <Button key="next" type="button" size="lg" onClick={next} className="w-full sm:w-auto">
            {copy.wizard.next}
            <ArrowRight className="size-4" aria-hidden="true" />
          </Button>
        )}
      </div>
    </form>
  );
}

/** A step's panel. Hidden steps stay mounted so typed values and the upload survive. */
function Section({ title, hidden, children }: { title: string; hidden: boolean; children: ReactNode }) {
  return (
    <div hidden={hidden}>
      <Card className="flex flex-col gap-5 p-5 sm:p-6">
        <h2 className="text-lg font-semibold">{title}</h2>
        {children}
      </Card>
    </div>
  );
}

/** Where you are in the form. Finished steps can be clicked to go back. */
function StepBar({ step, onSelect }: { step: number; onSelect: (step: number) => void }) {
  const { lang, t } = useLocale();
  const copy = t.requestForm.wizard;
  return (
    <ol aria-label={copy.label} className="flex items-center gap-2">
      {STEP_KEYS.map((key, index) => (
        <li key={key} className={cn("flex items-center gap-2", index > 0 && "flex-1")}>
          {index > 0 && (
            <span
              aria-hidden="true"
              className={cn("h-0.5 flex-1", index <= step ? "bg-brand" : "bg-outline")}
            />
          )}
          <button
            type="button"
            disabled={index > step}
            aria-current={index === step ? "step" : undefined}
            onClick={() => onSelect(index)}
            className={cn(
              "min-h-11 rounded-full px-3 text-sm font-semibold whitespace-nowrap sm:px-4",
              index === step ? "bg-brand-strong text-white" : "bg-surface",
              index < step && "text-foreground hover:bg-elevated",
              index > step && "text-muted",
            )}
          >
            {formatNumber(index + 1, lang)} {copy.steps[key]}
          </button>
        </li>
      ))}
    </ol>
  );
}

/** What was entered on the first two steps, with a way back to each. */
function Summary({ control, onEdit }: { control: FormControl; onEdit: (step: number) => void }) {
  const { lang, t } = useLocale();
  const copy = t.requestForm;
  const values = useWatch({ control });
  const district = DISTRICTS.find((d) => d.name === values.district);
  const rows = [
    [
      [copy.bloodGroup, values.bloodGroup],
      [copy.units.label, formatNumber(Number(values.units), lang)],
      [copy.neededDate.label, values.neededDate && formatDate(values.neededDate, lang)],
      [copy.urgency.label, values.urgency && copy.urgency.options[values.urgency].label],
    ],
    [
      [copy.hospital.label, values.hospitalName],
      [copy.district.label, district && t.geo.districts[district.name]],
      [copy.phone.label, values.contactPhone],
    ],
  ];

  return (
    <Card className="flex flex-col gap-4 p-5 sm:p-6">
      <h2 className="text-lg font-semibold">{copy.wizard.summary}</h2>
      {rows.map((group, index) => (
        <div key={STEP_KEYS[index]} className="flex items-start gap-3 border-t border-outline/70 pt-4">
          <dl className="grid min-w-0 flex-1 gap-3 sm:grid-cols-2">
            {group.map(([label, value]) => (
              <div key={label} className="min-w-0">
                <dt className="text-xs text-muted">{label}</dt>
                <dd className="font-medium break-words">{value}</dd>
              </div>
            ))}
          </dl>
          <Button type="button" variant="secondary" onClick={() => onEdit(index)}>
            {copy.wizard.edit}
            <span className="sr-only"> {copy.wizard.steps[STEP_KEYS[index]]}</span>
          </Button>
        </div>
      ))}
    </Card>
  );
}

/** Fieldset wrapper for native radio groups, wired like Field for errors. */
function ChoiceGroup({
  id,
  legend,
  error,
  children,
}: {
  id: string;
  legend: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <fieldset
      role="radiogroup"
      aria-invalid={error ? true : undefined}
      aria-describedby={describedBy(id, error)}
      className="flex min-w-0 flex-col gap-2"
    >
      <legend className="mb-1.5 text-sm font-medium text-foreground">{legend}</legend>
      {children}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-sm text-brand-bright">
          {error}
        </p>
      )}
    </fieldset>
  );
}

/** Option order and icons only; the text comes from requestForm.urgency.options. */
const URGENCY_OPTIONS: { value: Urgency; icon: LucideIcon }[] = [
  { value: "urgent", icon: Siren },
  { value: "normal", icon: CalendarClock },
];

function UrgencyPicker({ register, error }: { register: Register; error?: string }) {
  const copy = useT().requestForm.urgency;
  return (
    <ChoiceGroup id="urgency" legend={copy.label} error={error}>
      <div className="grid gap-3 sm:grid-cols-2">
        {URGENCY_OPTIONS.map(({ value, icon: Icon }) => (
          <label
            key={value}
            className={cn(
              choiceClasses(!!error),
              "flex min-h-16 items-center gap-3 p-4",
              value === "urgent"
                ? "has-checked:border-brand has-checked:bg-brand/10"
                : "has-checked:border-muted has-checked:bg-elevated",
            )}
          >
            <input
              type="radio"
              value={value}
              className="size-4 shrink-0 accent-brand focus-visible:outline-none"
              {...register("urgency")}
            />
            <Icon
              className={cn("size-5 shrink-0", value === "urgent" ? "text-brand-bright" : "text-muted")}
              aria-hidden="true"
            />
            <span className="flex flex-col">
              <span className={cn("font-medium", value === "urgent" && "text-brand-bright")}>
                {copy.options[value].label}
              </span>
              <span className="text-xs text-muted">{copy.options[value].hint}</span>
            </span>
          </label>
        ))}
      </div>
    </ChoiceGroup>
  );
}

function UnitsStepper({
  control,
  register,
  setValue,
  error,
}: {
  control: FormControl;
  register: Register;
  setValue: UseFormSetValue<BloodRequestInput>;
  error?: string;
}) {
  const { lang, t } = useLocale();
  const copy = t.requestForm.units;
  const current = Number(useWatch({ control, name: "units" })) || 0;
  const step = (delta: number) =>
    setValue("units", Math.min(LIMITS.maxUnits, Math.max(1, current + delta)), {
      shouldValidate: true,
      shouldDirty: true,
    });
  const stepClasses =
    "grid size-11 shrink-0 place-items-center rounded-button border border-outline bg-surface text-foreground transition-colors hover:border-muted/60 disabled:opacity-40";

  return (
    <Field
      id="units"
      label={copy.label}
      error={error}
      hint={interpolate(copy.hint, { min: formatNumber(1, lang), max: formatNumber(LIMITS.maxUnits, lang) })}
    >
      <div className="flex items-center gap-2">
        <button
          type="button"
          className={stepClasses}
          onClick={() => step(-1)}
          disabled={current <= 1}
          aria-controls="units"
        >
          <Minus className="size-4" aria-hidden="true" />
          <span className="sr-only">{copy.fewer}</span>
        </button>
        <Input
          id="units"
          type="number"
          inputMode="numeric"
          min={1}
          max={LIMITS.maxUnits}
          step={1}
          enterKeyHint="next"
          className="text-center text-lg font-semibold tabular-nums"
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy("units", error, true)}
          {...register("units", { valueAsNumber: true })}
        />
        <button
          type="button"
          className={stepClasses}
          onClick={() => step(1)}
          disabled={current >= LIMITS.maxUnits}
          aria-controls="units"
        >
          <Plus className="size-4" aria-hidden="true" />
          <span className="sr-only">{copy.more}</span>
        </button>
      </div>
    </Field>
  );
}

function DescriptionField({
  control,
  register,
  error,
}: {
  control: FormControl;
  register: Register;
  error?: string;
}) {
  const { lang, t } = useLocale();
  const copy = t.requestForm.description;
  const length = (useWatch({ control, name: "description" }) ?? "").length;
  const max = LIMITS.descriptionMaxLength;
  const errorOrHint = describedBy("description", error, true);

  return (
    <Field id="description" label={copy.label} optional error={error} hint={copy.hint}>
      <Textarea
        id="description"
        rows={4}
        maxLength={max}
        aria-invalid={error ? true : undefined}
        aria-describedby={cn(errorOrHint, "description-count")}
        {...register("description")}
      />
      <p
        id="description-count"
        className={cn(
          "-mt-0.5 text-right text-xs tabular-nums",
          length >= max * 0.9 ? "text-warning" : "text-muted",
        )}
      >
        {interpolate(copy.counter, { count: formatNumber(length, lang), max: formatNumber(max, lang) })}
      </p>
    </Field>
  );
}

function SuccessPanel() {
  const copy = useT().requestForm.success;
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <Card role="status" className="flex animate-fade-up flex-col items-center gap-4 p-6 text-center sm:p-10">
      <span className="grid size-14 place-items-center rounded-full bg-success/10 text-success">
        <CircleCheck className="size-7" aria-hidden="true" />
      </span>
      <h2 ref={headingRef} tabIndex={-1} className="text-2xl font-semibold tracking-tight focus:outline-none">
        {copy.title}
      </h2>
      <p className="max-w-md text-muted">{copy.body}</p>
      <div className="mt-2 flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
        <ButtonLink href="/account">{copy.myRequests}</ButtonLink>
        <ButtonLink href="/requests" variant="secondary">
          {copy.browse}
        </ButtonLink>
      </div>
    </Card>
  );
}
