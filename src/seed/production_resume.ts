import { Pool } from 'pg';
import 'dotenv/config';
import { faker } from '@faker-js/faker';
import { Readable } from 'stream';
import { from as copyFrom } from 'pg-copy-streams';

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function main() {
    console.log("🚀 Resuming Production Seeding from Orders...");
    const client = await pool.connect();
    try {
        const accountIdsRes = await client.query('SELECT id FROM "TradingAccount"');
        const accountIds = accountIdsRes.rows.map(r => r.id);
        const instrumentIdsRes = await client.query('SELECT id FROM "Instrument"');
        const instrumentIds = instrumentIdsRes.rows.map(r => r.id);
        const userIdsRes = await client.query('SELECT id FROM "User"');
        const userIds = userIdsRes.rows.map(r => r.id);
        const staffIdsRes = await client.query('SELECT id FROM "Staff"');
        const staffIds = staffIdsRes.rows.map(r => r.id);

        await seedOrdersDealsPositions(accountIds, instrumentIds, client);
        await seedAnalytics(accountIds, client);
        await seedSecurityAndSupport(userIds, staffIds, client);

        console.log("✨ Seeding Resume Complete!");
    } finally {
        client.release();
        await pool.end();
    }
}

async function seedOrdersDealsPositions(accountIds: string[], instrumentIds: string[], client: any) {
    console.log("📝 Bulk Inserting 150k Orders, 150k Deals, 100k Positions...");
    const count = 150000;
    
    console.log(" - Orders...");
    const orderStream = client.query(copyFrom('COPY "Order" ("id", "orderId", "accountId", "instrumentId", "orderType", "quantity", "price", "status", "createdAt", "updatedAt") FROM STDIN WITH CSV HEADER'));
    const orderReadable = new Readable({
        read() {
            this.push("id,orderId,accountId,instrumentId,orderType,quantity,price,status,createdAt,updatedAt\n");
            for (let i = 1; i <= count; i++) {
                const date = faker.date.past({ years: 2 }).toISOString();
                this.push(`${i},${i},"${faker.helpers.arrayElement(accountIds)}","${faker.helpers.arrayElement(instrumentIds)}","BUY",1.0,1.1,"FILLED","${date}","${date}"\n`);
            }
            this.push(null);
        }
    });
    await new Promise((resolve) => orderReadable.pipe(orderStream).on('finish', resolve));

    console.log(" - Deals...");
    const dealStream = client.query(copyFrom('COPY "Deal" ("id", "dealId", "accountId", "orderId", "instrumentId", "entry", "dealType", "volume", "price", "profit", "createdAt") FROM STDIN WITH CSV HEADER'));
    const dealReadable = new Readable({
        read() {
            this.push("id,dealId,accountId,orderId,instrumentId,entry,dealType,volume,price,profit,createdAt\n");
            for (let i = 1; i <= count; i++) {
                const date = faker.date.past({ years: 2 }).toISOString();
                this.push(`${i},${i},"${faker.helpers.arrayElement(accountIds)}",${i},"${faker.helpers.arrayElement(instrumentIds)}","IN","BUY",1.0,1.1,${faker.number.float({ min: -100, max: 200 })},"${date}"\n`);
            }
            this.push(null);
        }
    });
    await new Promise((resolve) => dealReadable.pipe(dealStream).on('finish', resolve));

    console.log(" - Positions...");
    const posStream = client.query(copyFrom('COPY "Position" ("id", "accountId", "instrumentId", "positionType", "volume", "openPrice", "openedAt", "updatedAt") FROM STDIN WITH CSV HEADER'));
    const posReadable = new Readable({
        read() {
            this.push("id,accountId,instrumentId,positionType,volume,openPrice,openedAt,updatedAt\n");
            for (let i = 1; i <= 100586; i++) {
                const date = faker.date.recent({ days: 90 }).toISOString();
                this.push(`${i},"${faker.helpers.arrayElement(accountIds)}","${faker.helpers.arrayElement(instrumentIds)}","LONG",1.0,1.1,"${date}","${date}"\n`);
            }
            this.push(null);
        }
    });
    await new Promise((resolve) => posReadable.pipe(posStream).on('finish', resolve));

    await client.query(`SELECT setval('"Order_id_seq"', ${count + 1})`);
    await client.query(`SELECT setval('"Deal_id_seq"', ${count + 1})`);
    await client.query(`SELECT setval('"Position_id_seq"', 100587)`);
}

async function seedAnalytics(accountIds: string[], client: any) {
    console.log("📊 Seeding Analytics...");
    const snapStream = client.query(copyFrom('COPY "AccountMetricSnapshot" ("id", "accountId", "balance", "credit", "equity", "usedMargin", "freeMargin", "marginLevel", "capturedAt", "createdAt") FROM STDIN WITH CSV HEADER'));
    const snapReadable = new Readable({
        read() {
            this.push("id,accountId,balance,credit,equity,usedMargin,freeMargin,marginLevel,capturedAt,createdAt\n");
            for (let i = 0; i < 5160; i++) {
                const date = faker.date.recent({ days: 90 }).toISOString();
                this.push(`"${faker.string.uuid()}","${faker.helpers.arrayElement(accountIds)}",10000,0,10000,0,10000,0,"${date}","${date}"\n`);
            }
            this.push(null);
        }
    });
    await new Promise((resolve) => snapReadable.pipe(snapStream).on('finish', resolve));

    for (let i = 0; i < 744; i++) {
        await client.query('INSERT INTO "DailyPnL" ("id", "accountId", "date", "realizedPnl", "unrealizedPnl", "totalPnl", "balance", "equity") VALUES ($1, $2, $3, 100, 50, 150, 10150, 10200)', [`pnl${i}`, faker.helpers.arrayElement(accountIds), faker.date.recent({ days: 60 })]);
    }

    for (let i = 0; i < 517; i++) {
        await client.query('INSERT INTO "FundTransaction" ("id", "userId", "accountId", "transactionType", "amount", "status", "createdAt", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW())', [`ft${i}`, 'u0', faker.helpers.arrayElement(accountIds), 'DEPOSIT', faker.number.int({ min: 1000, max: 5000 }), 'COMPLETED']);
    }
}

async function seedSecurityAndSupport(userIds: string[], staffIds: string[], client: any) {
    console.log("🔒 Seeding Security & Support...");
    for (let i = 0; i < 794; i++) {
        await client.query('INSERT INTO "Session" ("id", "userId", "token", "refreshToken", "expiresAt", "createdAt") VALUES ($1, $2, $3, $4, NOW(), NOW())', [`sess${i}`, faker.helpers.arrayElement(userIds), `t${i}`, `r${i}`]);
    }
    for (let i = 0; i < 728; i++) {
        await client.query('INSERT INTO "AuditLog" ("id", "actorType", "actorId", "action", "entity", "entityId", "createdAt") VALUES ($1, $2, $3, $4, $5, $6, NOW())', [`audit${i}`, 'STAFF', faker.helpers.arrayElement(staffIds), 'UPDATE', 'USER', 'u1']);
    }
    for (let i = 0; i < 301; i++) {
        await client.query('INSERT INTO "Notification" ("id", "userId", "notificationType", "title", "message", "createdAt") VALUES ($1, $2, $3, $4, $5, NOW())', [`nt${i}`, faker.helpers.arrayElement(userIds), 'SYSTEM', 'Welcome', 'Welcome to ProTrader']);
    }
    for (let i = 0; i < 151; i++) {
        await client.query('INSERT INTO "SupportTicket" ("id", "userId", "subject", "description", "status", "createdAt", "updatedAt") VALUES ($1, $2, $3, $4, $5, NOW(), NOW())', [`st${i}`, faker.helpers.arrayElement(userIds), `Issue ${i}`, 'I have a problem', 'OPEN']);
    }
}

main().catch(console.error);
