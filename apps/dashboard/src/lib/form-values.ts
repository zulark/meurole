// Leitura dos campos de formulário digitados no padrão brasileiro.
export function textOf(formData: FormData, name: string): string {
  return String(formData.get(name) ?? '').trim();
}

export function optionalTextOf(formData: FormData, name: string): string | undefined {
  return textOf(formData, name) || undefined;
}

export function checkboxOf(formData: FormData, name: string): boolean {
  return formData.get(name) === 'on';
}

export function integerOf(formData: FormData, name: string): number | undefined {
  const value = textOf(formData, name);
  if (!value) return undefined;
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : undefined;
}

// "1.234,56", "80,00" ou "80" → centavos.
export function centsOf(formData: FormData, name: string): number | undefined {
  const value = textOf(formData, name).replace(/[R$\s]/g, '');
  if (!value) return undefined;
  const normalized = value.includes(',') ? value.replace(/\./g, '').replace(',', '.') : value;
  const reais = Number(normalized);
  return Number.isFinite(reais) ? Math.round(reais * 100) : undefined;
}

// "12,5" (%) → 1250 pontos-base.
export function basisPointsOf(formData: FormData, name: string): number | undefined {
  const value = textOf(formData, name).replace(',', '.');
  if (!value) return undefined;
  const percent = Number(value);
  return Number.isFinite(percent) ? Math.round(percent * 100) : undefined;
}
