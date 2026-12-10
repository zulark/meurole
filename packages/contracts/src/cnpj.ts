// Desde julho de 2026 a Receita emite CNPJ alfanumérico: as 12 primeiras posições aceitam
// letras e números, e os 2 dígitos verificadores continuam numéricos (IN RFB 2.229/2024).
export function normalizeCnpj(rawCnpj: string): string {
  return rawCnpj.toUpperCase().replace(/[^0-9A-Z]/g, '');
}

function checkDigitOf(base: string): number {
  const weights =
    base.length === 12
      ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
      : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  const sum = base
    .split('')
    .reduce(
      (total, character, index) => total + (character.charCodeAt(0) - 48) * weights[index]!,
      0,
    );
  const remainder = sum % 11;
  return remainder < 2 ? 0 : 11 - remainder;
}

export function isValidCnpj(rawCnpj: string): boolean {
  const cnpj = normalizeCnpj(rawCnpj);
  if (!/^[0-9A-Z]{12}\d{2}$/.test(cnpj) || /^(.)\1{13}$/.test(cnpj)) return false;
  const firstDigit = checkDigitOf(cnpj.slice(0, 12));
  const secondDigit = checkDigitOf(cnpj.slice(0, 12) + firstDigit);
  return cnpj.endsWith(`${firstDigit}${secondDigit}`);
}

export function formatCnpj(rawCnpj: string): string {
  const cnpj = normalizeCnpj(rawCnpj);
  if (cnpj.length !== 14) return rawCnpj;
  return `${cnpj.slice(0, 2)}.${cnpj.slice(2, 5)}.${cnpj.slice(5, 8)}/${cnpj.slice(8, 12)}-${cnpj.slice(12)}`;
}
