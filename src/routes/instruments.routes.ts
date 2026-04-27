import { Elysia } from 'elysia';
import { prisma } from '../config/db';

export const instrumentRoutes = new Elysia({ prefix: '/api/instruments' })
  .get('/', async () => {
    const list = await prisma.instrument.findMany({
      take: 200,
      select: {
        id: true,
        symbol: true,
        displayName: true,
        assetClass: true,
        instrumentType: true,
      }
    });
    return { success: true, data: list };
  }, {
    detail: { tags: ['Instruments'], summary: 'List all instruments' }
  });
