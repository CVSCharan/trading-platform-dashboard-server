import { Pool } from 'pg';

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
});

async function getCounts() {
    const res = await pool.query(`
        SELECT relname AS table_name, n_live_tup AS row_count
        FROM pg_stat_user_tables
        WHERE n_live_tup > 0
        ORDER BY n_live_tup DESC;
    `);

    console.log("-----------------------------------------");
    console.log(`| ${'Table Name'.padEnd(30)} | ${'Row Count'.padStart(10)} |`);
    console.log("-----------------------------------------");

    let totalRows = 0;
    res.rows.forEach(row => {
        const count = parseInt(row.row_count, 10);
        totalRows += count;
        console.log(`| ${row.table_name.padEnd(30)} | ${count.toString().padStart(10)} |`);
    });

    console.log("-----------------------------------------");
    console.log(`| ${'Total Rows Populated'.padEnd(30)} | ${totalRows.toString().padStart(10)} |`);
    console.log("-----------------------------------------");
}

getCounts()
    .then(() => pool.end())
    .catch(console.error);
