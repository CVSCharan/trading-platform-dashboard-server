import 'dotenv/config';
import { Pool } from "pg";
import { from as copyFrom } from "pg-copy-streams";
import { Readable } from "stream";
import { faker } from "@faker-js/faker";

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

const TOTAL_REQUIRED = 10000;
const CHUNK_SIZE = 5000;
const TOTAL_CHUNKS = TOTAL_REQUIRED / CHUNK_SIZE;

async function fetchIds(table: string, idField: string) {
  const res = await pool.query(`SELECT "${idField}" FROM "${table}"`);
  return res.rows.map((r) => r[idField]);
}

async function fetchMaxId(table: string, idField: string): Promise<number> {
  const res = await pool.query(
    `SELECT MAX("${idField}") as max FROM "${table}"`,
  );
  return res.rows[0].max ? parseInt(res.rows[0].max, 10) : 0;
}

async function setSequence(table: string, idField: string, val: number) {
  try {
    await pool.query(`SELECT setval('"${table}_${idField}_seq"', ${val})`);
  } catch (e) {}
}

async function completeBulkSeed() {
  const instrumentIds = await fetchIds("Instrument", "id");
  const lpIds = await fetchIds("LiquidityProvider", "id");
  const accountIds = await fetchIds("TradingAccount", "id");

  if (instrumentIds.length === 0 || accountIds.length === 0) return;

  for (let chunk = 1; chunk <= TOTAL_CHUNKS; chunk++) {
    console.log(
      `\n=== CHUNK ${chunk}/${TOTAL_CHUNKS} (${CHUNK_SIZE} rows) ===`,
    );
    const client = await pool.connect();
    try {
      // QUOTE TICKS
      console.log(`Starting bulk insert of QuoteTicks...`);
      const streamTicks = client.query(
        copyFrom(
          'COPY "QuoteTick" ("id", "instrumentId", "liquidityProviderId", "bid", "ask", "bidSize", "askSize", "status", "sourceTimestamp", "receivedAt", "createdAt") FROM STDIN WITH CSV HEADER',
        ),
      );
      let tickI = 0;
      const dataStreamTicks = new Readable({
        read() {
          if (tickI === 0)
            this.push(
              "id,instrumentId,liquidityProviderId,bid,ask,bidSize,askSize,status,sourceTimestamp,receivedAt,createdAt\n",
            );
          while (tickI < CHUNK_SIZE) {
            const receivedAt = new Date(
              Date.now() - Math.random() * 2 * 365 * 24 * 60 * 60 * 1000,
            ).toISOString();
            const bid = faker.number.float({
              min: 1,
              max: 2000,
              fractionDigits: 5,
            });
            const ask =
              bid +
              faker.number.float({ min: 0.0001, max: 0.01, fractionDigits: 5 });
            const row = `"${faker.string.uuid()}","${faker.helpers.arrayElement(instrumentIds)}","${lpIds.length ? faker.helpers.arrayElement(lpIds) : ""}",${bid},${ask},${Math.floor(Math.random() * 100)},${Math.floor(Math.random() * 100)},"VALID","${receivedAt}","${receivedAt}","${receivedAt}"\n`;
            tickI++;
            if (!this.push(row)) return;
          }
          if (tickI >= CHUNK_SIZE) this.push(null);
        },
      });
      await new Promise((resolve, reject) => {
        streamTicks.on("finish", resolve);
        dataStreamTicks.on("error", reject);
        dataStreamTicks.pipe(streamTicks);
      });

      // ORDERS
      console.log(`Starting bulk insert of Orders...`);
      let maxOrderId = await fetchMaxId("Order", "id");
      let startOrderId = maxOrderId + 1;
      const streamOrders = client.query(
        copyFrom(
          'COPY "Order" ("id", "orderId", "accountId", "instrumentId", "orderType", "validity", "fillPolicy", "source", "quantity", "price", "triggerPrice", "filledQuantity", "pendingQuantity", "cancelledQuantity", "averagePrice", "status", "reason", "createdAt", "updatedAt") FROM STDIN WITH CSV HEADER',
        ),
      );
      let orderI = 0;
      const dataStreamOrders = new Readable({
        read() {
          if (orderI === 0)
            this.push(
              "id,orderId,accountId,instrumentId,orderType,validity,fillPolicy,source,quantity,price,triggerPrice,filledQuantity,pendingQuantity,cancelledQuantity,averagePrice,status,reason,createdAt,updatedAt\n",
            );
          while (orderI < CHUNK_SIZE) {
            const id = startOrderId + orderI;
            const date = new Date(
              Date.now() - Math.random() * 2 * 365 * 24 * 60 * 60 * 1000,
            ).toISOString();
            const qnty = faker.number.float({
              min: 0.01,
              max: 10,
              fractionDigits: 2,
            });
            const price = faker.number.float({
              min: 1,
              max: 2000,
              fractionDigits: 4,
            });
            const row = `${id},${id},"${faker.helpers.arrayElement(accountIds)}","${faker.helpers.arrayElement(instrumentIds)}","BUY","DAY","RETURN","WEB",${qnty},${price},0.0,${qnty},0.0,0.0,${price},"FILLED","CLIENT","${date}","${date}"\n`;
            orderI++;
            if (!this.push(row)) return;
          }
          if (orderI >= CHUNK_SIZE) this.push(null);
        },
      });
      await new Promise((resolve, reject) => {
        streamOrders.on("finish", resolve);
        dataStreamOrders.on("error", reject);
        dataStreamOrders.pipe(streamOrders);
      });
      await setSequence("Order", "id", startOrderId + CHUNK_SIZE);

      // DEALS
      console.log(`Starting bulk insert of Deals...`);
      let maxDealId = await fetchMaxId("Deal", "id");
      let startDealId = maxDealId + 1;
      const streamDeals = client.query(
        copyFrom(
          'COPY "Deal" ("id", "dealId", "accountId", "orderId", "instrumentId", "entry", "dealType", "volume", "price", "commission", "swap", "profit", "reason", "source", "createdAt") FROM STDIN WITH CSV HEADER',
        ),
      );
      let dealI = 0;
      const dataStreamDeals = new Readable({
        read() {
          if (dealI === 0)
            this.push(
              "id,dealId,accountId,orderId,instrumentId,entry,dealType,volume,price,commission,swap,profit,reason,source,createdAt\n",
            );
          while (dealI < CHUNK_SIZE) {
            const id = startDealId + dealI;
            const oId = startOrderId + dealI;
            const date = new Date(
              Date.now() - Math.random() * 2 * 365 * 24 * 60 * 60 * 1000,
            ).toISOString();
            const qnty = faker.number.float({
              min: 0.01,
              max: 10,
              fractionDigits: 2,
            });
            const price = faker.number.float({
              min: 1,
              max: 2000,
              fractionDigits: 4,
            });
            const profit = faker.number.float({
              min: -500,
              max: 500,
              fractionDigits: 2,
            });
            const row = `${id},${id},"${faker.helpers.arrayElement(accountIds)}",${oId},"${faker.helpers.arrayElement(instrumentIds)}","IN","BUY",${qnty},${price},0.0,0.0,${profit},"CLIENT","WEB","${date}"\n`;
            dealI++;
            if (!this.push(row)) return;
          }
          if (dealI >= CHUNK_SIZE) this.push(null);
        },
      });
      await new Promise((resolve, reject) => {
        streamDeals.on("finish", resolve);
        dataStreamDeals.on("error", reject);
        dataStreamDeals.pipe(streamDeals);
      });
      await setSequence("Deal", "id", startDealId + CHUNK_SIZE);
    } finally {
      client.release();
    }
  }
}

completeBulkSeed()
  .then(() => pool.end())
  .catch(console.error);
