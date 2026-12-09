// Gera um CPF válido (dígitos verificadores corretos) e único o bastante para os testes.
export function generateCpf(): string {
  const baseDigits = Array.from({ length: 9 }, () => Math.floor(Math.random() * 10));
  if (baseDigits.every((digit) => digit === baseDigits[0]))
    baseDigits[8] = (baseDigits[0]! + 1) % 10;
  const checkDigit = (digits: number[]) => {
    const weightStart = digits.length + 1;
    const sum = digits.reduce((total, digit, index) => total + digit * (weightStart - index), 0);
    const remainder = (sum * 10) % 11;
    return remainder === 10 ? 0 : remainder;
  };
  const firstCheck = checkDigit(baseDigits);
  const secondCheck = checkDigit([...baseDigits, firstCheck]);
  return [...baseDigits, firstCheck, secondCheck].join('');
}
