import { HttpStatus } from '@nestjs/common';

// Erro de regra de negócio: o código vai para o cliente, que pode tratar cada caso.
export class DomainError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status: HttpStatus = HttpStatus.UNPROCESSABLE_ENTITY,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'DomainError';
  }
}

export const notFound = (code: string, message: string) =>
  new DomainError(code, message, HttpStatus.NOT_FOUND);

export const conflict = (code: string, message: string, details?: unknown) =>
  new DomainError(code, message, HttpStatus.CONFLICT, details);

export const forbidden = (code: string, message: string) =>
  new DomainError(code, message, HttpStatus.FORBIDDEN);

export const unprocessable = (code: string, message: string, details?: unknown) =>
  new DomainError(code, message, HttpStatus.UNPROCESSABLE_ENTITY, details);
