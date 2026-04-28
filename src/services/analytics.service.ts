import { prisma } from '../config/db';
import type { QueryFilters } from '../types/filters';
import { TradeCycleService } from './trade-cycle.service';
import { EquityService } from './equity.service';
import { Cache } from '../lib/cache';

const tradeService = new TradeCycleService();
const equityService = new EquityService();

export class AnalyticsService {
  async getKpis(filters: QueryFilters) {
    const cacheKey = `kpi_${filters.accountId}_${filters.dateFrom}_${filters.dateTo}`;
    const cached = Cache.get(cacheKey);
    if (cached) return cached;

    const tradesResult = await tradeService.getTradeCycles({ ...filters, page: 1, pageSize: 5000 });
    const trades = tradesResult.data;

    let netProfit = 0, grossProfit = 0, grossLoss = 0, totalCommission = 0, totalSwap = 0;
    let winningTrades = 0, losingTrades = 0, revengeTrades = 0, revengeTradeWins = 0;
    let sumDuration = 0, sumRisk = 0;
    let holdingLoserLoss = 0, cuttingWinnerCount = 0;

    for (const trade of trades) {
      netProfit += trade.netProfit;
      if (trade.netProfit > 0) {
        grossProfit += trade.netProfit;
        winningTrades++;
      } else {
        grossLoss += Math.abs(trade.netProfit);
        losingTrades++;
      }
      
      totalCommission += trade.totalCommission;
      totalSwap += trade.swap;
      sumDuration += trade.durationSeconds;
      sumRisk += trade.riskPct;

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
    const winRate = totalTrades > 0 ? (winningTrades / totalTrades) * 100 : 0;
    const avgWin = winningTrades > 0 ? grossProfit / winningTrades : 0;
    const avgLoss = losingTrades > 0 ? grossLoss / losingTrades : 0;
    
    // Expectancy = (Win% * AvgWin) - (Loss% * AvgLoss)
    const expectancy = (winRate / 100 * avgWin) - ((100 - winRate) / 100 * avgLoss);

    // Get max drawdown from equity service
    const curve = await equityService.getEquityCurve(filters);
    const maxDrawdownPct = curve.length > 0 ? Math.max(...curve.map(c => c.drawdownPct)) : 0;

    const kpi = {
      netProfit,
      grossProfit,
      totalCommission,
      totalSwap,
      winRate,
      profitFactor: grossProfit / (grossLoss || 1),
      expectancy,
      maxDrawdownPct,
      sharpeProxy: expectancy / (avgLoss || 1), // Simplified proxy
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

  async getRegimeStats(filters: QueryFilters) {
    const tradesResult = await tradeService.getTradeCycles({ ...filters, page: 1, pageSize: 5000 });
    const trades = tradesResult.data;
    
    const regimes = new Map<string, any>();
    for (const t of trades) {
      const r = t.regime || 'Unknown';
      if (!regimes.has(r)) regimes.set(r, { regime: r, count: 0, netProfit: 0, wins: 0 });
      const stat = regimes.get(r);
      stat.count++;
      stat.netProfit += t.netProfit;
      if (t.isWin) stat.wins++;
    }

    return Array.from(regimes.values()).map(s => ({
      ...s,
      winRate: (s.wins / s.count) * 100
    }));
  }

  async getInstrumentPerformance(filters: QueryFilters) {
    const tradesResult = await tradeService.getTradeCycles({ ...filters, page: 1, pageSize: 5000 });
    const trades = tradesResult.data;

    const instruments = new Map<string, any>();
    for (const t of trades) {
      if (!instruments.has(t.symbol)) {
        instruments.set(t.symbol, { symbol: t.symbol, count: 0, netProfit: 0, wins: 0, volume: 0 });
      }
      const stat = instruments.get(t.symbol);
      stat.count++;
      stat.netProfit += t.netProfit;
      stat.volume += t.volumeEntry;
      if (t.isWin) stat.wins++;
    }

    return Array.from(instruments.values()).map(s => ({
      ...s,
      winRate: (s.wins / s.count) * 100,
      avgProfit: s.netProfit / s.count
    }));
  }
}
