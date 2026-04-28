# API Documentation - Trading Platform Dashboard

This document outlines the available API endpoints for the Trading Platform Dashboard server. This can be used for frontend integration.

## Base URL
The API prefix is `/api` (except for the health check).

## General Response Format
Most API responses follow this structure:
```json
{
  "success": true,
  "data": { ... },
  "meta": { "page": 1, "pageSize": 25, "total": 100 }, // Optional for paginated results
  "error": { "code": "STRING", "message": "Human readable message" } // Only on failure
}
```

---

## 1. Health
### `GET /health`
Get system health status.
- **Inputs:** None
- **Outputs:**
  ```json
  {
    "status": "ok",
    "timestamp": "2023-10-27T10:00:00.000Z",
    "uptime": 1234.56
  }
  ```

---

## 2. Accounts
### `GET /api/accounts`
List all trading accounts.
- **Inputs:** None
- **Outputs:**
  - `data`: Array of account objects
  ```json
  {
    "id": "uuid",
    "login": 12345,
    "currency": "USD",
    "balance": 10000.0,
    "equity": 10500.0,
    "status": "ACTIVE",
    "type": "REAL"
  }
  ```

### `GET /api/accounts/:id`
Get detailed information for a single account.
- **Inputs:**
  - `id` (path parameter): The unique account ID.
- **Outputs:**
  - `data`: Full account object including position counts.

---

## 3. Instruments
### `GET /api/instruments`
List all available trading instruments (limited to 200).
- **Inputs:** None
- **Outputs:**
  - `data`: Array of instrument objects
  ```json
  {
    "id": "uuid",
    "symbol": "EURUSD",
    "displayName": "Euro vs US Dollar",
    "assetClass": "Forex",
    "instrumentType": "CURRENCY"
  }
  ```

---

## 4. Trades
### `GET /api/trades`
Get paginated trade cycles (paired entry/exit deals).
- **Inputs (Query Parameters):**
  - `accountId` (optional): Filter by account.
  - `dateFrom` (optional): ISO date string.
  - `dateTo` (optional): ISO date string.
  - `page` (optional): Default 1.
  - `pageSize` (optional): Default 25.
- **Outputs:**
  - `data`: Array of `TradeCycle` objects.
  - `total`: Total number of records.
  - `page`: Current page.
  - `pageSize`: Page size.

**TradeCycle Object:**
```json
{
  "id": "entryDealId_exitDealId",
  "accountId": "string",
  "symbol": "string",
  "direction": "long | short",
  "volumeEntry": 1.0,
  "volumeExit": 1.0,
  "priceEntry": 1.1000,
  "priceExit": 1.1050,
  "timeEntry": "ISO Date",
  "timeExit": "ISO Date",
  "grossProfit": 500.0,
  "totalCommission": 10.0,
  "swap": 2.0,
  "netProfit": 488.0,
  "durationSeconds": 3600,
  "isWin": true,
  "tradeStyle": "Scalp | Day Trade | Swing | Position",
  "riskPct": 1.5,
  "isRevengeTrade": false,
  "isHoldingLoser": false,
  "isCuttingWinner": false
}
```

---

## 5. Analytics
### `GET /api/analytics/kpi`
Get core performance indicators.
- **Inputs (Query Parameters):**
  - `accountId`, `dateFrom`, `dateTo`
- **Outputs:**
  ```json
  {
    "netProfit": 5000.0,
    "grossProfit": 7000.0,
    "winRate": 65.5,
    "profitFactor": 1.8,
    "totalTrades": 150,
    "avgDurationSeconds": 4500,
    "avgRiskPct": 1.2,
    "revengeTradePct": 5.0,
    "holdingLoserLoss": 200.0,
    "cuttingWinnerCount": 12
  }
  ```

### `GET /api/analytics/equity-curve`
Get equity curve data points for charting.
- **Inputs (Query Parameters):**
  - `accountId`, `dateFrom`, `dateTo`
  - `granularity` (optional): `day` (default), `week`, `month`.
- **Outputs:**
  - `data`: Array of points:
  ```json
  {
    "date": "2023-10-01T00:00:00.000Z",
    "runningPnl": 1000.0,
    "peakPnl": 1200.0,
    "drawdownPct": 16.6
  }
  ```

### `GET /api/analytics/heatmap`
Get performance matrix for day-of-week and hour-of-day.
- **Inputs (Query Parameters):**
  - `accountId`, `dateFrom`, `dateTo`
  - `metric` (optional): `tradeCount` (default), `winRate`, `netProfit`.
- **Outputs:**
  - `data`: Array of heatmap cells:
  ```json
  {
    "dayOfWeek": 1,
    "dayName": "Monday",
    "hour": 14,
    "value": 25.0, // Value of the selected metric
    "tradeCount": 10,
    "winCount": 6
  }
  ```

### `GET /api/analytics/behavior`
Get detailed behavioral tracking metrics.
- **Inputs (Query Parameters):**
  - `accountId`, `dateFrom`, `dateTo`
- **Outputs:**
  - `data` includes revenge trade stats, streaks, style breakdown, and opportunity costs.

### `GET /api/analytics/risk`
Get risk profile attribution.
- **Inputs (Query Parameters):**
  - `accountId`, `dateFrom`, `dateTo`
- **Outputs:**
  - `data` includes average risk, max risk, over-leveraged trade count, and profit attribution (commissions, swaps, etc).
