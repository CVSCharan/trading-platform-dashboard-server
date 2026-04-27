import { Elysia } from 'elysia';
import { swagger } from '@elysiajs/swagger';
import { cors } from '@elysiajs/cors';
import { env } from './config';
import { logger } from './utils/logger';
import { loggerMiddleware } from './middleware/logger';

// Legacy Routes
import { healthRoutes } from './routes/health.routes';

// Analytics Routes
import { tradeRoutes } from './routes/trades.routes';
import { analyticsRoutes } from './routes/analytics.routes';
import { accountRoutes } from './routes/accounts.routes';
import { instrumentRoutes } from './routes/instruments.routes';

// AppError for structured catching
import { AppError } from './lib/errors';

export const app = new Elysia()
  .use(cors())
  .use(swagger({
    documentation: {
      info: {
        title: 'Trader Performance Analytics API',
        version: '1.0.0',
        description: 'Production ready backend for trader analytics and performance dashboards',
      },
      tags: [
        { name: 'Analytics', description: 'Trader analytics and metrics' },
        { name: 'Trades', description: 'Trade cycle matching and details' },
        { name: 'Accounts', description: 'Trading account lookup' },
        { name: 'Instruments', description: 'Instrument mapping' },
        { name: 'Health', description: 'Health check endpoints' },
      ],
    }
  }))
  .use(loggerMiddleware)
  .use(healthRoutes)
  // Register Analytics routes
  .use(tradeRoutes)
  .use(analyticsRoutes)
  .use(accountRoutes)
  .use(instrumentRoutes)
  
  // Structured Global Error Handling
  .onError(({ code, error, set }) => {
    // If it's our custom AppError, we send back exactly what we intend
    if (error instanceof AppError) {
      set.status = error.statusCode;
      return { success: false, error: { code: error.code, message: error.message } };
    }

    const message = error instanceof Error ? error.message : String(error);
    logger.error(`Error ${code}: ${message}`);
    
    if (code === 'NOT_FOUND') {
      set.status = 404;
      return { success: false, error: { code: 'NOT_FOUND', message: 'Endpoint not found' } };
    }
    
    // Unhandled exception
    set.status = 500;
    return { 
      success: false, 
      error: { 
        code: 'INTERNAL_ERROR', 
        message: env.NODE_ENV === 'production' ? 'Internal Server Error' : message 
      } 
    };
  });

export type App = typeof app;
