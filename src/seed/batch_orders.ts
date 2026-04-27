import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { faker } from '@faker-js/faker';

const prisma = new PrismaClient();
const TARGET = 100000;
const CHUNK_SIZE = 5000;
const ITERATIONS = TARGET / CHUNK_SIZE;

async function execute() {
    const instruments = await prisma.instrument.findMany({ select: { id: true } });
    const accounts = await prisma.tradingAccount.findMany({ select: { id: true } });
    
    if (!instruments.length || !accounts.length) {
        console.error("Missing accounts/instruments.");
        return;
    }

    console.log(`Generating ${TARGET} Orders and Deals using native Prisma batches...`);

    let totalOrders = 0;
    
    for (let i = 0; i < ITERATIONS; i++) {
        console.log(`Chunk ${i+1}/${ITERATIONS}`);
        const ordersData = [];
        
        for (let j = 0; j < CHUNK_SIZE; j++) {
            const date = new Date(Date.now() - Math.random() * 2 * 365 * 24 * 60 * 60 * 1000);
            const price = faker.number.float({ min: 1, max: 2000, fractionDigits: 4 });
            const qty = faker.number.float({ min: 0.01, max: 10, fractionDigits: 2 });
            
            ordersData.push({
                accountId: faker.helpers.arrayElement(accounts).id,
                instrumentId: faker.helpers.arrayElement(instruments).id,
                orderType: 'BUY' as any,
                validity: 'DAY' as any,
                fillPolicy: 'RETURN' as any,
                source: 'WEB' as any,
                quantity: qty,
                price: price,
                filledQuantity: qty,
                pendingQuantity: 0,
                cancelledQuantity: 0,
                averagePrice: price,
                status: 'FILLED' as any,
                reason: 'CLIENT' as any,
                createdAt: date,
                updatedAt: date
            });
        }
        
        // Ensure createManyAndReturn exists (requires PostgreSQL + Prisma 5.21+)
        // If not, we do createMany. But we need relations.
        // Actually, Deal has optional Position. Deal requires an existing Order ID.
        // So we MUST use createManyAndReturn to map deals to orders.
        const insertedOrders = await (prisma.order as any).createManyAndReturn({ data: ordersData, skipDuplicates: true });
        totalOrders += insertedOrders.length;
        
        const dealsData = insertedOrders.map((order: any) => ({
             accountId: order.accountId,
             orderId: order.id,
             instrumentId: order.instrumentId,
             entry: 'IN' as any,
             dealType: 'BUY' as any,
             volume: order.quantity,
             price: order.price,
             commission: 0,
             swap: 0,
             profit: faker.number.float({ min: -500, max: 500, fractionDigits: 2 }),
             reason: 'CLIENT' as any,
             source: 'WEB' as any,
             createdAt: order.createdAt
        }));
        
        await prisma.deal.createMany({ data: dealsData, skipDuplicates: true });
    }
    
    console.log(`Successfully completed!`);
}

execute().then(() => prisma.$disconnect()).catch(e => console.error(e));
