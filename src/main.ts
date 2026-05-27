import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.createApplicationContext(AppModule);

  process.on('uncaughtException', (err) => {
    console.error('Unhandled Exception', err);
  });
  process.on('unhandledRejection', (reason, promise) => {
    console.error('Unhandled Rejection', reason);
  });
}
bootstrap();