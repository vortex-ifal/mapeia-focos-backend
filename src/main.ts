import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { AppLogger } from './infra';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  app.useLogger(app.get(AppLogger));

  app.enableCors({
    origin: true,
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );

  app.setGlobalPrefix('api');

  const apiMode = (process.env.API_MODE ?? 'dev').trim().toLowerCase();

  if (apiMode !== 'prod') {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('Mapeia Focos API')
      .setDescription(
        'API do backend do sistema Mapeia Focos para monitoramento, registro e controle de focos de vetores.',
      )
      .setVersion('0.1.0')
      .addBearerAuth()
      .addTag('Auth', 'Autenticação, emissão de tokens JWT e cadastro')
      .addTag('Occurrences', 'Registro e acompanhamento de ocorrências e focos')
      .addTag('Agents', 'Dashboard e recursos do módulo do agente de endemias')
      .addTag('Reports', 'Indicadores e relatórios operacionais')
      .build();

    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup('api/docs', app, document, {
      swaggerOptions: {
        persistAuthorization: true,
      },
    });
  }

  const port = process.env.PORT ?? 8000;

  await app.listen(port);

  if (apiMode !== 'prod') {
    const logger = new Logger('Bootstrap');
    logger.log(`Aplicação rodando em: http://localhost:${port}/api`);
    logger.log(`Swagger disponível em: http://localhost:${port}/api/docs`);
  }
}
void bootstrap();
