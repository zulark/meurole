'use client';

import type { ComponentProps, ReactNode } from 'react';
import { useFormStatus } from 'react-dom';
import { buttonClasses, type ButtonVariant } from '@/components/button-classes';

// 16px no celular para o iOS não dar zoom ao focar; volta a 14px a partir de sm.
const inputClasses =
  'w-full min-w-0 rounded-xl border border-linha bg-cracha px-3.5 py-3 text-base text-grafite placeholder:text-nevoa transition-colors focus:border-grafite focus:outline-none disabled:opacity-60 sm:py-2.5 sm:text-sm';

interface FieldProps extends ComponentProps<'input'> {
  label: string;
  hint?: string;
}

export function Field({ label, hint, id, name, className, ...inputProps }: FieldProps) {
  const fieldId = id ?? name;
  return (
    <label htmlFor={fieldId} className={`flex flex-col gap-1.5 ${className ?? ''}`}>
      <span className="text-sm font-semibold">{label}</span>
      <input id={fieldId} name={name} className={inputClasses} {...inputProps} />
      {hint ? <span className="text-xs text-nevoa">{hint}</span> : null}
    </label>
  );
}

interface SelectFieldProps extends ComponentProps<'select'> {
  label: string;
  options: { value: string; label: string }[];
  placeholder?: string;
}

export function SelectField({
  label,
  options,
  placeholder,
  id,
  name,
  ...selectProps
}: SelectFieldProps) {
  const fieldId = id ?? name;
  return (
    <label htmlFor={fieldId} className="flex flex-col gap-1.5">
      <span className="text-sm font-semibold">{label}</span>
      <select id={fieldId} name={name} className={inputClasses} {...selectProps}>
        {placeholder !== undefined ? <option value="">{placeholder}</option> : null}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

interface TextAreaFieldProps extends ComponentProps<'textarea'> {
  label: string;
}

export function TextAreaField({
  label,
  id,
  name,
  className,
  ...textAreaProps
}: TextAreaFieldProps) {
  const fieldId = id ?? name;
  return (
    <label htmlFor={fieldId} className={`flex flex-col gap-1.5 ${className ?? ''}`}>
      <span className="text-sm font-semibold">{label}</span>
      <textarea id={fieldId} name={name} rows={4} className={inputClasses} {...textAreaProps} />
    </label>
  );
}

interface CheckboxFieldProps extends ComponentProps<'input'> {
  label: ReactNode;
  hint?: string;
}

export function CheckboxField({ label, hint, id, name, ...inputProps }: CheckboxFieldProps) {
  const fieldId = id ?? name;
  return (
    <label htmlFor={fieldId} className="flex cursor-pointer items-start gap-3 py-1">
      <input
        id={fieldId}
        name={name}
        type="checkbox"
        className="mt-0.5 size-5 shrink-0 accent-holofote sm:size-4"
        {...inputProps}
      />
      <span className="flex flex-col gap-0.5">
        <span className="text-sm font-semibold">{label}</span>
        {hint ? <span className="text-xs text-nevoa">{hint}</span> : null}
      </span>
    </label>
  );
}

interface SubmitButtonProps {
  children: ReactNode;
  pendingLabel: string;
  variant?: ButtonVariant;
  name?: string;
  value?: string;
  formAction?: ComponentProps<'button'>['formAction'];
}

export function SubmitButton({
  children,
  pendingLabel,
  variant = 'primary',
  ...buttonProps
}: SubmitButtonProps) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className={`${buttonClasses(variant)} min-h-11`}
      {...buttonProps}
    >
      {pending ? pendingLabel : children}
    </button>
  );
}

export function FormMessage({ message, ok }: { message: string | null; ok?: boolean }) {
  if (!message) return null;
  return (
    <p
      role={ok ? 'status' : 'alert'}
      className={`rounded-xl px-3.5 py-2.5 text-sm ${ok ? 'bg-cortina-clara text-confirmado' : 'bg-alerta-claro text-alerta'}`}
    >
      {message}
    </p>
  );
}
