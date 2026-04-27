import 'dotenv/config';
import { Pool } from 'pg';
import { from as copyFrom } from 'pg-copy-streams';
import { PrismaClient } from '@prisma/client';
import { faker } from '@faker-js/faker';
import { Readable } from 'stream';

const prisma = new PrismaClient();
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

const TOTAL_POSITIONS = 100000;
const CHUNK_SIZE = 10000;
const TOTAL_CHUNKS = TOTAL_POSITIONS / CHUNK_SIZE;

async function fetchMaxId(table: string, idField: string) {
  const result = await pool.query(`SELECT MAX("${idField}") FROM "${table}"`);
  return parseInt(result.rows[0].max || '0', 10);
}

async function setSequence(table: string, idField: string, nextValue: number) {
  await pool.query(`SELECT setval(pg_get_serial_sequence('"${table}"', '${idField}'), ${nextValue})`);
}

async function main() {
  const instrumentIds = (await prisma.instrument.findMany({ select: { id: true } })).map((h) => h.id);
  const accountIds = (await prisma.tradingAccount.findMany({ select: { id: true } })).map((a) => a.id);

  if (!instrumentIds.length || !accountIds.length) {
    console.error('No instruments or accounts found. Seed those first.');
    return;
  }

  const startId = (await fetchMaxId('Position', 'id')) + 1;
  const startTicket = (await fetchMaxId('Position', 'positionTicket')) + 1;

  console.log(`Starting bulk insert of ${TOTAL_POSITIONS} positions...`);

  for (let chunk = 0; chunk < TOTAL_CHUNKS; chunk++) {
    console.log(`CHUNK ${chunk + 1}/${TOTAL_CHUNKS}...`);
    const client = await pool.connect();
    try {
      const stream = client.query(
        copyFrom(
          'COPY "Position" ("id", "accountId", "instrumentId", "positionTicket", "positionType", "volume", "openPrice", "floatingPnl", "source", "openedAt", "updatedAt") FROM STDIN WITH CSV HEADER'
        )
      );

      let i = 0;
      const dataStream = new Readable({
        read() {
          if (i === 0) {
            this.push('id,accountId,instrumentId,positionTicket,positionType,volume,openPrice,floatingPnl,source,openedAt,updatedAt\n');
          }

          while (i < CHUNK_SIZE) {
            const id = startId + chunk * CHUNK_SIZE + i;
            const ticket = startTicket + chunk * CHUNK_SIZE + i;
            const accId = faker.helpers.arrayElement(accountIds);
            const instId = faker.helpers.arrayElement(instrumentIds);
            const type = faker.helpers.arrayElement(['BUY', 'SELL']);
            const volume = faker.number.float({ min: 0.1, max: 5, fractionDigits: 2 });
            const openPrice = faker.number.float({ min: 1, max: 2000, fractionDigits: 4 });
            const floatingPnl = faker.number.float({ min: -200, max: 200, fractionDigits: 2 });
            const date = faker.date.recent({ days: 30 }).toISOString();

            const row = `${id},${accId},${instId},${ticket},${type},${volume},${openPrice},${floatingPnl},WEB,${date},${date}\n`;
            i++;
            if (!this.push(row)) return;
          }
          if (i >= CHUNK_SIZE) this.push(null);
        },
      });

      await new Promise((resolve, reject) => {
        stream.on('finish', resolve);
        dataStream.on('error', reject);
        dataStream.pipe(stream);
      });
    } finally {
      client.release();
    }
  }

  await setSequence('Position', 'id', startId + TOTAL_POSITIONS);
  console.log('Seeding positions complete!');
}

main().catch(console.error).finally(() => {
  pool.end();
  prisma.$disconnect();
});
