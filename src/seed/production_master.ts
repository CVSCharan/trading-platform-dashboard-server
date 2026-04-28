import { Pool } from 'pg';
import 'dotenv/config';
import { faker } from '@faker-js/faker';
import { Readable } from 'stream';
import { from as copyFrom } from 'pg-copy-streams';
import crypto from 'crypto';

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

const BATCH_SIZE = 5000; 
const TOTAL_TRANSACTIONS = 150000;
const TOTAL_POSITIONS = 100586;
const TOTAL_TICKS = 150000;

async function main() {
    const start = Date.now();
    console.log("🚀 Starting Production Analytics Seeding (V3 - Storage Efficient)...");

    // 1. CLEANUP & SPACE RECOVERY
    await cleanup();

    // 2. INFRASTRUCTURE
    const infra = await seedInfrastructure();

    // 3. USERS & ACCOUNTS
    const users = await seedUsersAndAccounts(infra.vendorId, infra.serverIds, infra.staffIds);

    // 4. BULK DATA
    await bulkSeedQuoteTicks(infra.instrumentIds);
    await bulkSeedOrders(users.accountIds, infra.instrumentIds);
    await bulkSeedDeals(users.accountIds, infra.instrumentIds);
    await bulkSeedPositions(users.accountIds, infra.instrumentIds);

    // 5. ANALYTICS
    await seedAnalytics(users.accountIds);
    await seedSecurityAndSupport(users.userIds, infra.staffIds);

    const end = Date.now();
    console.log(`\n✨ Seeding Complete in ${((end - start) / 1000).toFixed(2)}s`);
}

async function cleanup() {
    console.log("🧹 Cleaning up database...");
    const client = await pool.connect();
    try {
        const tablesRes = await client.query(`
            SELECT tablename FROM pg_catalog.pg_tables 
            WHERE schemaname = 'public' 
            AND tablename NOT IN ('_prisma_migrations');
        `);
        const tableList = tablesRes.rows.map(r => `"${r.tablename}"`).join(', ');
        if (tableList) {
            await client.query(`TRUNCATE ${tableList} RESTART IDENTITY CASCADE;`);
        }
        console.log(" ✅ Database cleared.");
    } finally {
        client.release();
    }
}

async function seedInfrastructure() {
    console.log("🏗️ Seeding Infrastructure...");
    const client = await pool.connect();
    try {
        const vendorId = 'v1';
        await client.query(`INSERT INTO "Vendor" ("id", "code", "name", "status", "updatedAt") VALUES ($1, $2, $3, 'ACTIVE', NOW())`, [vendorId, 'PRO-TRADER', 'ProTrader Global']);
        
        const roleId = 'r1';
        await client.query(`INSERT INTO "Role" ("id", "name", "isActive", "updatedAt") VALUES ($1, $2, true, NOW())`, [roleId, 'SUPER_ADMIN']);

        const staffIds = [];
        for (let i = 0; i < 10; i++) {
            const id = `s${i}`;
            await client.query(
                `INSERT INTO "Staff" ("id", "vendorId", "roleId", "email", "name", "dob", "password", "phone", "type", "updatedAt") 
                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'ADMIN', NOW())`,
                [id, vendorId, roleId, `staff${i}@protrader.com`, faker.person.fullName(), '1990-01-01', 'hashed', `+91900000000${i}`]
            );
            staffIds.push(id);
        }

        const serverIds = [];
        const regions = ['us-east-1', 'eu-west-1', 'ap-south-1'];
        for (let i = 0; i < 3; i++) {
            const id = `srv${i}`;
            await client.query(
                `INSERT INTO "Server" ("id", "serverKey", "region", "availabilityZone", "privateIp", "wsEndpoint", "environment", "status", "type", "startedAt", "updatedAt") 
                 VALUES ($1, $2, $3, $4, $5, $6, 'PROD', 'ONLINE', 'TRADE', NOW(), NOW())`,
                [id, `SVR-MAIN-${id}`, regions[i], `${regions[i]}a`, `10.0.0.${i}`, `ws://server${i}`]
            );
            serverIds.push(id);
        }

        const instrumentIds = [];
        const symbols = ['EURUSD', 'GBPUSD', 'USDJPY', 'XAUUSD', 'BTCUSD', 'ETHUSD', 'AAPL', 'TSLA', 'GOOGL', 'MSFT', 'US30', 'NAS100', 'DAX40', 'OIL', 'NATGAS', 'SOLUSD', 'DOTUSD', 'XRPUSD', 'AUDUSD', 'NZDUSD'];
        for (let i = 0; i < symbols.length; i++) {
            const id = `inst${i}`;
            await client.query(
                `INSERT INTO "Instrument" ("id", "symbol", "displayName", "assetClass", "instrumentType", "digits", "isActive", "updatedAt") 
                 VALUES ($1, $2, $3, 'FOREX', 'SPOT', 5, true, NOW())`,
                [id, symbols[i], `${symbols[i]} Spot`]
            );
            instrumentIds.push(id);
        }

        return { vendorId, serverIds, staffIds, instrumentIds };
    } finally {
        client.release();
    }
}

async function seedUsersAndAccounts(vendorId: string, serverIds: string[], staffIds: string[]) {
    console.log("👥 Seeding 88 Users and 129 Accounts...");
    const client = await pool.connect();
    try {
        const groupIds = [];
        for (let i = 0; i < 4; i++) {
            const id = `grp${i}`;
            await client.query(
                `INSERT INTO "TradingGroup" ("id", "vendorId", "staffId", "serverId", "name", "updatedAt") 
                 VALUES ($1, $2, $3, $4, $5, NOW())`,
                [id, vendorId, staffIds[0], serverIds[i % 3], `GROUP-${i}`]
            );
            groupIds.push(id);
        }

        const userIds = [];
        for (let i = 0; i < 88; i++) {
            const id = `u${i}`;
            await client.query(
                `INSERT INTO "User" ("id", "vendorId", "staffId", "email", "phone", "firstName", "lastName", "kycStatus", "isVerified", "updatedAt") 
                 VALUES ($1, $2, $3, $4, $5, $6, $7, 'VERIFIED', true, NOW())`,
                [id, vendorId, staffIds[0], `user${i}@gmail.com`, `+9180000000${i.toString().padStart(2, '0')}`, faker.person.firstName(), faker.person.lastName()]
            );
            userIds.push(id);
            await client.query(`INSERT INTO "UserProfile" ("id", "userId", "updatedAt") VALUES ($1, $2, NOW())`, [`up${i}`, id]);
        }

        const accountIds = [];
        for (let i = 0; i < 129; i++) {
            const id = `acc${i}`;
            await client.query(
                `INSERT INTO "TradingAccount" ("id", "userId", "vendorId", "groupId", "serverId", "currency", "balance", "equity", "updatedAt") 
                 VALUES ($1, $2, $3, $4, $5, $6, 10000, 10000, NOW())`,
                [id, userIds[i % 88], vendorId, groupIds[i % 4], serverIds[i % 3], 'USD']
            );
            accountIds.push(id);
        }

        return { userIds, accountIds };
    } finally {
        client.release();
    }
}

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

async function bulkSeedQuoteTicks(instrumentIds: string[]) {
    console.log(`📈 Bulk Inserting ${TOTAL_TICKS} QuoteTicks...`);
    const client = await pool.connect();
    try {
        const stream = client.query(copyFrom('COPY "QuoteTick" ("id", "instrumentId", "bid", "ask", "status", "receivedAt", "createdAt") FROM STDIN WITH CSV HEADER'));
        const readable = createStreamingReadable(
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
            readable.pipe(stream).on('finish', resolve).on('error', reject);
        });
        console.log(` ✅ QuoteTicks done.`);
    } finally {
        client.release();
    }
}

async function bulkSeedOrders(accountIds: string[], instrumentIds: string[]) {
    console.log(`📝 Bulk Inserting ${TOTAL_TRANSACTIONS} Orders...`);
    const client = await pool.connect();
    try {
        const stream = client.query(copyFrom('COPY "Order" ("id", "orderId", "accountId", "instrumentId", "orderType", "quantity", "price", "status", "createdAt", "updatedAt") FROM STDIN WITH CSV HEADER'));
        const readable = createStreamingReadable(
            "id,orderId,accountId,instrumentId,orderType,quantity,price,status,createdAt,updatedAt",
            TOTAL_TRANSACTIONS,
            (i) => {
                const id = i + 1;
                const date = faker.date.past({ years: 2 }).toISOString();
                return `${id},${id},"${faker.helpers.arrayElement(accountIds)}","${faker.helpers.arrayElement(instrumentIds)}","BUY",1.0,1.1,"FILLED","${date}","${date}"`;
            }
        );
        await new Promise((resolve, reject) => {
            readable.pipe(stream).on('finish', resolve).on('error', reject);
        });
        await client.query(`SELECT setval('"Order_id_seq"', ${TOTAL_TRANSACTIONS + 1})`);
        console.log(` ✅ Orders done.`);
    } finally {
        client.release();
    }
}

async function bulkSeedDeals(accountIds: string[], instrumentIds: string[]) {
    console.log(`📝 Bulk Inserting ${TOTAL_TRANSACTIONS} Deals...`);
    const client = await pool.connect();
    try {
        const stream = client.query(copyFrom('COPY "Deal" ("id", "dealId", "accountId", "orderId", "instrumentId", "entry", "dealType", "volume", "price", "profit", "createdAt") FROM STDIN WITH CSV HEADER'));
        const readable = createStreamingReadable(
            "id,dealId,accountId,orderId,instrumentId,entry,dealType,volume,price,profit,createdAt",
            TOTAL_TRANSACTIONS,
            (i) => {
                const id = i + 1;
                const date = faker.date.past({ years: 2 }).toISOString();
                const profit = faker.number.float({ min: -100, max: 200, fractionDigits: 2 });
                return `${id},${id},"${faker.helpers.arrayElement(accountIds)}",${id},"${faker.helpers.arrayElement(instrumentIds)}","IN","BUY",1.0,1.1,${profit},"${date}"`;
            }
        );
        await new Promise((resolve, reject) => {
            readable.pipe(stream).on('finish', resolve).on('error', reject);
        });
        await client.query(`SELECT setval('"Deal_id_seq"', ${TOTAL_TRANSACTIONS + 1})`);
        console.log(` ✅ Deals done.`);
    } finally {
        client.release();
    }
}

async function bulkSeedPositions(accountIds: string[], instrumentIds: string[]) {
    console.log(`📝 Bulk Inserting ${TOTAL_POSITIONS} Positions...`);
    const client = await pool.connect();
    try {
        const stream = client.query(copyFrom('COPY "Position" ("id", "accountId", "instrumentId", "positionType", "volume", "openPrice", "openedAt", "updatedAt") FROM STDIN WITH CSV HEADER'));
        const readable = createStreamingReadable(
            "id,accountId,instrumentId,positionType,volume,openPrice,openedAt,updatedAt",
            TOTAL_POSITIONS,
            (i) => {
                const id = i + 1;
                const date = faker.date.recent({ days: 90 }).toISOString();
                return `${id},"${faker.helpers.arrayElement(accountIds)}","${faker.helpers.arrayElement(instrumentIds)}","LONG",1.0,1.1,"${date}","${date}"`;
            }
        );
        await new Promise((resolve, reject) => {
            readable.pipe(stream).on('finish', resolve).on('error', reject);
        });
        await client.query(`SELECT setval('"Position_id_seq"', ${TOTAL_POSITIONS + 1})`);
        console.log(` ✅ Positions done.`);
    } finally {
        client.release();
    }
}

async function seedAnalytics(accountIds: string[]) {
    console.log("📊 Seeding Analytics...");
    const client = await pool.connect();
    try {
        const stream = client.query(copyFrom('COPY "AccountMetricSnapshot" ("id", "accountId", "balance", "credit", "equity", "usedMargin", "freeMargin", "marginLevel", "capturedAt", "createdAt") FROM STDIN WITH CSV HEADER'));
        const readable = createStreamingReadable(
            "id,accountId,balance,credit,equity,usedMargin,freeMargin,marginLevel,capturedAt,createdAt",
            5160,
            () => {
                const date = faker.date.recent({ days: 90 }).toISOString();
                return `"${crypto.randomUUID()}","${faker.helpers.arrayElement(accountIds)}",10000,0,10000,0,10000,0,"${date}","${date}"`;
            }
        );
        await new Promise((resolve, reject) => {
            readable.pipe(stream).on('finish', resolve).on('error', reject);
        });

        for (let i = 0; i < 744; i++) {
            await client.query('INSERT INTO "DailyPnL" ("id", "accountId", "date", "realizedPnl", "unrealizedPnl", "totalPnl", "balance", "equity") VALUES ($1, $2, $3, 100, 50, 150, 10150, 10200)', 
                [`pnl${i}`, faker.helpers.arrayElement(accountIds), faker.date.recent({ days: 60 })]);
        }

        for (let i = 0; i < 517; i++) {
            await client.query('INSERT INTO "FundTransaction" ("id", "userId", "accountId", "transactionType", "amount", "status", "createdAt", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW())', 
                [`ft${i}`, 'u0', faker.helpers.arrayElement(accountIds), 'DEPOSIT', faker.number.int({ min: 1000, max: 5000 }), 'COMPLETED']);
        }
    } finally {
        client.release();
    }
}

async function seedSecurityAndSupport(userIds: string[], staffIds: string[]) {
    console.log("🔒 Seeding Security & Support...");
    const client = await pool.connect();
    try {
        for (let i = 0; i < 794; i++) {
            await client.query('INSERT INTO "Session" ("id", "userId", "token", "refreshToken", "expiresAt", "createdAt") VALUES ($1, $2, $3, $4, NOW(), NOW())', 
                [`sess${i}`, faker.helpers.arrayElement(userIds), `t${i}`, `r${i}`]);
        }
        for (let i = 0; i < 728; i++) {
            await client.query('INSERT INTO "AuditLog" ("id", "actorType", "actorId", "action", "entity", "entityId", "createdAt") VALUES ($1, $2, $3, $4, $5, $6, NOW())', 
                [`audit${i}`, 'STAFF', faker.helpers.arrayElement(staffIds), 'UPDATE', 'USER', 'u1']);
        }
        for (let i = 0; i < 301; i++) {
            await client.query('INSERT INTO "Notification" ("id", "userId", "notificationType", "title", "message", "createdAt") VALUES ($1, $2, $3, $4, $5, NOW())', 
                [`nt${i}`, faker.helpers.arrayElement(userIds), 'SYSTEM', 'Welcome', 'Welcome to ProTrader']);
        }
        for (let i = 0; i < 151; i++) {
            await client.query('INSERT INTO "SupportTicket" ("id", "userId", "subject", "description", "status", "createdAt", "updatedAt") VALUES ($1, $2, $3, $4, $5, NOW(), NOW())', 
                [`st${i}`, faker.helpers.arrayElement(userIds), `Issue ${i}`, 'I have a problem', 'OPEN']);
        }
    } finally {
        client.release();
    }
}

main().catch(console.error).finally(() => pool.end());
