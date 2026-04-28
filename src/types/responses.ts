export interface TradeCycle {
  id: string; // entryDealId_exitDealId
  accountId: string;
  symbol: string;
  direction: 'long' | 'short';
  volumeEntry: number;
  volumeExit: number;
  priceEntry: number;
  priceExit: number;
  timeEntry: Date;
  timeExit: Date;
  grossProfit: number;
  totalCommission: number;
  swap: number;
  netProfit: number;
  durationSeconds: number;
  priceDelta: number;
  priceDeltaPct: number;
  isWin: boolean;
  tradeStyle: string;
  isPartialClose: boolean;
  riskPct: number;
  regime: string;
  session: 'Sydney' | 'Tokyo' | 'London' | 'NY' | 'Overnight';
  equityAtEntry?: number;
  isRevengeTrade: boolean;
  isOverTradeHour: boolean;
  isHoldingLoser: boolean;
  isCuttingWinner: boolean;
  entryDealId: number;
  exitDealId: number;
}

export interface AccountSummary {
  id: string;
  login: number;
  currency: string;
  balance: number;
  equity: number;
  usedMargin: number;
  freeMargin: number;
  marginLevel: number;
  leverage: number;
  status: string;
  type: string;
}

export interface KpiSummary {
  netProfit: number;
  grossProfit: number;
  totalCommission: number;
  totalSwap: number;
  winRate: number;
  profitFactor: number;
  expectancy: number;
  maxDrawdownPct: number;
  sharpeProxy: number;
  totalTrades: number;
  avgDurationSeconds: number;
  avgRiskPct: number;
  revengeTradePct: number;
  revengeTradeWinRate: number;
  holdingLoserLoss: number;
  cuttingWinnerCount: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  meta?: { page: number; pageSize: number; total: number };
  error?: { code: string; message: string };
}
