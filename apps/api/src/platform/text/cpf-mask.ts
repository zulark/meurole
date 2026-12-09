export function maskCpf(lastFourDigits: string | null): string | null {
  if (!lastFourDigits) return null;
  return `***.***.*${lastFourDigits.slice(0, 2)}-${lastFourDigits.slice(2)}`;
}
