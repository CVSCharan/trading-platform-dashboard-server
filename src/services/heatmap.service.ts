import { Prisma } from '../../generated/prisma/client';
import { prisma } from '../config/db';
import type { QueryFilters } from '../types/filters';
import { Cache } from '../lib/cache';

export class HeatmapService {
  async getHeatmap(filters: QueryFilters, metric: 'winRate' | 'netProfit' | 'tradeCount' = 'tradeCount') {
    const cacheKey = `heatmap_${filters.accountId}_${filters.dateFrom}_${filters.dateTo}_${metric}`;
    const cached = Cache.get(cacheKey);
    if (cached) return cached;

    const accountIdCond = filters.accountId 
      ? Prisma.sql`AND d."accountId" = ${filters.accountId}` 
      : Prisma.empty;

    // PostgreSQL DOW: 0 = Sunday, 1 = Monday. We use EXTRACT(DOW) and EXTRACT(HOUR)
    const sql = Prisma.sql`
      WITH ExitDeals AS (
        SELECT 
          EXTRACT(ISODOW FROM d."createdAt") as day_of_week, 
          EXTRACT(HOUR FROM d."createdAt") as hour_of_day,
          (d.profit - d.commission - d.swap) as net_profit,
          CASE WHEN (d.profit - d.commission - d.swap) > 0 THEN 1 ELSE 0 END as is_win
        FROM "Deal" d
        WHERE d.entry = 'OUT'
          ${accountIdCond}
          ${filters.dateFrom ? Prisma.sql`AND d."createdAt" >= ${new Date(filters.dateFrom)}` : Prisma.empty}
          ${filters.dateTo ? Prisma.sql`AND d."createdAt" <= ${new Date(filters.dateTo)}` : Prisma.empty}
      )
      SELECT 
        day_of_week,
        hour_of_day as hour,
        COUNT(*) as trade_count,
        SUM(is_win) as win_count,
        SUM(net_profit) as total_profit
      FROM ExitDeals
      GROUP BY 1, 2
      ORDER BY 1, 2;
    `;

    const raw = await prisma.$queryRaw<any[]>(sql);

    const heatmap = raw.map(r => {
      const dayNames = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
      let val = 0;
      if (metric === 'tradeCount') val = Number(r.trade_count);
      else if (metric === 'netProfit') val = Number(r.total_profit);
      else if (metric === 'winRate') val = r.trade_count > 0 ? (Number(r.win_count) / Number(r.trade_count)) * 100 : 0;

      return {
        dayOfWeek: Number(r.day_of_week),
        dayName: dayNames[Number(r.day_of_week)] || 'Unknown',
        hour: Number(r.hour),
        value: val,
        tradeCount: Number(r.trade_count),
        winCount: Number(r.win_count)
      };
    });

    Cache.set(cacheKey, heatmap, 60);
    return heatmap;
  }
}
