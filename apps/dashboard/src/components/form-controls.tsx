'use client';

import type { ComponentProps, ReactNode } from 'react';
import { useFormStatus } from 'react-dom';

const inputClasses =
  'w-full rounded-xl border border-linha bg-cracha px-3.5 py-2.5 text-sm text-grafite placeholder:text-nevoa transition-colors focus:border-grafite focus:outline-none';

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
  label: string;
  hint?: string;
}

export function CheckboxField({ label, hint, id, name, ...inputProps }: CheckboxFieldProps) {
  const fieldId = id ?? name;
  return (
    <label htmlFor={fieldId} className="flex items-start gap-3">
      <input
        id={fieldId}
        name={name}
        type="checkbox"
        className="mt-0.5 size-4 accent-holofote"
        {...inputProps}
      />
      <span className="flex flex-col gap-0.5">
        <span className="text-sm font-semibold">{label}</span>
        {hint ? <span className="text-xs text-nevoa">{hint}</span> : null}
      </span>
    </label>
  );
}

const buttonVariants = {
  primary: 'bg-holofote text-grafite hover:bg-holofote-escuro hover:text-cracha',
  secondary: 'bg-grafite text-camarim hover:bg-grafite-suave',
  quiet: 'bg-areia text-grafite hover:bg-linha',
  danger: 'bg-alerta-claro text-alerta hover:bg-alerta hover:text-cracha',
} as const;

export type ButtonVariant = keyof typeof buttonVariants;

export function buttonClasses(variant: ButtonVariant = 'primary') {
  return `inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${buttonVariants[variant]}`;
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
    <button type="submit" disabled={pending} className={buttonClasses(variant)} {...buttonProps}>
      {pending ? pendingLabel : children}
    </button>
  );
}

export function FormMessage({ message, ok }: { message: string | null; ok?: boolean }) {
  if (!message) return null;
  return (
    <p
      role={ok ? 'status' : 'alert'}
      className={`rounded-xl px-3.5 py-2.5 text-sm ${ok ? 'bg-cortina-clara text-cortina' : 'bg-alerta-claro text-alerta'}`}
    >
      {message}
    </p>
  );
}
