import { Elysia, t } from 'elysia';
import { prisma } from '../config/db';

export const accountRoutes = new Elysia({ prefix: '/api/accounts' })
  .get('/', async () => {
    const list = await prisma.tradingAccount.findMany({
      take: 100,
      select: {
        id: true,
        login: true,
        currency: true,
        balance: true,
        equity: true,
        usedMargin: true,
        freeMargin: true,
        marginLevel: true,
        leverage: true,
        status: true,
        type: true
      }
    });
    return { success: true, data: list };
  }, {
    detail: { tags: ['Accounts'], summary: 'List trading accounts' }
  })
  .get('/:id', async ({ params, set }) => {
    const account = await prisma.tradingAccount.findUnique({
      where: { id: params.id },
      include: {
        _count: {
          select: { positions: true }
        }
      }
    });
    
    if (!account) {
      set.status = 404;
      return { success: false, error: { code: 'NOT_FOUND', message: 'Account not found' } };
    }

    return { success: true, data: account };
  }, {
    params: t.Object({ id: t.String() }),
    detail: { tags: ['Accounts'], summary: 'Get single trading account detail' }
  });
