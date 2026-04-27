import { Elysia } from 'elysia';
import { logger } from '../utils/logger';

export const loggerMiddleware = new Elysia({ name: 'logger' })
  .onRequest(({ request }) => {
    (request as any).startTime = Date.now();
  })
  .onAfterResponse(({ request }) => {
    const startTime = (request as any).startTime || Date.now();
    const duration = Date.now() - startTime;
    const { method, url } = request;
    logger.info(`${method} ${url} - ${duration}ms`);
  });
