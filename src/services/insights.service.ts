import type { QueryFilters } from '../types/filters';
import { BehaviorService } from './behavior.service';
import { AnalyticsService } from './analytics.service';

const behaviorService = new BehaviorService();
const analyticsService = new AnalyticsService();

export class InsightsService {
  async getTraderInsights(filters: QueryFilters) {
    const behavior = await behaviorService.getBehaviorSummary(filters);
    const kpi = await analyticsService.getKpis(filters);

    const winningSessions = behavior.sessions
      .sort((a, b) => b.netProfit - a.netProfit)
      .slice(0, 2);
      
    const losingSessions = behavior.sessions
      .sort((a, b) => a.netProfit - b.netProfit)
      .slice(0, 2);

    const topRegimes = behavior.regimes
      .sort((a, b) => b.netProfit - a.netProfit);

    return {
      summary: `Trader is most profitable during ${winningSessions.map(s => s.session).join(' and ')} sessions.`,
      answers: {
        whenMoneyIsMade: winningSessions.map(s => ({
          context: `Session: ${s.session}`,
          outcome: `Net Profit: ${s.netProfit.toFixed(2)}`,
          why: `High synergy with ${topRegimes[0]?.regime || 'current'} market conditions.`
        })),
        whenMoneyIsLost: losingSessions.map(s => ({
          context: `Session: ${s.session}`,
          outcome: `Net Loss: ${s.netProfit.toFixed(2)}`,
          why: behavior.impact.revengeTradingPnL < -100 ? 'Correlated with high Revenge Trading activity.' : 'General market friction.'
        })),
        behavioralDrain: {
          primaryLeak: behavior.impact.holdingLosersPnL < behavior.impact.revengeTradingPnL ? 'Holding Losers' : 'Revenge Trading',
          amount: Math.min(behavior.impact.holdingLosersPnL, behavior.impact.revengeTradingPnL),
          recommendation: "Reduce trade duration for losing positions to improve expectancy."
        }
      },
      stats: {
        expectancy: kpi.expectancy,
        profitFactor: kpi.profitFactor,
        behavioralImpact: behavior.impact
      }
    };
  }
}
