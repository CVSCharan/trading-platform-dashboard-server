export interface TradeCycle {
  id: string; // usually generated uniquely for cycles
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
  isRevengeTrade: boolean;
  isOverTradeHour: boolean;
  isHoldingLoser: boolean;
  isCuttingWinner: boolean;
  entryDealId: number;
  exitDealId: number;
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
