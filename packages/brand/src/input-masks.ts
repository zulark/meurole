// Máscaras aplicadas enquanto a pessoa digita; a validação de verdade fica nos contratos.
const onlyDigits = (value: string) => value.replace(/\D/g, '');

export function maskCpfInput(value: string) {
  const digits = onlyDigits(value).slice(0, 11);
  return digits
    .replace(/^(\d{3})(\d)/, '$1.$2')
    .replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/\.(\d{3})(\d{1,2})$/, '.$1-$2');
}

export function maskPhoneInput(value: string) {
  const digits = onlyDigits(value).slice(0, 11);
  if (digits.length <= 2) return digits.length ? `(${digits}` : '';
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  const splitAt = digits.length === 11 ? 7 : 6;
  return `(${digits.slice(0, 2)}) ${digits.slice(2, splitAt)}-${digits.slice(splitAt)}`;
}

// Aceita o CNPJ alfanumérico: letras e números nas 12 primeiras posições.
export function maskCnpjInput(value: string) {
  const characters = value
    .toUpperCase()
    .replace(/[^0-9A-Z]/g, '')
    .slice(0, 14);
  const parts = [
    characters.slice(0, 2),
    characters.slice(2, 5),
    characters.slice(5, 8),
    characters.slice(8, 12),
    characters.slice(12, 14),
  ];
  let masked = parts[0]!;
  if (parts[1]) masked += `.${parts[1]}`;
  if (parts[2]) masked += `.${parts[2]}`;
  if (parts[3]) masked += `/${parts[3]}`;
  if (parts[4]) masked += `-${parts[4]}`;
  return masked;
}

export function maskDateInput(value: string) {
  const digits = onlyDigits(value).slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

// "(11) 99999-8888" → "+5511999998888"; devolve null se não tiver DDD + número.
export function phoneToE164(value: string) {
  const digits = onlyDigits(value);
  return digits.length === 10 || digits.length === 11 ? `+55${digits}` : null;
}

// "20/04/1995" → "1995-04-20"; devolve null se a data não existir.
export function brazilianDateToIso(value: string) {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value.trim());
  if (!match) return null;
  const [, day, month, year] = match;
  const date = new Date(`${year}-${month}-${day}T12:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.getUTCDate() !== Number(day)) return null;
  return `${year}-${month}-${day}`;
}

export function ageOn(isoBirthDate: string, today: Date) {
  const [year, month, day] = isoBirthDate.split('-').map(Number) as [number, number, number];
  let age = today.getFullYear() - year;
  const hadBirthday =
    today.getMonth() + 1 > month || (today.getMonth() + 1 === month && today.getDate() >= day);
  if (!hadBirthday) age -= 1;
  return age;
}
