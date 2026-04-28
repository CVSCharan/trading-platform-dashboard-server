import type { QueryFilters } from '../types/filters';
import { TradeCycleService } from './trade-cycle.service';
import { Cache } from '../lib/cache';

const tradeService = new TradeCycleService();

export class BehaviorService {
  async getBehaviorSummary(filters: QueryFilters) {
    const cacheKey = `behavior_${filters.accountId}_${filters.dateFrom}_${filters.dateTo}`;
    const cached = Cache.get(cacheKey);
    if (cached) return cached;

    const tradesResult = await tradeService.getTradeCycles({ ...filters, page: 1, pageSize: 5000 });
    const trades = tradesResult.data;

    let revengeTradeCount = 0, revengeWins = 0, revengeNetPnl = 0;
    let overTradeHourCount = 0, overTradeNetPnl = 0;
    let holdingLoserCount = 0, holdingLoserTotalLoss = 0, holdingLoserDurationSum = 0;
    let cuttingWinnerCount = 0, cuttingWinnerTotalProfit = 0;

    let currentLossStreak = 0, maxConsecutiveLosses = 0;
    let currentWinStreak = 0, maxConsecutiveWins = 0;

    const sessionStats = new Map<string, any>();
    const regimesStats = new Map<string, any>();

    for (const t of trades) {
      // Behavior Attribution
      if (t.isRevengeTrade) {
        revengeTradeCount++;
        revengeNetPnl += t.netProfit;
        if (t.isWin) revengeWins++;
      }
      
      if (t.isHoldingLoser && !t.isWin) {
        holdingLoserCount++;
        holdingLoserTotalLoss += Math.abs(t.netProfit);
        holdingLoserDurationSum += t.durationSeconds;
      }

      if (t.isCuttingWinner && t.isWin) {
        cuttingWinnerCount++;
        cuttingWinnerTotalProfit += t.netProfit;
      }

      // Streaks
      if (t.isWin) {
        currentWinStreak++;
        currentLossStreak = 0;
        if (currentWinStreak > maxConsecutiveWins) maxConsecutiveWins = currentWinStreak;
      } else {
        currentLossStreak++;
        currentWinStreak = 0;
        if (currentLossStreak > maxConsecutiveLosses) maxConsecutiveLosses = currentLossStreak;
      }

      // Session Analysis
      if (!sessionStats.has(t.session)) sessionStats.set(t.session, { session: t.session, netProfit: 0, count: 0 });
      const s = sessionStats.get(t.session);
      s.netProfit += t.netProfit;
      s.count++;

      // Regime Analysis
      if (!regimesStats.has(t.regime)) regimesStats.set(t.regime, { regime: t.regime, netProfit: 0, count: 0 });
      const r = regimesStats.get(t.regime);
      r.netProfit += t.netProfit;
      r.count++;
    }

    const result = {
      totalTrades: trades.length,
      // The "Why": Behavioral Impact
      impact: {
        revengeTradingPnL: revengeNetPnl,
        holdingLosersPnL: -holdingLoserTotalLoss,
        cuttingWinnersPnL: cuttingWinnerTotalProfit,
        netBehavioralImpact: revengeNetPnl - holdingLoserTotalLoss
      },
      // The "When": Session & Regime Outcomes
      sessions: Array.from(sessionStats.values()),
      regimes: Array.from(regimesStats.values()),
      
      revengeTradeWinRate: revengeTradeCount > 0 ? (revengeWins / revengeTradeCount) * 100 : 0,
      holdingLoserCount,
      avgHoldingLoserDuration: holdingLoserCount > 0 ? holdingLoserDurationSum / holdingLoserCount : 0,
      maxConsecutiveLosses,
      maxConsecutiveWins
    };

    Cache.set(cacheKey, result, 60);
    return result;
  }
}
