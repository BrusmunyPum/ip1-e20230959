import { BadRequestException, INestApplication, ValidationError, ValidationPipe } from '@nestjs/common';
import { HttpErrorFilter } from './common/http-error.filter.js';

// Turns class-validator errors into one message per field: { field: 'first message' }
function toFieldErrors(errors: ValidationError[], prefix = ''): Record<string, string> {
  const out: Record<string, string> = {};
  for (const e of errors) {
    const path = prefix ? `${prefix}.${e.property}` : e.property;
    if (e.constraints) out[path] = Object.values(e.constraints)[0];
    if (e.children?.length) Object.assign(out, toFieldErrors(e.children, path));
  }
  return out;
}

// Shared by main.ts and the e2e tests, so tests run the app exactly as it runs for real
export function configureApp(app: INestApplication) {
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // strip properties that are not in the DTO...
      forbidNonWhitelisted: true, // ...or rather, refuse the request with 400
      transform: true, // turn plain JSON / query strings into DTO instances with real types
      exceptionFactory: (errors) => {
        const fieldErrors = toFieldErrors(errors);
        return new BadRequestException({
          message: Object.values(fieldErrors), // array, as in the course error format
          error: 'Bad Request',
          fieldErrors,
        });
      },
    }),
  );
  app.useGlobalFilters(new HttpErrorFilter()); // one error shape for every failure
  app.enableCors({ origin: process.env.WEB_ORIGIN ?? 'http://localhost:5173' });
}
