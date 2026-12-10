import type { StatusLabel, StatusTone } from '@meurole/brand';

const toneClasses: Record<StatusTone, string> = {
  neutral: 'bg-areia text-grafite-suave',
  positive: 'bg-cortina-clara text-confirmado',
  attention: 'bg-holofote-claro text-holofote-escuro',
  critical: 'bg-alerta-claro text-alerta',
};

export function StatusBadge({ status }: { status: StatusLabel }) {
  return (
    <span
      className={`inline-flex items-center rounded-lg px-2.5 py-1 text-xs font-semibold ${toneClasses[status.tone]}`}
    >
      {status.label}
    </span>
  );
}
