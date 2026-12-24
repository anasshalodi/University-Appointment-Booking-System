import { INestApplication, ValidationPipe } from '@nestjs/common';

/** Everything the server and the integration tests must configure in the same way. */
export function setupApp(app: INestApplication) {
  app.setGlobalPrefix('api/v1');
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
}
