import { Elysia, t } from 'elysia';
import { AnalyticsService } from '../services/analytics.service';
import { EquityService } from '../services/equity.service';
import { HeatmapService } from '../services/heatmap.service';
import { BehaviorService } from '../services/behavior.service';
import { RiskService } from '../services/risk.service';

const analyticsService = new AnalyticsService();
const equityService = new EquityService();
const heatmapService = new HeatmapService();
const behaviorService = new BehaviorService();
const riskService = new RiskService();

const standardFilters = t.Object({
  accountId: t.Optional(t.String()),
  dateFrom: t.Optional(t.String()),
  dateTo: t.Optional(t.String())
});

export const analyticsRoutes = new Elysia({ prefix: '/api/analytics' })
  .get('/kpi', async ({ query }) => {
    return { success: true, data: await analyticsService.getKpis(query as any) };
  }, {
    query: standardFilters,
    detail: { tags: ['Analytics'], summary: 'Get core KPI metrics' }
  })
  .get('/equity-curve', async ({ query }) => {
    const granularity = (query as any).granularity || 'day';
    return { success: true, data: await equityService.getEquityCurve(query as any, granularity) };
  }, {
    query: t.Composite([standardFilters, t.Object({ granularity: t.Optional(t.String()) })]),
    detail: { tags: ['Analytics'], summary: 'Get equity curve points over time' }
  })
  .get('/heatmap', async ({ query }) => {
    const metric = (query as any).metric || 'tradeCount';
    return { success: true, data: await heatmapService.getHeatmap(query as any, metric) };
  }, {
    query: t.Composite([standardFilters, t.Object({ metric: t.Optional(t.String()) })]),
    detail: { tags: ['Analytics'], summary: 'Get performance matrix by day and hour' }
  })
  .get('/behavior', async ({ query }) => {
    return { success: true, data: await behaviorService.getBehaviorSummary(query as any) };
  }, {
    query: standardFilters,
    detail: { tags: ['Analytics'], summary: 'Get behavioral tracking metrics' }
  })
  .get('/risk', async ({ query }) => {
    return { success: true, data: await riskService.getRiskProfile(query as any) };
  }, {
    query: standardFilters,
    detail: { tags: ['Analytics'], summary: 'Get risk profile attribution' }
  });
