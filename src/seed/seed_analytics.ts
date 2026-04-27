import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { faker } from '@faker-js/faker';

const prisma = new PrismaClient();

async function seedUserIntelligence(users: any[]) {
    console.log("Seeding User Profiles & KYC...");
    const profiles = users.map(user => ({
        userId: user.id,
        city: faker.location.city(),
        state: faker.location.state(),
        country: 'India',
        occupation: faker.helpers.arrayElement(['BUSINESS', 'PROFESSIONAL', 'PRIVATE_SECTOR', 'OTHERS']) as any,
        annualIncome: faker.helpers.arrayElement(['< 5L', '5-10L', '10-25L', '> 25L']),
        tradingExperience: faker.helpers.arrayElement(['None', '1-2 years', '3-5 years', '5+ years']),
        riskProfile: faker.helpers.arrayElement(['LOW', 'MODERATE', 'HIGH']) as any,
        createdAt: user.createdAt,
    }));

    await prisma.userProfile.createMany({ data: profiles, skipDuplicates: true });

    const kycDocs = users.map(user => ({
        userId: user.id,
        type: faker.helpers.arrayElement(['IDENTITY_PROOF', 'ADDRESS_PROOF']) as any,
        documentNumber: faker.string.alphanumeric(10).toUpperCase(),
        status: faker.helpers.arrayElement(['APPROVED', 'PENDING', 'REJECTED']) as any,
        createdAt: user.createdAt,
    }));
    await prisma.kycDocument.createMany({ data: kycDocs, skipDuplicates: true });
}

async function seedFinancials(accounts: any[]) {
    console.log("Seeding Fund transactions & Daily PnL...");
    const fundTransactions = [];
    const dailyPnLs = [];

    for (const acc of accounts) {
        // Initial Deposit
        fundTransactions.push({
            userId: acc.userId,
            accountId: acc.id,
            transactionType: 'DEPOSIT' as any,
            amount: faker.number.float({ min: 10000, max: 100000, fractionDigits: 2 }),
            status: 'COMPLETED' as any,
            paymentMode: faker.helpers.arrayElement(['NET_BANKING', 'UPI', 'WIRE']) as any,
            createdAt: new Date(acc.createdAt.getTime() + 1000 * 60 * 60), // 1 hour after acc creation
        });

        // 5 random daily P&L entries for the last week
        for (let i = 0; i < 5; i++) {
            const date = new Date();
            date.setDate(date.getDate() - i - 1);
            date.setHours(0,0,0,0);
            
            const pnl = faker.number.float({ min: -500, max: 1000, fractionDigits: 2 });
            dailyPnLs.push({
                accountId: acc.id,
                date: date,
                realizedPnl: pnl,
                unrealizedPnl: faker.number.float({ min: -100, max: 200, fractionDigits: 2 }),
                totalPnl: pnl,
                balance: Number(acc.balance) + pnl,
                equity: Number(acc.equity) + pnl,
            });
        }
    }

    await prisma.fundTransaction.createMany({ data: fundTransactions });
    await prisma.dailyPnL.createMany({ data: dailyPnLs, skipDuplicates: true });
}

async function seedPerformanceSnapshots(accounts: any[]) {
    console.log("Seeding Account Metric Snapshots...");
    const snapshots = [];
    for (const acc of accounts) {
        // Daily snapshots for the last 10 days
        for (let i = 0; i < 10; i++) {
            const date = new Date();
            date.setDate(date.getDate() - i);
            snapshots.push({
                accountId: acc.id,
                balance: acc.balance,
                credit: acc.credit,
                equity: acc.equity,
                usedMargin: acc.usedMargin,
                freeMargin: acc.freeMargin,
                marginLevel: acc.marginLevel,
                capturedAt: date,
            });
        }
    }
    await prisma.accountMetricSnapshot.createMany({ data: snapshots, skipDuplicates: true });
}

async function seedSystemHealth() {
    console.log("Seeding Server Health & Capacity...");
    const servers = await prisma.server.findMany();
    const healthLogs = [];
    const capacityLogs = [];

    for (const s of servers) {
        healthLogs.push({
            serverId: s.id,
            healthStatus: 'HEALTHY' as any,
            heartbeatLatencyMs: faker.number.float({ min: 1, max: 50, fractionDigits: 2 }),
            packetLossPercent: 0,
            lastChecked: new Date(),
        });
        capacityLogs.push({
            serverId: s.id,
            activeConnections: faker.number.int({ min: 10, max: 500 }),
            cpuUsage: faker.number.float({ min: 5, max: 40, fractionDigits: 2 }),
            memoryUsage: faker.number.float({ min: 20, max: 60, fractionDigits: 2 }),
            lastHeartbeat: new Date(),
        });
    }

    // Since these are @unique 1:1 in the current schema for capacity/health, 
    // we use update/upsert logic or just delete and replace if they exist.
    // For simplicity, we just seed if they don't exist.
    for (const h of healthLogs) {
        await prisma.serverHealth.upsert({
            where: { serverId: h.serverId },
            update: h,
            create: h
        });
    }
    for (const c of capacityLogs) {
        await prisma.serverCapacity.upsert({
            where: { serverId: c.serverId },
            update: c,
            create: c
        });
    }
}

async function main() {
    const users = await prisma.user.findMany();
    const accounts = await prisma.tradingAccount.findMany();

    await seedUserIntelligence(users);
    await seedFinancials(accounts);
    await seedPerformanceSnapshots(accounts);
    await seedSystemHealth();

    console.log("Analytics seeding complete!");
}

main()
    .then(async () => {
        await prisma.$disconnect();
    })
    .catch(async (e) => {
        console.error(e);
        await prisma.$disconnect();
        process.exit(1);
    });
