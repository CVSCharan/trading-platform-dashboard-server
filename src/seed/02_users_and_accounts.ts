import { Pool } from 'pg';
import 'dotenv/config';
import { faker } from '@faker-js/faker';

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function main() {
    const start = Date.now();
    console.log("🚀 [Phase 2] Starting User & Account Seeding...");

    const client = await pool.connect();
    try {
        const vendorId = 'v1';
        const staffId = 's0';
        const groupIds = ['grp0', 'grp1', 'grp2', 'grp3'];
        const serverIds = ['srv0', 'srv1', 'srv2'];

        // 1. USERS
        console.log("👥 Seeding 88 Users...");
        const userIds = [];
        for (let i = 0; i < 88; i++) {
            const id = `u${i}`;
            const firstName = faker.person.firstName();
            const lastName = faker.person.lastName();
            await client.query(
                `INSERT INTO "User" ("id", "vendorId", "staffId", "email", "phone", "firstName", "lastName", "kycStatus", "isVerified", "updatedAt") 
                 VALUES ($1, $2, $3, $4, $5, $6, $7, 'VERIFIED', true, NOW())`,
                [
                    id, 
                    vendorId, 
                    staffId, 
                    `user${i}@example.com`, 
                    `+9180000000${i.toString().padStart(2, '0')}`, 
                    firstName, 
                    lastName
                ]
            );
            userIds.push(id);

            // USER PROFILE
            await client.query(
                `INSERT INTO "UserProfile" ("id", "userId", "city", "country", "updatedAt") 
                 VALUES ($1, $2, $3, $4, NOW())`,
                [`up${i}`, id, faker.location.city(), 'India']
            );

            // KYC DOCUMENTS (167 total, so approx 2 per user for some)
            if (i < 88) { // Everyone gets at least one
                await client.query(
                    `INSERT INTO "KycDocument" ("id", "userId", "type", "status", "updatedAt") 
                     VALUES ($1, $2, 'AADHAAR', 'VERIFIED', NOW())`,
                    [`kyc_a_${i}`, id]
                );
            }
            if (i < (167 - 88)) { // Some get a second one
                await client.query(
                    `INSERT INTO "KycDocument" ("id", "userId", "type", "status", "updatedAt") 
                     VALUES ($1, $2, 'PAN', 'VERIFIED', NOW())`,
                    [`kyc_p_${i}`, id]
                );
            }

            // BANK ACCOUNTS
            await client.query(
                `INSERT INTO "BankAccount" ("id", "userId", "bankName", "accountNumber", "isPrimary", "updatedAt") 
                 VALUES ($1, $2, $3, $4, true, NOW())`,
                [`bank${i}`, id, 'HDFC Bank', faker.finance.accountNumber()]
            );
        }

        // 2. TRADING ACCOUNTS
        console.log("💰 Seeding 129 Trading Accounts...");
        for (let i = 0; i < 129; i++) {
            const id = `acc${i}`;
            const userId = userIds[i % 88];
            const groupId = groupIds[i % 4];
            const serverId = serverIds[i % 3];
            await client.query(
                `INSERT INTO "TradingAccount" ("id", "userId", "vendorId", "groupId", "serverId", "currency", "balance", "equity", "leverage", "updatedAt") 
                 VALUES ($1, $2, $3, $4, $5, 'USD', 10000, 10000, 100, NOW())`,
                [id, userId, vendorId, groupId, serverId]
            );
        }

    } catch (error) {
        console.error("❌ Error in Phase 2:", error);
        process.exit(1);
    } finally {
        client.release();
        await pool.end();
    }

    const end = Date.now();
    console.log(`\n✨ Phase 2 Complete in ${((end - start) / 1000).toFixed(2)}s`);
}

main();
