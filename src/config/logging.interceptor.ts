import {
  CallHandler,
  ExecutionContext,
  HttpException,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { Observable, catchError, tap, throwError } from 'rxjs';

interface AuthenticatedRequest extends Request {
  user?: {
    sub?: string;
  };
}

/**
 * Global HTTP interceptor that logs every incoming request with status code and duration.
 */
@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger('HTTP');

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') {
      return next.handle();
    }

    const http = context.switchToHttp();
    const request = http.getRequest<AuthenticatedRequest>();
    const response = http.getResponse<Response>();
    const { method, originalUrl } = request;
    const userId = request.user?.sub;
    const startedAt = Date.now();

    return next.handle().pipe(
      tap(() => {
        this.logRequest(method, originalUrl, response.statusCode, Date.now() - startedAt, userId);
      }),
      catchError((error: unknown) => {
        const statusCode = error instanceof HttpException ? error.getStatus() : 500;
        this.logRequest(method, originalUrl, statusCode, Date.now() - startedAt, userId);
        return throwError(() => error);
      }),
    );
  }

  private logRequest(
    method: string,
    url: string,
    statusCode: number,
    durationMs: number,
    userId?: string,
  ): void {
    const userSuffix = userId ? ` user=${userId}` : '';
    const message = `${method} ${url} ${statusCode} - ${durationMs}ms${userSuffix}`;

    if (statusCode >= 500) {
      this.logger.error(message);
      return;
    }

    if (statusCode >= 400) {
      this.logger.warn(message);
      return;
    }

    this.logger.log(message);
  }
}
