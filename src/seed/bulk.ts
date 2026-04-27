import { Pool } from 'pg';
import { from as copyFrom } from 'pg-copy-streams';
import { Transform } from 'stream';
import { faker } from '@faker-js/faker';

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
});

const ROW_COUNT = 100000; // Change to 1,000,000 to seed millions!

async function fetchIds(table: string, idField: string) {
    const res = await pool.query(`SELECT "${idField}" FROM "${table}" LIMIT 1000`);
    return res.rows.map(r => r[idField]);
}

async function bulkSeedQuoteTicks() {
    console.log(`Starting bulk insert of ${ROW_COUNT} QuoteTicks using COPY...`);
    const instrumentIds = await fetchIds('Instrument', 'id');
    const lpIds = await fetchIds('LiquidityProvider', 'id');

    if (instrumentIds.length === 0) {
       console.error("No instruments found. Run regular seed.ts first.");
       return;
    }

    const client = await pool.connect();
    
    try {
        const stream = client.query(copyFrom('COPY "QuoteTick" ("id", "instrumentId", "liquidityProviderId", "bid", "ask", "bidSize", "askSize", "status", "sourceTimestamp", "receivedAt", "createdAt") FROM STDIN WITH CSV HEADER'));
        
        let i = 0;
        
        const { Readable } = require('stream');
        
        const dataStream = new Readable({
            read() {
                if (i === 0) {
                    this.push('id,instrumentId,liquidityProviderId,bid,ask,bidSize,askSize,status,sourceTimestamp,receivedAt,createdAt\n');
                }
                while (i < ROW_COUNT) {
                    const id = faker.string.uuid();
                    const instrumentId = faker.helpers.arrayElement(instrumentIds);
                    const lpId = lpIds.length > 0 ? faker.helpers.arrayElement(lpIds) : '';
                    const receivedAt = new Date(Date.now() - Math.random() * 2 * 365 * 24 * 60 * 60 * 1000).toISOString(); // Over 2 years
                    const sourceTimestamp = receivedAt;
                    const bid = faker.number.float({ min: 1, max: 2000, fractionDigits: 5 });
                    const ask = bid + faker.number.float({ min: 0.0001, max: 0.01, fractionDigits: 5 });
                    const bidSize = Math.floor(Math.random() * 100);
                    const askSize = Math.floor(Math.random() * 100);
                    const status = 'VALID';
                    const createdAt = receivedAt;

                    const row = `"${id}","${instrumentId}","${lpId}",${bid},${ask},${bidSize},${askSize},"${status}","${sourceTimestamp}","${receivedAt}","${createdAt}"\n`;
                    i++;
                    
                    if (!this.push(row)) {
                        return; // Handle backpressure
                    }
                }
                
                if (i >= ROW_COUNT) {
                    this.push(null); // End stream
                }
            }
        });

        const start = performance.now();
        
        await new Promise((resolve, reject) => {
            stream.on('finish', resolve);
            stream.on('error', reject);
            dataStream.on('error', reject);
            dataStream.pipe(stream);
        });

        const end = performance.now();
        console.log(`Successfully generated and COPY'd ${ROW_COUNT} records in ${((end - start)/1000).toFixed(2)} seconds!`);
        
    } finally {
        client.release();
    }
}

bulkSeedQuoteTicks()
    .then(() => pool.end())
    .catch(console.error);
