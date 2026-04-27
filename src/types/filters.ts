export interface QueryFilters {
  accountId?: string;
  login?: number; // Internal ID
  dateFrom?: string;
  dateTo?: string;
  symbol?: string;
  assetClass?: string;
  tradeStyle?: string;
  direction?: 'long' | 'short';
  isWin?: boolean;
  isRevengeTrade?: boolean;
  isHoldingLoser?: boolean;
  page?: number;
  pageSize?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}
