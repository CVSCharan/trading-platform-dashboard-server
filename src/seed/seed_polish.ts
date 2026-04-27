import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { faker } from '@faker-js/faker';

const prisma = new PrismaClient();

async function seedSecurity(users: any[]) {
    console.log("Seeding Audit Logs & Sessions...");
    const sessions = [];
    const auditLogs = [];
    const vendorId = users[0].vendorId;

    for (const user of users) {
        // 3 recent sessions per user
        for (let i = 0; i < 3; i++) {
            sessions.push({
                userId: user.id,
                token: faker.string.uuid(),
                refreshToken: faker.string.uuid(),
                ipAddress: faker.internet.ip(),
                userAgent: faker.internet.userAgent(),
                deviceType: faker.helpers.arrayElement(['MOBILE', 'DESKTOP', 'TABLET']),
                expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * 30),
                createdAt: faker.date.recent({ days: 30 }),
            });
        }

        // 2 audit logs per user
        auditLogs.push({
            vendorId: vendorId,
            actorType: 'USER',
            actorId: user.id,
            action: 'LOGIN',
            entity: 'User',
            entityId: user.id,
            metadata: { ip: faker.internet.ip() },
            createdAt: faker.date.recent({ days: 30 }),
        });
        auditLogs.push({
            vendorId: vendorId,
            actorType: 'USER',
            actorId: user.id,
            action: 'PROFILE_UPDATE',
            entity: 'UserProfile',
            entityId: user.id,
            metadata: { field: 'city' },
            createdAt: faker.date.recent({ days: 15 }),
        });
    }

    await prisma.session.createMany({ data: sessions, skipDuplicates: true });
    await prisma.auditLog.createMany({ data: auditLogs });
}

async function seedSupport(users: any[], staff: any[]) {
    console.log("Seeding Support Tickets & Notifications...");
    const tickets = [];
    const notifications = [];

    // Create 50 tickets across 20 random users
    const sampleUsers = faker.helpers.arrayElements(users, 20);
    for (let i = 0; i < 50; i++) {
        const user = faker.helpers.arrayElement(sampleUsers);
        const assignedStaff = faker.helpers.arrayElement(staff);
        tickets.push({
            userId: user.id,
            staffId: assignedStaff.id,
            subject: faker.helpers.arrayElement(['Withdrawal Delay', 'KYC Verification', 'Login Issue', 'Margin Query']),
            description: faker.lorem.paragraph(),
            status: faker.helpers.arrayElement(['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED']) as any,
            priority: faker.helpers.arrayElement(['LOW', 'NORMAL', 'HIGH', 'URGENT']) as any,
            createdAt: faker.date.recent({ days: 60 }),
        });
    }

    // 5 notifications per sample user
    for (const user of sampleUsers) {
        for (let j = 0; j < 5; j++) {
            notifications.push({
                userId: user.id,
                notificationType: faker.helpers.arrayElement(['ORDER_UPDATE', 'TRADE_EXECUTED', 'SYSTEM_ALERT']) as any,
                title: faker.lorem.sentence(),
                message: faker.lorem.paragraph(1),
                isRead: faker.datatype.boolean(),
                priority: faker.helpers.arrayElement(['LOW', 'NORMAL', 'HIGH']) as any,
                createdAt: faker.date.recent({ days: 10 }),
            });
        }
    }

    await prisma.supportTicket.createMany({ data: tickets });
    await prisma.notification.createMany({ data: notifications });
}

async function seedTraderPsychology(users: any[]) {
    console.log("Seeding Trade Journals...");
    const journals = [];
    
    // Pick 10 users to have journals
    const sampleUsers = faker.helpers.arrayElements(users, 10);
    for (const user of sampleUsers) {
        // Find their deals/orders if any (we know they have them from previous seeding)
        // For simplicity in a bulk script, we just attribute to the user directly
        for (let i = 0; i < 5; i++) {
            journals.push({
                userId: user.id,
                date: faker.date.recent({ days: 30 }),
                notes: faker.lorem.paragraph(),
                tags: faker.helpers.arrayElements(['Breakout', 'Reversal', 'Scalp', 'News'], 2),
                strategy: faker.helpers.arrayElement(['EMA Crossover', 'RSI Oversold', 'Price Action']),
                emotionalState: faker.helpers.arrayElement(['CALM', 'ANXIOUS', 'GREEDY', 'FEARFUL']),
                learnings: faker.lorem.sentence(),
            });
        }
    }
    await prisma.tradeJournal.createMany({ data: journals });
}

async function main() {
    const users = await prisma.user.findMany();
    const staff = await prisma.staff.findMany();

    if (!users.length || !staff.length) {
        console.error("Missing users or staff. Seed structural data first.");
        return;
    }

    await seedSecurity(users);
    await seedSupport(users, staff);
    await seedTraderPsychology(users);

    console.log("Final Polish seeding complete!");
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
