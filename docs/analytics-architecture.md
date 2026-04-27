# Trader Performance Analytics Architecture

This document provides a comprehensive technical guide to the Trader Performance Analytics module seamlessly embedded within the `trading-platform-dashboard-server`.

---

## 1. Architectural Overview

The central challenge in building a high-performance Analytics API on top of an actively trading, normalized (OLTP) database is avoiding **N+1 queries** and extreme memory consumption in Node.js. 

To solve this, we avoided modifying the database into a Star Schema (which degrades transactional write speed). Instead, we utilized **PostgreSQL Common Table Expressions (CTEs) and Window Functions** to pair trades directly on the database engine. This provides O(N) database speeds while presenting Node.js with pre-aggregated, atomic trade cycles.

### The Data Flow

```mermaid
graph TD;
    Client[Dashboard Frontend] --> |REST API| Elysia[Elysia.js Router];
    Elysia --> Validation[t.Object Type Checking];
    Validation --> AnalyticsService[Analytics Services];
    AnalyticsService --> TradeService[Trade-Cycle Service];
    TradeService --> |Raw SQL CTE Execution| Prisma[Prisma ORM];
    Prisma --> |Executes Window Functions| Postgres[(PostgreSQL DB)];
    Postgres --> |Pre-paired Trade Cycles| TradeService;
    TradeService --> |Data Aggregation| AnalyticsService;
    AnalyticsService --> |JSON Response| Client;
```

---

## 2. Core Concept: "Trade Cycles"

In MetaTrader 5 (MT5) and similar platforms, a complete "trade" does not exist as a single row. It exists as two separate events:
1. **Entry Deal**: `dealType: BUY`, `entry: IN`
2. **Exit Deal**: `dealType: SELL`, `entry: OUT`

Because these are disconnected in the `Deal` table, calculating the duration of a trade or its actual profit requires matching them sequentially. 

**How the CTE Pairs Deals:**
The core pairing logic executes inside `/src/services/trade-cycle.service.ts`. It uses:
```sql
ROW_NUMBER() OVER (
    PARTITION BY d."accountId", d."instrumentId", d."positionId"
    ORDER BY d."createdAt" ASC
)
```
This forces Postgres to line up the first `IN` deal alongside the first `OUT` deal that matches that instrument and account. We receive an atomic "Trade Cycle" object injected directly into the service layer containing:
- Initial Entry Timestamp
- Final Exit Timestamp
- Total Duration
- Net Profit (with combined Commission & Swap factored in)
- Absolute Price Delta

---

## 3. The Services Layer

The API routes are lean; all heavy lifting takes place inside dedicated `.service.ts` classes.

| Service File | Purpose & Responsibilities |
| :--- | :--- |
| **`trade-cycle.service.ts`** | Core engine. Interacts directly with Prisma `$queryRaw` to pair Deals into Cycles. Used by ALL other analytics services to get base data. |
| **`analytics.service.ts`** | Calculates high-level KPIs. Total Win-Rate, Gross Profit vs Gross Loss, Profit Factor calculations. |
| **`equity.service.ts`** | Uses grouped SQL temporal queries to calculate the running PnL over time, structuring it for frontend charting (e.g., Equity Curve). |
| **`behavior.service.ts`** | Deep psychological tracking. Detects "Revenge Trades" (losing trades followed instantly by rushed trades) and calculates Opportunity Cost from "Cutting Winners Early." |
| **`heatmap.service.ts`** | Uses Postgres `EXTRACT(ISODOW)` functions to group trade win-rates by day of the week and hour of the day to generate 24x7 matrix visual outputs. |
| **`risk.service.ts`** | Evaluates volume vs equity to determine Risk Percentages per trade, categorizing trades into High/Medium/Low over-leverage buckets. |

---

## 4. REST API Routing & Swagger

All HTTP requests pass through Elysia routes utilizing `t.Object` validation schemas. The endpoints are exposed under `/api/*`.

### Endpoints
* **`GET /api/analytics/kpi`**: Fetch top-level macro metrics.
* **`GET /api/analytics/equity-curve`**: Granular time-series data mappings.
* **`GET /api/analytics/heatmap`**: Win-rate and PnL matrices mapped by `hour` and `dayOfWeek`.
* **`GET /api/analytics/behavior`**: User trade behavior categorizations.
* **`GET /api/analytics/risk`**: Detailed margin usage profiling.
* **`GET /api/trades`**: Access raw, paginated Trade-Cycles.

**Interactive API Documentation:**
You can test all endpoints, observe exact JSON shape returns, and see validation errors live by running the server and visiting:
👉 **[`http://localhost:3000/swagger`](http://localhost:3000/swagger)**

---

## 5. Global Error Handling (`AppError`)

We enforce strict JSON predictability. No endpoint will ever crash and return raw HTML or a stack trace.

1. Services throw an `AppError`:
   ```typescript
   throw new AppError('ACCOUNT_MISSING', 'The requested account could not be found', 404);
   ```
2. The global Elysia `.onError` hook inside `src/app.ts` intercepts it and formats the response:
   ```json
   {
     "success": false,
     "error": { "code": "ACCOUNT_MISSING", "message": "The requested account could not be found" }
   }
   ```

---

## 6. Seed Operations & Testing

Because `Trade Cycles` require interconnected entries (`IN`/`OUT`) matching specific criteria to calculate behavior (duration, revenge patterns), standard simple entity seeding won't work to test this engine.

We created a custom mock behavioral seeder designed to perfectly simulate this sequential MT5 schema requirement:

**Run the Mock Analytics Deal Seeder**:
```bash
bun run src/seed/analytics-seed.ts
```
*(This differs from `bulk_complete.ts`, which uses `pg-copy-streams` for massive volume benchmarking. The `analytics-seed.ts` is purely for setting up logical chronological dependencies).*
