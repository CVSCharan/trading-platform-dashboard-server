import { Elysia } from 'elysia';
import { swagger } from '@elysiajs/swagger';
import { cors } from '@elysiajs/cors';
import { healthRoutes } from './routes/health';
import { vendorRoutes } from './routes/vendor';
import { loggerMiddleware } from './middleware/logger';
import { env } from './config';
import { logger } from './utils/logger';

export const app = new Elysia()
  .use(cors())
  .use(swagger({
    documentation: {
      info: {
        title: 'Trading Dashboard API',
        version: '1.0.0',
        description: 'Production ready backend for trading platform dashboard',
      },
      tags: [
        { name: 'Health', description: 'Health check endpoints' },
        { name: 'Vendors', description: 'Vendor management' },
      ],
    }
  }))
  .use(loggerMiddleware)
  .use(healthRoutes)
  .use(vendorRoutes)
  .onError(({ code, error, set }) => {
    const message = error instanceof Error ? error.message : String(error);
    logger.error(`Error ${code}: ${message}`);
    
    if (code === 'NOT_FOUND') {
      set.status = 404;
      return { status: 'error', message: 'Not Found' };
    }
    
    set.status = 500;
    return { status: 'error', message: env.NODE_ENV === 'production' ? 'Internal Server Error' : message };
  });

export type App = typeof app;

