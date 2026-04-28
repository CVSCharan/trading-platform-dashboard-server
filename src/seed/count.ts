import { Pool } from 'pg';
import 'dotenv/config';

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
});

async function getStats() {
    console.log("📊 Database Stats:");
    
    const sizeRes = await pool.query("SELECT pg_size_pretty(pg_database_size(current_database())) as size;");
    console.log(`Total DB Size: ${sizeRes.rows[0].size}`);

    const res = await pool.query(`
        SELECT tablename 
        FROM pg_catalog.pg_tables 
        WHERE schemaname = 'public';
    `);

    console.log("-----------------------------------------");
    console.log(`| ${'Table Name'.padEnd(30)} | ${'Row Count'.padStart(10)} |`);
    console.log("-----------------------------------------");

    let totalRows = 0;
    for (const row of res.rows) {
        const countRes = await pool.query(`SELECT COUNT(*) FROM "${row.tablename}"`);
        const count = parseInt(countRes.rows[0].count, 10);
        totalRows += count;
        if (count > 0) {
            console.log(`| ${row.tablename.padEnd(30)} | ${count.toString().padStart(10)} |`);
        }
    }

    console.log("-----------------------------------------");
    console.log(`| ${'Total Rows Populated'.padEnd(30)} | ${totalRows.toString().padStart(10)} |`);
    console.log("-----------------------------------------");
}

getStats()
    .then(() => pool.end())
    .catch(console.error);
