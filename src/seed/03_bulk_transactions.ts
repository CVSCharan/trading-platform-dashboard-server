import { Pool } from 'pg';
import 'dotenv/config';
import { faker } from '@faker-js/faker';
import { Readable } from 'stream';
import { from as copyFrom } from 'pg-copy-streams';
import crypto from 'crypto';

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

const BATCH_SIZE = 5000; 
const TOTAL_ORDERS = 150000;
const TOTAL_DEALS = 150000;
const TOTAL_TICKS = 150000;
const TOTAL_POSITIONS = 100586;

function createStreamingReadable(header: string, total: number, rowGenerator: (i: number) => string) {
    let count = 0;
    let finished = false;
    return new Readable({
        read() {
            if (finished) return;
            if (count === 0) {
                if (!this.push(header + "\n")) return;
            }
            
            let batchCount = 0;
            while (count < total && batchCount < BATCH_SIZE) {
                const row = rowGenerator(count);
                count++;
                batchCount++;
                if (!this.push(row + "\n")) return;
            }

            if (count >= total) {
                finished = true;
                this.push(null);
            }
        }
    });
}

async function main() {
    const start = Date.now();
    console.log("🚀 [Phase 3] Starting Bulk Transactional Seeding...");

    const accountIds = Array.from({ length: 129 }, (_, i) => `acc${i}`);
    const instrumentIds = Array.from({ length: 20 }, (_, i) => `inst${i}`);

    const client = await pool.connect();
    try {
        // 1. QUOTE TICKS
        console.log(`📈 Bulk Inserting ${TOTAL_TICKS} QuoteTicks...`);
        const streamTicks = client.query(copyFrom('COPY "QuoteTick" ("id", "instrumentId", "bid", "ask", "status", "receivedAt", "createdAt") FROM STDIN WITH CSV HEADER'));
        const readableTicks = createStreamingReadable(
            "id,instrumentId,bid,ask,status,receivedAt,createdAt",
            TOTAL_TICKS,
            () => {
                const bid = faker.number.float({ min: 1, max: 2000, fractionDigits: 5 });
                const ask = (bid + 0.0001).toFixed(5);
                const date = faker.date.recent({ days: 30 }).toISOString();
                return `"${crypto.randomUUID()}","${faker.helpers.arrayElement(instrumentIds)}",${bid.toFixed(5)},${ask},"VALID","${date}","${date}"`;
            }
        );
        await new Promise((resolve, reject) => {
            readableTicks.pipe(streamTicks).on('finish', resolve).on('error', reject);
        });
        console.log(` ✅ QuoteTicks done.`);

        // 2. ORDERS
        console.log(`📝 Bulk Inserting ${TOTAL_ORDERS} Orders...`);
        const streamOrders = client.query(copyFrom('COPY "Order" ("id", "orderId", "accountId", "instrumentId", "orderType", "quantity", "price", "status", "createdAt", "updatedAt") FROM STDIN WITH CSV HEADER'));
        const readableOrders = createStreamingReadable(
            "id,orderId,accountId,instrumentId,orderType,quantity,price,status,createdAt,updatedAt",
            TOTAL_ORDERS,
            (i) => {
                const id = i + 1;
                const date = faker.date.past({ years: 2 }).toISOString();
                return `${id},${id},"${faker.helpers.arrayElement(accountIds)}","${faker.helpers.arrayElement(instrumentIds)}","BUY",1.0,1.1,"FILLED","${date}","${date}"`;
            }
        );
        await new Promise((resolve, reject) => {
            readableOrders.pipe(streamOrders).on('finish', resolve).on('error', reject);
        });
        await client.query(`SELECT setval('"Order_id_seq"', ${TOTAL_ORDERS + 1})`);
        console.log(` ✅ Orders done.`);

        // 3. DEALS
        console.log(`📝 Bulk Inserting ${TOTAL_DEALS} Deals...`);
        const streamDeals = client.query(copyFrom('COPY "Deal" ("id", "dealId", "accountId", "orderId", "instrumentId", "entry", "dealType", "volume", "price", "profit", "createdAt") FROM STDIN WITH CSV HEADER'));
        const readableDeals = createStreamingReadable(
            "id,dealId,accountId,orderId,instrumentId,entry,dealType,volume,price,profit,createdAt",
            TOTAL_DEALS,
            (i) => {
                const id = i + 1;
                const date = faker.date.past({ years: 2 }).toISOString();
                const profit = faker.number.float({ min: -100, max: 200, fractionDigits: 2 });
                return `${id},${id},"${faker.helpers.arrayElement(accountIds)}",${id},"${faker.helpers.arrayElement(instrumentIds)}","IN","BUY",1.0,1.1,${profit},"${date}"`;
            }
        );
        await new Promise((resolve, reject) => {
            readableDeals.pipe(streamDeals).on('finish', resolve).on('error', reject);
        });
        await client.query(`SELECT setval('"Deal_id_seq"', ${TOTAL_DEALS + 1})`);
        console.log(` ✅ Deals done.`);

        // 4. POSITIONS
        console.log(`📝 Bulk Inserting ${TOTAL_POSITIONS} Positions...`);
        const streamPositions = client.query(copyFrom('COPY "Position" ("id", "accountId", "instrumentId", "positionType", "volume", "openPrice", "openedAt", "updatedAt") FROM STDIN WITH CSV HEADER'));
        const readablePositions = createStreamingReadable(
            "id,accountId,instrumentId,positionType,volume,openPrice,openedAt,updatedAt",
            TOTAL_POSITIONS,
            (i) => {
                const id = i + 1;
                const date = faker.date.recent({ days: 90 }).toISOString();
                return `${id},"${faker.helpers.arrayElement(accountIds)}","${faker.helpers.arrayElement(instrumentIds)}","LONG",1.0,1.1,"${date}","${date}"`;
            }
        );
        await new Promise((resolve, reject) => {
            readablePositions.pipe(streamPositions).on('finish', resolve).on('error', reject);
        });
        await client.query(`SELECT setval('"Position_id_seq"', ${TOTAL_POSITIONS + 1})`);
        console.log(` ✅ Positions done.`);

    } catch (error) {
        console.error("❌ Error in Phase 3:", error);
        process.exit(1);
    } finally {
        client.release();
        await pool.end();
    }

    const end = Date.now();
    console.log(`\n✨ Phase 3 Complete in ${((end - start) / 1000).toFixed(2)}s`);
}

main();
