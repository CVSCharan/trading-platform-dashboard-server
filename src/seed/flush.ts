import 'dotenv/config';
import { Pool } from 'pg';

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
});

async function clearHeavyTables() {
    console.log("Truncating massive tables to free space...");
    await pool.query('TRUNCATE "QuoteTick" CASCADE;');
    await pool.query('TRUNCATE "Order" CASCADE;');
    await pool.query('TRUNCATE "Deal" CASCADE;');
    console.log("Done! Disk space reclaimed.");
}

clearHeavyTables().then(() => pool.end()).catch(console.error);
