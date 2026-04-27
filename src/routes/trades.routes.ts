import { Elysia, t } from 'elysia';
import { TradeCycleService } from '../services/trade-cycle.service';

const tradeService = new TradeCycleService();

export const tradeRoutes = new Elysia({ prefix: '/api/trades' })
  .get('/', async ({ query }) => {
    return await tradeService.getTradeCycles({
      accountId: query.accountId,
      dateFrom: query.dateFrom,
      dateTo: query.dateTo,
      page: query.page ? Number(query.page) : 1,
      pageSize: query.pageSize ? Number(query.pageSize) : 25
    });
  }, {
    query: t.Object({
      accountId: t.Optional(t.String()),
      dateFrom: t.Optional(t.String()),
      dateTo: t.Optional(t.String()),
      page: t.Optional(t.String()),
      pageSize: t.Optional(t.String()),
    }),
    detail: { tags: ['Trades'], summary: 'Get paginated trade cycles' }
  });
