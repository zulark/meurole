'use client';

export function QuantityStepper({
  label,
  value,
  max,
  onChange,
}: {
  label: string;
  value: number;
  max: number;
  onChange: (value: number) => void;
}) {
  const button =
    'flex size-11 items-center justify-center rounded-xl bg-areia text-lg font-bold hover:bg-linha disabled:opacity-40';
  return (
    <div className="flex items-center gap-3" role="group" aria-label={label}>
      <button
        type="button"
        className={button}
        onClick={() => onChange(value - 1)}
        disabled={value <= 0}
        aria-label={`Remover ${label}`}
      >
        −
      </button>
      <span className="w-6 text-center font-mono text-lg font-semibold" aria-live="polite">
        {value}
      </span>
      <button
        type="button"
        className={button}
        onClick={() => onChange(value + 1)}
        disabled={value >= max}
        aria-label={`Adicionar ${label}`}
      >
        +
      </button>
    </div>
  );
}
