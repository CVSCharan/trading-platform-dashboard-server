import { Pool } from 'pg';
import 'dotenv/config';
import { faker } from '@faker-js/faker';
import { Readable } from 'stream';
import { from as copyFrom } from 'pg-copy-streams';
import crypto from 'crypto';

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

const BATCH_SIZE = 1000;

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
    console.log("🚀 [Phase 4] Starting Analytics & Support Seeding...");

    const accountIds = Array.from({ length: 129 }, (_, i) => `acc${i}`);
    const userIds = Array.from({ length: 88 }, (_, i) => `u${i}`);
    const staffIds = Array.from({ length: 10 }, (_, i) => `s${i}`);
    const serverIds = ['srv0', 'srv1', 'srv2'];

    const client = await pool.connect();
    try {
        // 1. ACCOUNT METRIC SNAPSHOTS
        console.log(`📊 Bulk Inserting 5160 Metric Snapshots...`);
        const streamSnapshots = client.query(copyFrom('COPY "AccountMetricSnapshot" ("id", "accountId", "balance", "credit", "equity", "usedMargin", "freeMargin", "marginLevel", "capturedAt", "createdAt") FROM STDIN WITH CSV HEADER'));
        const readableSnapshots = createStreamingReadable(
            "id,accountId,balance,credit,equity,usedMargin,freeMargin,marginLevel,capturedAt,createdAt",
            5160,
            () => {
                const date = faker.date.recent({ days: 90 }).toISOString();
                return `"${crypto.randomUUID()}","${faker.helpers.arrayElement(accountIds)}",10000,0,10000,0,10000,100,"${date}","${date}"`;
            }
        );
        await new Promise((resolve, reject) => {
            readableSnapshots.pipe(streamSnapshots).on('finish', resolve).on('error', reject);
        });

        // 2. DAILY PNL
        console.log(`📈 Seeding 744 Daily PnL records...`);
        for (let i = 0; i < 744; i++) {
            const date = faker.date.recent({ days: 60 });
            await client.query(
                `INSERT INTO "DailyPnL" ("id", "accountId", "date", "realizedPnl", "unrealizedPnl", "totalPnl", "balance", "equity", "createdAt") 
                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW()) 
                 ON CONFLICT DO NOTHING`,
                [`pnl${i}`, faker.helpers.arrayElement(accountIds), date, 100, 50, 150, 10150, 10200]
            );
        }

        // 3. FUND TRANSACTIONS
        console.log(`💸 Seeding 517 Fund Transactions...`);
        for (let i = 0; i < 517; i++) {
            await client.query(
                `INSERT INTO "FundTransaction" ("id", "userId", "accountId", "transactionType", "amount", "status", "createdAt", "updatedAt") 
                 VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW())`,
                [`ft${i}`, faker.helpers.arrayElement(userIds), faker.helpers.arrayElement(accountIds), 'DEPOSIT', faker.number.int({ min: 1000, max: 5000 }), 'COMPLETED']
            );
        }

        // 4. TRADE JOURNALS
        console.log(`📓 Seeding 150 Trade Journals...`);
        for (let i = 0; i < 150; i++) {
            await client.query(
                `INSERT INTO "TradeJournal" ("id", "userId", "date", "notes", "tags", "emotionalState", "createdAt", "updatedAt") 
                 VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW())`,
                [`tj${i}`, faker.helpers.arrayElement(userIds), faker.date.recent({ days: 30 }), 'Trade executed based on RSI divergence.', ['RSI', 'Divergence'], 'Confident']
            );
        }

        // 5. SECURITY & SUPPORT
        console.log(`🔒 Seeding 794 Sessions...`);
        for (let i = 0; i < 794; i++) {
            await client.query(
                `INSERT INTO "Session" ("id", "userId", "token", "refreshToken", "expiresAt", "createdAt") 
                 VALUES ($1, $2, $3, $4, $5, NOW())`,
                [`sess${i}`, faker.helpers.arrayElement(userIds), `token_${i}`, `refresh_${i}`, faker.date.future()]
            );
        }

        console.log(`🛡️ Seeding 728 Audit Logs...`);
        for (let i = 0; i < 728; i++) {
            await client.query(
                `INSERT INTO "AuditLog" ("id", "actorType", "actorId", "action", "entity", "entityId", "createdAt") 
                 VALUES ($1, $2, $3, $4, $5, $6, NOW())`,
                [`audit${i}`, 'STAFF', faker.helpers.arrayElement(staffIds), 'UPDATE', 'USER', faker.helpers.arrayElement(userIds)]
            );
        }

        console.log(`🔔 Seeding 301 Notifications...`);
        for (let i = 0; i < 301; i++) {
            await client.query(
                `INSERT INTO "Notification" ("id", "userId", "notificationType", "title", "message", "createdAt") 
                 VALUES ($1, $2, 'SYSTEM', 'System Update', 'Our platforms will be under maintenance on Sunday.', NOW())`,
                [`nt${i}`, faker.helpers.arrayElement(userIds)]
            );
        }

        console.log(`🎫 Seeding 151 Support Tickets...`);
        for (let i = 0; i < 151; i++) {
            await client.query(
                `INSERT INTO "SupportTicket" ("id", "userId", "subject", "description", "status", "createdAt", "updatedAt") 
                 VALUES ($1, $2, $3, $4, 'OPEN', NOW(), NOW())`,
                [`st${i}`, faker.helpers.arrayElement(userIds), `Withdrawal Issue #${i}`, 'I am unable to withdraw my funds since morning.', ]
            );
        }

        // 6. SERVER HEALTH
        console.log(`🏥 Seeding Server Health Logs...`);
        for (const srvId of serverIds) {
            await client.query(
                `INSERT INTO "ServerHealth" ("id", "serverId", "healthStatus", "heartbeatLatencyMs", "lastChecked") 
                 VALUES ($1, $2, 'HEALTHY', 15.5, NOW())`,
                [`sh_${srvId}`, srvId]
            );
        }

    } catch (error) {
        console.error("❌ Error in Phase 4:", error);
        process.exit(1);
    } finally {
        client.release();
        await pool.end();
    }

    const end = Date.now();
    console.log(`\n✨ Phase 4 Complete in ${((end - start) / 1000).toFixed(2)}s`);
}

main();
