import { Prisma } from '../../generated/prisma/client';
import { prisma } from '../config/db';
import type { QueryFilters } from '../types/filters';
import { Cache } from '../lib/cache';

export class EquityService {
  async getEquityCurve(filters: QueryFilters, granularity: 'day' | 'week' | 'month' = 'day') {
    const cacheKey = `equity_${filters.accountId}_${filters.dateFrom}_${filters.dateTo}_${granularity}`;
    const cached = Cache.get(cacheKey);
    if (cached) return cached;

    const accountIdCond = filters.accountId 
      ? Prisma.sql`AND d."accountId" = ${filters.accountId}` 
      : Prisma.empty;

    // Use SQL window functions for running PnL inside Postgres.
    // For this example, we calculate the running net_profit over deals with DealEntry = 'OUT' (exits)
    const sql = Prisma.sql`
      WITH ExitDeals AS (
         SELECT 
           d."createdAt",
           (d.profit - d.commission - d.swap) as net_profit
         FROM "Deal" d
         WHERE d.entry = 'OUT'
           ${accountIdCond}
           ${filters.dateFrom ? Prisma.sql`AND d."createdAt" >= ${new Date(filters.dateFrom)}` : Prisma.empty}
           ${filters.dateTo ? Prisma.sql`AND d."createdAt" <= ${new Date(filters.dateTo)}` : Prisma.empty}
      ),
      Aggregated AS (
         SELECT 
           date_trunc(${granularity}, "createdAt") as date,
           SUM(net_profit) as period_profit
         FROM ExitDeals
         GROUP BY 1
      ),
      Running AS (
        SELECT 
           date,
           period_profit,
           SUM(period_profit) OVER (ORDER BY date ASC) as running_pnl
        FROM Aggregated
      ),
      Drawdown AS (
        SELECT
           date,
           running_pnl,
           MAX(running_pnl) OVER (ORDER BY date ASC) as peak_pnl
        FROM Running
      )
      SELECT 
        date,
        running_pnl,
        peak_pnl,
        CASE WHEN peak_pnl > 0 THEN ((peak_pnl - running_pnl) / peak_pnl * 100) ELSE 0 END as drawdown_pct
      FROM Drawdown
      ORDER BY date ASC;
    `;

    const raw = await prisma.$queryRaw<any[]>(sql);
    
    // We mock balance mapping here (assuming starting balance = 0 relative to running_pnl)
    const curve = raw.map(r => ({
      date: new Date(r.date),
      runningPnl: Number(r.running_pnl || 0),
      peakPnl: Number(r.peak_pnl || 0),
      drawdownPct: Number(r.drawdown_pct || 0)
    }));

    Cache.set(cacheKey, curve, 60);
    return curve;
  }
}
