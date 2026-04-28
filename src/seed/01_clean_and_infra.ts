import { Pool } from 'pg';
import 'dotenv/config';
import { faker } from '@faker-js/faker';

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function main() {
    const start = Date.now();
    console.log("🚀 [Phase 1] Starting Infrastructure Seeding...");

    const client = await pool.connect();
    try {
        // 1. CLEANUP
        console.log("🧹 Cleaning up database...");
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

        // 2. VENDOR
        const vendorId = 'v1';
        await client.query(`
            INSERT INTO "Vendor" ("id", "code", "name", "status", "updatedAt") 
            VALUES ($1, $2, $3, 'ACTIVE', NOW())`, 
            [vendorId, 'PRO-TRADER', 'ProTrader Global']
        );

        // 3. ROLES
        const roles = [
            { id: 'r1', name: 'SUPER_ADMIN' },
            { id: 'r2', name: 'MANAGER' }
        ];
        for (const role of roles) {
            await client.query(`
                INSERT INTO "Role" ("id", "name", "isActive", "updatedAt") 
                VALUES ($1, $2, true, NOW())`, 
                [role.id, role.name]
            );
        }

        // 4. STAFF
        console.log("👥 Seeding 10 Staff members...");
        for (let i = 0; i < 10; i++) {
            const id = `s${i}`;
            const roleId = i === 0 ? 'r1' : 'r2';
            await client.query(
                `INSERT INTO "Staff" ("id", "vendorId", "roleId", "email", "name", "dob", "password", "phone", "type", "updatedAt") 
                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW())`,
                [
                    id, 
                    vendorId, 
                    roleId, 
                    `staff${i}@protrader.com`, 
                    faker.person.fullName(), 
                    faker.date.birthdate({ min: 25, max: 50, mode: 'age' }), 
                    'hashed_password', 
                    `+91900000000${i}`,
                    i === 0 ? 'ADMIN' : 'MANAGER'
                ]
            );
        }

        // 5. SERVERS
        console.log("🖥️ Seeding 3 Servers...");
        const regions = ['us-east-1', 'eu-west-1', 'ap-south-1'];
        for (let i = 0; i < 3; i++) {
            const id = `srv${i}`;
            await client.query(
                `INSERT INTO "Server" ("id", "serverKey", "region", "availabilityZone", "privateIp", "publicIp", "wsEndpoint", "environment", "status", "type", "startedAt", "updatedAt") 
                 VALUES ($1, $2, $3, $4, $5, $6, $7, 'PROD', 'ONLINE', 'TRADE', NOW(), NOW())`,
                [id, `SVR-MAIN-${id}`, regions[i], `${regions[i]}a`, `10.0.0.${i}`, `52.0.0.${i}`, `ws://server${i}.protrader.com`]
            );
        }

        // 6. INSTRUMENTS
        console.log("📊 Seeding 20 Instruments...");
        const symbols = [
            'EURUSD', 'GBPUSD', 'USDJPY', 'XAUUSD', 'BTCUSD', 
            'ETHUSD', 'AAPL', 'TSLA', 'GOOGL', 'MSFT', 
            'US30', 'NAS100', 'DAX40', 'OIL', 'NATGAS', 
            'SOLUSD', 'DOTUSD', 'XRPUSD', 'AUDUSD', 'NZDUSD'
        ];
        for (let i = 0; i < symbols.length; i++) {
            const id = `inst${i}`;
            await client.query(
                `INSERT INTO "Instrument" ("id", "symbol", "displayName", "assetClass", "instrumentType", "digits", "isActive", "updatedAt") 
                 VALUES ($1, $2, $3, 'FOREX', 'SPOT', 5, true, NOW())`,
                [id, symbols[i], `${symbols[i]} Spot`]
            );
        }

        // 7. TRADING GROUPS
        console.log("📦 Seeding 4 Trading Groups...");
        for (let i = 0; i < 4; i++) {
            const id = `grp${i}`;
            await client.query(
                `INSERT INTO "TradingGroup" ("id", "vendorId", "staffId", "serverId", "name", "updatedAt") 
                 VALUES ($1, $2, $3, $4, $5, NOW())`,
                [id, vendorId, 's0', `srv${i % 3}`, `GROUP-${i}`]
            );
        }

        // 8. CURRENCIES
        console.log("💱 Seeding Currencies...");
        const currencies = [
            { code: 'USD', name: 'US Dollar', symbol: '$', value: 1.0 },
            { code: 'INR', name: 'Indian Rupee', symbol: '₹', value: 83.0 },
            { code: 'EUR', name: 'Euro', symbol: '€', value: 0.92 }
        ];
        for (const curr of currencies) {
            await client.query(
                `INSERT INTO "Currency" ("id", "code", "name", "symbol", "value", "isActive") 
                 VALUES ($1, $2, $3, $4, $5, true) ON CONFLICT ("code") DO NOTHING`,
                [curr.code, curr.code, curr.name, curr.symbol, curr.value]
            );
        }

    } catch (error) {
        console.error("❌ Error in Phase 1:", error);
        process.exit(1);
    } finally {
        client.release();
        await pool.end();
    }

    const end = Date.now();
    console.log(`\n✨ Phase 1 Complete in ${((end - start) / 1000).toFixed(2)}s`);
}

main();
