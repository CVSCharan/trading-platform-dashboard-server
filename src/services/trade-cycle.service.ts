import { Prisma } from '../../generated/prisma/client';
import { prisma } from '../config/db';
import type { QueryFilters } from '../types/filters';
import type { TradeCycle, PaginatedResponse } from '../types/responses';

export class TradeCycleService {
  async getTradeCycles(filters: QueryFilters): Promise<PaginatedResponse<TradeCycle>> {
    const { 
      accountId, symbol, dateFrom, dateTo, direction, 
      isWin, isRevengeTrade, isHoldingLoser, 
      page = 1, pageSize = 25 
    } = filters;

    const offset = (page - 1) * pageSize;

    const dealConditions: Prisma.Sql[] = [];
    if (accountId) dealConditions.push(Prisma.sql`d."accountId" = ${accountId}`);
    if (symbol) dealConditions.push(Prisma.sql`d.symbol = ${symbol}`);
    if (dateFrom) dealConditions.push(Prisma.sql`d."createdAt" >= ${new Date(dateFrom)}`);
    if (dateTo) dealConditions.push(Prisma.sql`d."createdAt" <= ${new Date(dateTo)}`);

    const whereDealClause = dealConditions.length > 0 
      ? Prisma.sql`WHERE ${Prisma.join(dealConditions, ' AND ')}` 
      : Prisma.empty;

    const rawSql = Prisma.sql`
      WITH RankedDeals AS (
        SELECT
          d."dealId",
          d."accountId",
          d."instrumentId",
          i."contractSize",
          d.entry,
          d."dealType",
          CAST(d.volume AS FLOAT) as volume,
          CAST(d.price AS FLOAT) as price,
          CAST(d.profit AS FLOAT) as profit,
          CAST(d.commission AS FLOAT) as commission,
          CAST(d.swap AS FLOAT) as swap,
          d."createdAt",
          ROW_NUMBER() OVER (PARTITION BY d."accountId", d."instrumentId", d.entry ORDER BY d."createdAt" ASC) as seq
        FROM "Deal" d
        JOIN "Instrument" i ON d."instrumentId" = i.id
        ${whereDealClause}
      ),
      Paired As (
        SELECT
          e."dealId" as entry_deal_id,
          x."dealId" as exit_deal_id,
          e."accountId",
          e."instrumentId",
          e."dealType" as entry_type,
          e.volume as volume_entry,
          x.volume as volume_exit,
          e.price as price_entry,
          x.price as price_exit,
          e."createdAt" as time_entry,
          x."createdAt" as time_exit,
          x.profit as gross_profit,
          x.commission as commission,
          x.swap as swap,
          e."contractSize" as contract_size
        FROM RankedDeals e
        JOIN RankedDeals x 
          ON e."accountId" = x."accountId" 
          AND e."instrumentId" = x."instrumentId" 
          AND e.seq = x.seq
          AND e.entry = 'IN' AND x.entry = 'OUT'
      ),
      Metrics As (
        SELECT
          p.*,
          (gross_profit - commission - swap) as net_profit,
          EXTRACT(EPOCH FROM (time_exit - time_entry)) as duration_seconds,
          ABS(price_exit - price_entry) as price_delta,
          CASE WHEN price_entry = 0 THEN 0 ELSE (ABS(price_exit - price_entry) / price_entry * 100) END as price_delta_pct,
          CASE WHEN (gross_profit - commission - swap) > 0 THEN true ELSE false END as is_win,
          CASE 
            WHEN EXTRACT(EPOCH FROM (time_exit - time_entry)) < 300 THEN 'Scalp'
            WHEN EXTRACT(EPOCH FROM (time_exit - time_entry)) < 3600 THEN 'Day Trade (Fast)'
            WHEN EXTRACT(EPOCH FROM (time_exit - time_entry)) < 86400 THEN 'Day Trade'
            WHEN EXTRACT(EPOCH FROM (time_exit - time_entry)) < 604800 THEN 'Swing'
            ELSE 'Position'
          END as trade_style,
          (SELECT equity FROM "AccountMetricSnapshot" s 
           WHERE s."accountId" = p."accountId" AND s."capturedAt" <= p.time_entry 
           ORDER BY s."capturedAt" DESC LIMIT 1) as equity_at_entry,
          
          -- SIMPLE REGIME CALC: Look at 24h trend before entry
          (SELECT 
            CASE 
              WHEN price_entry > ph.close THEN 'Bull' 
              WHEN price_entry < ph.close THEN 'Bear' 
              ELSE 'Neutral' 
            END
           FROM "PriceHistory" ph 
           WHERE ph."instrumentId" = p."instrumentId" 
             AND ph."ohlcDate" < p.time_entry 
           ORDER BY ph."ohlcDate" DESC LIMIT 1) as computed_regime
        FROM Paired p
      ),
      Behavior As (
        SELECT 
          m.*,
          CASE WHEN volume_exit != volume_entry THEN true ELSE false END as is_partial_close,
          CASE WHEN equity_at_entry > 0 THEN ((volume_entry * contract_size) / equity_at_entry * 100) ELSE 0 END as risk_pct,
          CASE WHEN duration_seconds > 86400 AND is_win = false THEN true ELSE false END as is_holding_loser,
          CASE WHEN duration_seconds < 300 AND is_win = true THEN true ELSE false END as is_cutting_winner,
          EXISTS(
            SELECT 1 FROM Metrics prior 
            WHERE prior."accountId" = m."accountId" 
              AND prior.is_win = false 
              AND prior.time_exit >= (m.time_entry - interval '15 minutes')
              AND prior.time_exit <= m.time_entry
          ) as is_revenge_trade
        FROM Metrics m
      )
      SELECT * FROM Behavior
      ORDER BY time_entry DESC
      LIMIT ${pageSize} OFFSET ${offset}
    `;

    const cyclesRaw = await prisma.$queryRaw<any[]>(rawSql);

    const countSql = Prisma.sql`
      WITH RankedDeals AS (
        SELECT d."accountId", d."instrumentId", d.entry, d."createdAt",
        ROW_NUMBER() OVER (PARTITION BY d."accountId", d."instrumentId", d.entry ORDER BY d."createdAt" ASC) as seq
        FROM "Deal" d
        ${whereDealClause}
      )
      SELECT COUNT(*) as exact_count
      FROM RankedDeals e
      JOIN RankedDeals x 
        ON e."accountId" = x."accountId" AND e."instrumentId" = x."instrumentId" AND e.seq = x.seq
        AND e.entry = 'IN' AND x.entry = 'OUT'
    `;
    const countResult = await prisma.$queryRaw<any[]>(countSql);
    const total = Number(countResult[0].exact_count);

    const cycles: TradeCycle[] = cyclesRaw.map((row) => {
      const entryTime = new Date(row.time_entry);
      const hour = entryTime.getUTCHours();
      
      let session: 'Sydney' | 'Tokyo' | 'London' | 'NY' | 'Overnight' = 'Overnight';
      if (hour >= 22 || hour < 7) session = 'Sydney';
      if (hour >= 0 && hour < 9) session = 'Tokyo';
      if (hour >= 8 && hour < 17) session = 'London';
      if (hour >= 13 && hour < 22) session = 'NY';

      return {
        id: `${row.entry_deal_id}_${row.exit_deal_id}`,
        accountId: row.accountId,
        symbol: row.instrumentId,
        direction: row.entry_type === 'BUY' ? 'long' : 'short',
        volumeEntry: row.volume_entry,
        volumeExit: row.volume_exit,
        priceEntry: row.price_entry,
        priceExit: row.price_exit,
        timeEntry: entryTime,
        timeExit: new Date(row.time_exit),
        grossProfit: row.gross_profit,
        totalCommission: row.commission,
        swap: row.swap,
        netProfit: row.net_profit,
        durationSeconds: row.duration_seconds,
        priceDelta: row.price_delta,
        priceDeltaPct: row.price_delta_pct,
        isWin: row.is_win,
        tradeStyle: row.trade_style,
        isPartialClose: row.is_partial_close,
        riskPct: row.risk_pct,
        regime: row.computed_regime || 'Neutral',
        session,
        equityAtEntry: row.equity_at_entry ? Number(row.equity_at_entry) : undefined,
        isRevengeTrade: row.is_revenge_trade,
        isOverTradeHour: false,
        isHoldingLoser: row.is_holding_loser,
        isCuttingWinner: row.is_cutting_winner,
        entryDealId: row.entry_deal_id,
        exitDealId: row.exit_deal_id,
      };
    });

    return {
      data: cycles,
      total,
      page,
      pageSize
    };
  }
}
