"use client";

import { useId } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

export function useEditorFieldId(explicitId?: string) {
  const generatedId = useId()
  return explicitId ?? `editor-field-${generatedId.replace(/[^a-zA-Z0-9_-]/g, '')}`
}

export function FieldLabel({
  label,
  required = false,
}: {
  label: string
  required?: boolean
}) {
  return (
    <span className="inline-flex min-w-0 flex-wrap items-center gap-1">
      <span>{label}</span>
      {required ? (
        <span className="text-[var(--dashboard-accent)]" aria-label="required">
          *
        </span>
      ) : null}
    </span>
  )
}

function FieldError({ message, id }: { message?: string; id: string }) {
  return message ? (
    <p
      id={id}
      className="text-xs leading-5 text-[var(--dashboard-danger)]"
      role="alert"
    >
      {message}
    </p>
  ) : null
}

export function TextField({
  label,
  value,
  onChange,
  placeholder,
  hint,
  required = false,
  error,
  id: explicitId,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  hint?: string
  required?: boolean
  error?: string
  id?: string
}) {
  const id = useEditorFieldId(explicitId)
  const errorId = `${id}-error`
  const describedBy = [hint ? `${id}-hint` : null, error ? errorId : null].filter(Boolean).join(' ') || undefined
  return (
    <div className="min-w-0 space-y-2">
      <Label htmlFor={id}>
        <FieldLabel label={label} required={required} />
      </Label>
      {hint ? (
        <p
          id={`${id}-hint`}
          className="text-xs leading-5 text-muted-foreground"
        >
          {hint}
        </p>
      ) : null}
      <Input
        id={id}
        name={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-describedby={describedBy}
        aria-invalid={Boolean(error)}
        required={required}
      />
      <FieldError message={error} id={errorId} />
    </div>
  )
}

export function TextAreaField({
  label,
  value,
  onChange,
  placeholder,
  hint,
  required = false,
  error,
  id: explicitId,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  hint?: string
  required?: boolean
  error?: string
  id?: string
}) {
  const id = useEditorFieldId(explicitId)
  const errorId = `${id}-error`
  const describedBy = [hint ? `${id}-hint` : null, error ? errorId : null].filter(Boolean).join(' ') || undefined
  return (
    <div className="min-w-0 space-y-2">
      <Label htmlFor={id}>
        <FieldLabel label={label} required={required} />
      </Label>
      {hint ? (
        <p
          id={`${id}-hint`}
          className="text-xs leading-5 text-muted-foreground"
        >
          {hint}
        </p>
      ) : null}
      <Textarea
        id={id}
        name={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        rows={3}
        aria-describedby={describedBy}
        aria-invalid={Boolean(error)}
        required={required}
      />
      <FieldError message={error} id={errorId} />
    </div>
  )
}

export function SelectField({
  label,
  value,
  onChange,
  options,
  required = false,
  error,
  id: explicitId,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  options: Array<{ value: string; label: string }>
  required?: boolean
  error?: string
  id?: string
}) {
  const id = useEditorFieldId(explicitId)
  const errorId = `${id}-error`
  return (
    <div className="min-w-0 space-y-2">
      <Label htmlFor={id}>
        <FieldLabel label={label} required={required} />
      </Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger
          id={id}
          className="w-full"
          aria-label={label}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <FieldError message={error} id={errorId} />
    </div>
  )
}

export function NumberField({
  label,
  value,
  onChange,
  min = 1,
  max = 24,
  required = false,
  error,
  id: explicitId,
}: {
  label: string
  value: number
  onChange: (value: number) => void
  min?: number
  max?: number
  required?: boolean
  error?: string
  id?: string
}) {
  const id = useEditorFieldId(explicitId)
  const errorId = `${id}-error`
  return (
    <div className="min-w-0 space-y-2">
      <Label htmlFor={id}>
        <FieldLabel label={label} required={required} />
      </Label>
      <Input
        id={id}
        name={id}
        type="number"
        min={min}
        max={max}
        value={value}
        onChange={(event) =>
          onChange(
            Math.min(max, Math.max(min, Number(event.target.value) || min)),
          )
        }
        className="font-[var(--font-dm-mono)] tabular-nums"
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        required={required}
      />
      <FieldError message={error} id={errorId} />
    </div>
  )
}

export function ToggleField({
  label,
  checked,
  onChange,
  id: explicitId,
}: {
  label: string
  checked: boolean
  onChange: (value: boolean) => void
  id?: string
}) {
  const id = useEditorFieldId(explicitId)
  return (
    <div className="flex min-h-11 min-w-0 items-center justify-between gap-4 rounded-xl border border-border bg-muted/30 px-3.5 text-sm font-semibold">
      <Label htmlFor={id} className="min-w-0 text-pretty">
        <FieldLabel label={label} />
      </Label>
      <Switch id={id} checked={checked} onCheckedChange={onChange} aria-label={label} />
    </div>
  )
}
