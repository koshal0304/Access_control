import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

/**
 * Seed test users, teams, and clients for development
 */
async function seedTestData() {
    console.log('🌱 Seeding test data...\n');

    const defaultPassword = await bcrypt.hash('Test@1234', 12);

    // Create test users
    const users = [
        {
            email: 'super.tl@company.com',
            firstName: 'Super',
            lastName: 'TL',
            role: 'SUPER_TL' as const,
        },
        {
            email: 'partner@company.com',
            firstName: 'Partner',
            lastName: 'One',
            role: 'PARTNER' as const,
        },
        {
            email: 'tl@company.com',
            firstName: 'Team',
            lastName: 'Lead',
            role: 'TEAM_LEAD' as const,
        },
        {
            email: 'checker@company.com',
            firstName: 'Checker',
            lastName: 'One',
            role: 'CHECKER' as const,
        },
        {
            email: 'maker@company.com',
            firstName: 'Maker',
            lastName: 'One',
            role: 'MAKER' as const,
        },
        {
            email: 'maker2@company.com',
            firstName: 'Maker',
            lastName: 'Two',
            role: 'MAKER' as const,
        },
    ];

    const createdUsers: Record<string, string> = {};

    for (const userData of users) {
        const user = await prisma.user.upsert({
            where: { email: userData.email },
            update: {},
            create: {
                ...userData,
                passwordHash: defaultPassword,
                isActive: true,
            },
        });
        createdUsers[userData.email] = user.id;
        console.log(`✅ Created user: ${userData.email} (${userData.role})`);
    }

    // Create test team
    let team = await prisma.team.findFirst({
        where: { name: 'Alpha Team' },
    });

    if (!team) {
        team = await prisma.team.create({
            data: {
                name: 'Alpha Team',
                teamLeadId: createdUsers['tl@company.com'],
                isActive: true,
            },
        });
        console.log(`\n✅ Created team: ${team.name}`);
    } else {
        console.log(`\nℹ️ Team already exists: ${team.name}`);
    }

    // Assign team members
    await prisma.teamAssignment.upsert({
        where: { teamId_userId: { teamId: team.id, userId: createdUsers['checker@company.com'] } },
        update: {},
        create: {
            teamId: team.id,
            userId: createdUsers['checker@company.com'],
            role: 'CHECKER'
        },
    });
    await prisma.teamAssignment.upsert({
        where: { teamId_userId: { teamId: team.id, userId: createdUsers['maker@company.com'] } },
        update: {},
        create: {
            teamId: team.id,
            userId: createdUsers['maker@company.com'],
            role: 'MAKER'
        },
    });
    await prisma.teamAssignment.upsert({
        where: { teamId_userId: { teamId: team.id, userId: createdUsers['maker2@company.com'] } },
        update: {},
        create: {
            teamId: team.id,
            userId: createdUsers['maker2@company.com'],
            role: 'MAKER'
        },
    });
    console.log('✅ Assigned team members');

    // Create test clients
    const clients = [
        { name: 'Acme Corp', pan: 'AAAAA1111A', email: 'acme@example.com', riskLevel: 'NORMAL' as const },
        { name: 'Beta Inc', pan: 'BBBBB2222B', email: 'beta@example.com', riskLevel: 'HIGH_RISK' as const },
        { name: 'Gamma Ltd', pan: 'CCCCC3333C', email: 'gamma@example.com', riskLevel: 'MARQUEE' as const },
    ];

    const createdClients: Record<string, string> = {};

    console.log('\nCreating clients...');
    for (const clientData of clients) {
        const client = await prisma.client.upsert({
            where: { pan: clientData.pan },
            update: {},
            create: {
                ...clientData,
                isActive: true,
            },
        });
        createdClients[clientData.name] = client.id;
        console.log(`✅ Created client: ${clientData.name} (${clientData.riskLevel})`);
    }

    // Assign clients to users
    console.log('\nAssigning clients...');
    for (const [clientName, clientId] of Object.entries(createdClients)) {
        // Assign Maker
        await prisma.clientAssignment.upsert({
            where: {
                clientId_userId_role: {
                    clientId,
                    userId: createdUsers['maker@company.com'],
                    role: 'MAKER',
                },
            },
            update: {},
            create: {
                clientId,
                userId: createdUsers['maker@company.com'],
                role: 'MAKER',
                assignedBy: createdUsers['super.tl@company.com'],
                isActive: true,
            },
        });

        // Assign Checker
        await prisma.clientAssignment.upsert({
            where: {
                clientId_userId_role: {
                    clientId,
                    userId: createdUsers['checker@company.com'],
                    role: 'CHECKER',
                },
            },
            update: {},
            create: {
                clientId,
                userId: createdUsers['checker@company.com'],
                role: 'CHECKER',
                assignedBy: createdUsers['super.tl@company.com'],
                isActive: true,
            },
        });

        console.log(`✅ Assigned ${clientName} to maker and checker`);
    }

    console.log('\n🎉 Test data seeding complete!\n');
    console.log('Test accounts (password: Test@1234):');
    users.forEach((u) => console.log(`  - ${u.email} (${u.role})`));
}

seedTestData()
    .then(async () => {
        await prisma.$disconnect();
    })
    .catch(async (e) => {
        console.error('Error seeding test data:', e);
        await prisma.$disconnect();
        process.exit(1);
    });
