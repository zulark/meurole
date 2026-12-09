import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { ApiError } from '@meurole/contracts';
import type { FastifyReply, FastifyRequest } from 'fastify';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const httpContext = host.switchToHttp();
    const reply = httpContext.getResponse<FastifyReply>();
    const request = httpContext.getRequest<FastifyRequest>();

    const status =
      exception instanceof HttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;

    if (status >= 500) this.logger.error(exception);

    const body: ApiError = {
      code: exception instanceof HttpException ? codeFor(status) : 'internal_error',
      message:
        exception instanceof HttpException ? exception.message : 'Erro interno. Tente novamente.',
      requestId: String(request.id),
      details: exception instanceof HttpException ? detailsOf(exception) : undefined,
    };

    void reply.status(status).send(body);
  }
}

function codeFor(status: number): string {
  return (HttpStatus[status] ?? 'error').toLowerCase();
}

function detailsOf(exception: HttpException): unknown {
  const response = exception.getResponse();
  return typeof response === 'object' && response !== null && 'details' in response
    ? response.details
    : undefined;
}
