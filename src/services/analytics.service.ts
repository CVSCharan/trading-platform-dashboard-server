import { prisma } from '../config/db';
import type { QueryFilters } from '../types/filters';
import { TradeCycleService } from './trade-cycle.service';
import { Cache } from '../lib/cache';

const tradeService = new TradeCycleService();

export class AnalyticsService {
  async getKpis(filters: QueryFilters) {
    const cacheKey = `kpi_${filters.accountId}_${filters.dateFrom}_${filters.dateTo}`;
    const cached = Cache.get(cacheKey);
    if (cached) return cached;

    // We fetch all cycles to aggregate. In prod with huge data, this should be pre-aggregated in PG.
    // For this demonstration, we use the service to get up to 5000 trades.
    const tradesResult = await tradeService.getTradeCycles({ ...filters, page: 1, pageSize: 5000 });
    const trades = tradesResult.data;

    let netProfit = 0, grossProfit = 0, totalCommission = 0, totalSwap = 0;
    let winningTrades = 0, losingTrades = 0, revengeTrades = 0, revengeTradeWins = 0;
    let sumDuration = 0, sumRisk = 0;
    let holdingLoserLoss = 0, cuttingWinnerCount = 0;

    for (const trade of trades) {
      netProfit += trade.netProfit;
      if (trade.netProfit > 0) grossProfit += trade.netProfit;
      totalCommission += trade.totalCommission;
      totalSwap += trade.swap;
      sumDuration += trade.durationSeconds;
      sumRisk += trade.riskPct;

      if (trade.isWin) winningTrades++;
      else losingTrades++;

      if (trade.isRevengeTrade) {
        revengeTrades++;
        if (trade.isWin) revengeTradeWins++;
      }

      if (trade.isHoldingLoser && !trade.isWin) {
        holdingLoserLoss += Math.abs(trade.netProfit);
      }
      
      if (trade.isCuttingWinner) {
        cuttingWinnerCount++;
      }
    }

    const totalTrades = trades.length;
    const kpi = {
      netProfit,
      grossProfit,
      totalCommission,
      totalSwap,
      winRate: totalTrades > 0 ? (winningTrades / totalTrades) * 100 : 0,
      profitFactor: grossProfit / (Math.abs(netProfit - grossProfit) || 1), // simplified
      totalTrades,
      avgDurationSeconds: totalTrades > 0 ? sumDuration / totalTrades : 0,
      avgRiskPct: totalTrades > 0 ? sumRisk / totalTrades : 0,
      revengeTradePct: totalTrades > 0 ? (revengeTrades / totalTrades) * 100 : 0,
      revengeTradeWinRate: revengeTrades > 0 ? (revengeTradeWins / revengeTrades) * 100 : 0,
      holdingLoserLoss,
      cuttingWinnerCount
    };

    Cache.set(cacheKey, kpi, 60);
    return kpi;
  }
}
