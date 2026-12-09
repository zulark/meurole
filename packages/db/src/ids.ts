import { v7 as uuidv7 } from 'uuid';

// UUID v7: ordenável no tempo, mantém os índices de chave primária compactos.
export function newId(): string {
  return uuidv7();
}
