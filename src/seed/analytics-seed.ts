import { DealEntry, DealType, OrderSource, SettlementStatus, DealReason } from '../../generated/prisma/client';
import { prisma } from '../config/db';

async function main() {
  console.log('Fetching an existing Trading Account to seed deals ...');
  const account = await prisma.tradingAccount.findFirst();
  if (!account) {
    console.error('No trading accounts found. Please run the main seed first.');
    return;
  }
  
  const instrument = await prisma.instrument.findFirst({ where: { symbol: 'EURUSD' } });
  if (!instrument) {
     console.error('No EURUSD instrument found.');
     return;
  }

  const order = await prisma.order.findFirst({ where: { accountId: account.id } });
  let orderIdToUse = order?.id;
  if (!orderIdToUse) {
     orderIdToUse = 1; // Fallback, assuming DB allows or will constraint fail
  }

  console.log(`Using Account: ${account.id}, Instrument: ${instrument.id}`);

  // Create 10 test trade cycles (20 deals: 10 IN, 10 OUT)
  for (let i = 0; i < 10; i++) {
    const isWin = Math.random() > 0.5;
    const timeEntry = new Date(Date.now() - (10 - i) * 86400000 - Math.random() * 3600000); // Past days
    const durationMs = isWin ? 50000 + Math.random() * 200000 : 90000000 + Math.random() * 5000000; // Losers hold longer
    const timeExit = new Date(timeEntry.getTime() + durationMs);
    
    const qty = 0.5;
    const entryPrice = 1.0800 + Math.random() * 0.0050;
    const exitPrice = isWin ? entryPrice + 0.0020 : entryPrice - 0.0020;
    const profit = isWin ? 10 : -10;

    await prisma.deal.create({
      data: {
        accountId: account.id,
        instrumentId: instrument.id,
        orderId: orderIdToUse,
        entry: DealEntry.IN,
        dealType: DealType.BUY,
        volume: qty,
        price: entryPrice,
        commission: 0.5,
        swap: -0.1,
        profit: 0,
        createdAt: timeEntry,
        source: OrderSource.WEB,
        reason: DealReason.CLIENT,
        settlementStatus: SettlementStatus.SETTLED,
      }
    });

    await prisma.deal.create({
      data: {
        accountId: account.id,
        instrumentId: instrument.id,
        orderId: orderIdToUse,
        entry: DealEntry.OUT,
        dealType: DealType.SELL,
        volume: qty,
        price: exitPrice,
        commission: 0.5,
        swap: -0.1,
        profit: profit,
        createdAt: timeExit,
        source: OrderSource.WEB,
        reason: DealReason.CLIENT,
        settlementStatus: SettlementStatus.SETTLED,
      }
    });
    
    console.log(`Seeded Trade Cycle ${i+1}`);
  }

  console.log('Seed completed successfully.');
}

main()
  .catch(e => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
