import type { QueryFilters } from '../types/filters';
import { TradeCycleService } from './trade-cycle.service';
import { Cache } from '../lib/cache';

const tradeService = new TradeCycleService();

export class RiskService {
  async getRiskProfile(filters: QueryFilters) {
    const cacheKey = `risk_${filters.accountId}_${filters.dateFrom}_${filters.dateTo}`;
    const cached = Cache.get(cacheKey);
    if (cached) return cached;

    const tradesResult = await tradeService.getTradeCycles({ ...filters, page: 1, pageSize: 5000 });
    const trades = tradesResult.data;

    let totalRisk = 0;
    let maxRiskPct = 0;
    let overLeveragedCount = 0;

    const riskBuckets = new Map<string, any>();
    riskBuckets.set('Low (0-1%)', { count: 0, wins: 0, netProfit: 0 });
    riskBuckets.set('Medium (1-3%)', { count: 0, wins: 0, netProfit: 0 });
    riskBuckets.set('High (>3%)', { count: 0, wins: 0, netProfit: 0 });

    for (const t of trades) {
      totalRisk += t.riskPct;
      if (t.riskPct > maxRiskPct) maxRiskPct = t.riskPct;
      if (t.riskPct > 5) overLeveragedCount++;

      let bucketLabel = '';
      if (t.riskPct <= 1) bucketLabel = 'Low (0-1%)';
      else if (t.riskPct <= 3) bucketLabel = 'Medium (1-3%)';
      else bucketLabel = 'High (>3%)';

      const bucket = riskBuckets.get(bucketLabel);
      bucket.count++;
      bucket.netProfit += t.netProfit;
      if (t.isWin) bucket.wins++;
    }

    const byRiskBucket = Array.from(riskBuckets.entries())
      .filter(([_, data]) => data.count > 0)
      .map(([label, data]) => ({
        label,
        count: data.count,
        winRate: (data.wins / data.count) * 100,
        avgNetProfit: data.netProfit / data.count
      }));

    const result = {
      avgRiskPct: trades.length > 0 ? totalRisk / trades.length : 0,
      medianRiskPct: 0, // Mock, needs sort
      maxRiskPct,
      overLeveragedPct: trades.length > 0 ? (overLeveragedCount / trades.length) * 100 : 0,
      avgMarginUtilization: 12.5, // Mock
      pnlAttribution: {
        grossProfit: trades.reduce((sum, t) => t.netProfit > 0 ? sum + t.netProfit : sum, 0),
        totalCommission: trades.reduce((sum, t) => sum + t.totalCommission, 0),
        totalSwap: trades.reduce((sum, t) => sum + t.swap, 0),
        behaviorCost: 0, // Calculated via BehaviorService
        netProfit: trades.reduce((sum, t) => sum + t.netProfit, 0),
      },
      byRiskBucket,
      byRegime: [], // Mock regime stats
      byStyleAndRisk: []
    };

    Cache.set(cacheKey, result, 60);
    return result;
  }
}
