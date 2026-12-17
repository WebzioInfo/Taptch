import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AllExceptionsFilter } from './common/filters/http-exception.filter';
import { TransformInterceptor } from './common/interceptors/transform.interceptor';
import { TimingInterceptor } from './common/interceptors/timing.interceptor';
import { validateRazorpayStartupConfig } from './modules/orders/razorpay.client';
import { ValidationPipe, Logger } from '@nestjs/common';
import { json, urlencoded } from 'express';
import * as dotenv from 'dotenv';
import * as path from 'path';

// Load environment configuration
dotenv.config({ path: path.resolve('.env.local') });
dotenv.config({ path: path.resolve('.env') });

async function createConfiguredApp() {
  const logger = new Logger('TaptchBackendBootstrap');
  const app = await NestFactory.create(AppModule);

  // Large payload middleware for canvas studio vector JSON and high-res previews
  app.use(
    json({
      limit: '25mb',
      verify: (req: any, _res, buf) => {
        req.rawBody = buf;
      },
    }),
  );
  app.use(urlencoded({ limit: '25mb', extended: true }));

  // Cookie parsing middleware
  app.use((req: any, _res: any, next: any) => {
    if (!req.cookies && req.headers?.cookie) {
      req.cookies = {};
      const parts = req.headers.cookie.split(';');
      for (const part of parts) {
        const [k, ...v] = part.trim().split('=');
        if (k) {
          try {
            req.cookies[k] = decodeURIComponent(v.join('='));
          } catch {
            req.cookies[k] = v.join('=');
          }
        }
      }
    } else if (!req.cookies) {
      req.cookies = {};
    }
    next();
  });

  // Global exception filter, timing, and response envelope
  app.useGlobalFilters(new AllExceptionsFilter());
  app.useGlobalInterceptors(new TimingInterceptor(), new TransformInterceptor());

  // Input validation pipe
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidUnknownValues: false,
    }),
  );

  // CORS Configuration - Multi-domain production support
  const defaultOrigins = [
    'https://www.taptch.com',
    'https://taptch.com',
    'https://taptch.webziotech.in',
    'https://shop.taptch.com',
    'https://app.taptch.com',
    'http://localhost:5173',
    'http://localhost:3000',
    'http://localhost:4000',
    'http://127.0.0.1:5173',
  ];

  const envOrigins = process.env.ALLOWED_ORIGINS
    ? process.env.ALLOWED_ORIGINS.split(',').map((o) => o.trim().replace(/\/+$/, ''))
    : [];

  const allowedOriginsSet = new Set([...defaultOrigins, ...envOrigins]);

  app.enableCors({
    maxAge: 86400,
    origin: (origin, callback) => {
      // Allow requests with no origin (mobile clients, curl, server-to-server health checks)
      if (!origin) {
        return callback(null, true);
      }

      const normalizedOrigin = origin.trim().replace(/\/+$/, '');

      // Check explicit allowlist
      if (allowedOriginsSet.has(normalizedOrigin)) {
        return callback(null, true);
      }

      // Allow any subdomain of taptch.com (*.taptch.com)
      if (/^https:\/\/([a-zA-Z0-9-]+\.)?taptch\.com$/i.test(normalizedOrigin)) {
        return callback(null, true);
      }

      // Allow any subdomain of webziotech.in (*.webziotech.in)
      if (/^https:\/\/([a-zA-Z0-9-]+\.)?webziotech\.in$/i.test(normalizedOrigin)) {
        return callback(null, true);
      }

      // Allow local development origins
      if (process.env.NODE_ENV !== 'production' && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(normalizedOrigin)) {
        return callback(null, true);
      }

      logger.warn(`Blocked CORS request from origin: ${origin}`);
      callback(new Error(`CORS policy blocked access from origin: ${origin}`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    optionsSuccessStatus: 204,
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'X-Requested-With',
      'Accept',
      'Origin',
      'x-test-user-id',
      'x-test-role',
      'x-test-org-id',
    ],
  });

  // Swagger OpenAPI documentation
  if (process.env.NODE_ENV !== 'production' || process.env.ENABLE_API_DOCS === 'true') {
    const config = new DocumentBuilder()
      .setTitle('TAPTCH API')
      .setDescription('TAPTCH High-Scale NFC Digital Identity & Dynamic QR API Engine')
      .setVersion('2.0')
      .addBearerAuth()
      .build();

    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('api/docs', app, document);
  }

  // Graceful shutdown
  app.enableShutdownHooks();

  return { app, logger };
}

let cachedExpressApp: any = null;
let initPromise: Promise<any> | null = null;

async function getServerlessExpressApp() {
  if (cachedExpressApp) return cachedExpressApp;
  if (!initPromise) {
    initPromise = createConfiguredApp()
      .then(async ({ app }) => {
        await app.init();
        cachedExpressApp = app.getHttpAdapter().getInstance();
        return cachedExpressApp;
      })
      .catch((err) => {
        initPromise = null;
        console.error('[TaptchBackendBootstrap] Serverless initialization failed:', err?.message || err);
        throw err;
      });
  }
  return initPromise;
}

export default async function handler(req: any, res: any) {
  const expressApp = await getServerlessExpressApp();
  return expressApp(req, res);
}

async function bootstrap() {
  const { app, logger } = await createConfiguredApp();
  const port = process.env.PORT || process.env.BACKEND_PORT || 4000;
  await app.listen(port);
  logger.log(`TAPTCH NestJS Backend running on port ${port}`);
}

if (!process.env.VERCEL && !process.env.VERCEL_ENV) {
  bootstrap();
}

