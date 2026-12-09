import { applyDecorators, BadRequestException, type PipeTransform } from '@nestjs/common';
import { ApiBody, ApiResponse, type ApiResponseSchemaHost } from '@nestjs/swagger';
import { z } from 'zod';

type SchemaObject = ApiResponseSchemaHost['schema'];

// Converte um schema Zod do @meurole/contracts para o formato que o Swagger entende.
export function apiSchema(schema: z.ZodType, io: 'input' | 'output' = 'output'): SchemaObject {
  return z.toJSONSchema(schema, {
    target: 'openapi-3.0',
    unrepresentable: 'any',
    io,
  }) as SchemaObject;
}

export class ZodValidationPipe<Schema extends z.ZodType> implements PipeTransform<
  unknown,
  z.infer<Schema>
> {
  constructor(private readonly schema: Schema) {}

  transform(value: unknown): z.infer<Schema> {
    const result = this.schema.safeParse(value);
    if (!result.success) {
      throw new BadRequestException({
        message: 'Dados inválidos',
        details: z.flattenError(result.error),
      });
    }
    return result.data;
  }
}

export function ApiZodBody(schema: z.ZodType) {
  return ApiBody({ schema: apiSchema(schema, 'input') });
}

export function ApiZodResponse(status: number, schema: z.ZodType, description?: string) {
  return applyDecorators(ApiResponse({ status, description, schema: apiSchema(schema) }));
}

export function ApiErrorResponse(status: number, description: string) {
  return ApiResponse({ status, description, schema: { $ref: '#/components/schemas/ApiError' } });
}
