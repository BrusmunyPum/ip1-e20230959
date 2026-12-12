import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus } from '@nestjs/common';
import type { Request, Response } from 'express';

// Appendix B error envelope: every failure has the same shape.
@Catch()
export class HttpErrorFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const http = host.switchToHttp();
    const res = http.getResponse<Response>();
    const req = http.getRequest<Request>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message: string | string[] = 'Internal server error';
    let fieldErrors: Record<string, string> | undefined;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const body = exception.getResponse();
      if (typeof body === 'string') message = body;
      else {
        const b = body as { message?: string | string[]; fieldErrors?: Record<string, string> };
        message = b.message ?? exception.message;
        fieldErrors = b.fieldErrors;
      }
    }

    res.status(status).json({
      statusCode: status,
      error: HttpStatus[status]
        ?.toLowerCase()
        .split('_')
        .map((w) => w[0].toUpperCase() + w.slice(1))
        .join(' '),
      message,
      ...(fieldErrors ? { fieldErrors } : {}),
      timestamp: new Date().toISOString(),
      path: req.originalUrl,
    });
  }
}
