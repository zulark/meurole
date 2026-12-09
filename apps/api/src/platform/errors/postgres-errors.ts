const UNIQUE_VIOLATION = '23505';
const CHECK_VIOLATION = '23514';
const FOREIGN_KEY_VIOLATION = '23503';

interface PostgresError {
  code?: string;
  constraint_name?: string;
  cause?: unknown;
}

// O drizzle embrulha o erro do driver em `cause`.
function postgresErrorOf(error: unknown): PostgresError | undefined {
  let current: unknown = error;
  for (let depth = 0; depth < 3 && current; depth++) {
    if (typeof current === 'object' && current !== null && 'code' in current) {
      return current as PostgresError;
    }
    current = (current as PostgresError).cause;
  }
  return undefined;
}

export function isUniqueViolation(error: unknown, constraintName?: string): boolean {
  const postgresError = postgresErrorOf(error);
  return (
    postgresError?.code === UNIQUE_VIOLATION &&
    (!constraintName || postgresError.constraint_name === constraintName)
  );
}

export function isCheckViolation(error: unknown, constraintName?: string): boolean {
  const postgresError = postgresErrorOf(error);
  return (
    postgresError?.code === CHECK_VIOLATION &&
    (!constraintName || postgresError.constraint_name === constraintName)
  );
}

export function isForeignKeyViolation(error: unknown): boolean {
  return postgresErrorOf(error)?.code === FOREIGN_KEY_VIOLATION;
}
