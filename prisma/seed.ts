import { PrismaClient, Role, ActionType } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
    console.log('🌱 Starting database seed...');

    // Seed System Config
    await prisma.systemConfig.upsert({
        where: { key: 'SESSION_TIMEOUT_MINUTES' },
        update: {},
        create: {
            key: 'SESSION_TIMEOUT_MINUTES',
            value: '15',
            description: 'Access token expiration in minutes',
        },
    });

    await prisma.systemConfig.upsert({
        where: { key: 'REFRESH_TOKEN_DAYS' },
        update: {},
        create: {
            key: 'REFRESH_TOKEN_DAYS',
            value: '7',
            description: 'Refresh token expiration in days',
        },
    });

    // Seed Permissions
    const permissions = [
        // MAKER Permissions
        { role: 'MAKER', module: 'ANALYTICS', action: 'READ', isAllowed: true, description: 'View analytics for assigned clients' },
        { role: 'MAKER', module: 'ITR_GENERATION', action: 'CREATE', isAllowed: true, description: 'Generate ITR documents' },
        { role: 'MAKER', module: 'DOCUMENT', action: 'CREATE', isAllowed: true, description: 'Upload documents' },
        { role: 'MAKER', module: 'DOCUMENT', action: 'UPDATE', isAllowed: true, description: 'Edit 26AS, COI, ITR' },
        { role: 'MAKER', module: 'DOCUMENT', action: 'READ', isAllowed: true, description: 'View documents' },
        { role: 'MAKER', module: 'EMAIL', action: 'CREATE', isAllowed: false, description: 'Cannot send emails' },
        { role: 'MAKER', module: 'ITR_JSON', action: 'CREATE', isAllowed: false, description: 'Cannot upload ITR JSON' },
        { role: 'MAKER', module: 'APPROVAL', action: 'UPDATE', isAllowed: false, description: 'Cannot approve/reject' },
        { role: 'MAKER', module: 'RECONCILIATION', action: 'CREATE', isAllowed: true, description: 'Can create reconciliations' },
        { role: 'MAKER', module: 'RECONCILIATION', action: 'UPDATE', isAllowed: false, description: 'Cannot approve reconciliations' },
        { role: 'MAKER', module: 'FILING', action: 'CREATE', isAllowed: true, description: 'Can create filings' },
        { role: 'MAKER', module: 'FILING', action: 'READ', isAllowed: true, description: 'Can view assigned filings' },
        { role: 'MAKER', module: 'FILING', action: 'SUBMIT', isAllowed: true, description: 'Can submit filings for review' },

        // CHECKER Permissions
        { role: 'CHECKER', module: 'ANALYTICS', action: 'READ', isAllowed: true, description: 'View analytics for assigned makers' },
        { role: 'CHECKER', module: 'ITR_GENERATION', action: 'CREATE', isAllowed: false, description: 'Cannot generate ITR' },
        { role: 'CHECKER', module: 'DOCUMENT', action: 'CREATE', isAllowed: true, description: 'Upload documents' },
        { role: 'CHECKER', module: 'DOCUMENT', action: 'UPDATE', isAllowed: true, description: 'Edit all documents' },
        { role: 'CHECKER', module: 'DOCUMENT', action: 'READ', isAllowed: true, description: 'View documents' },
        { role: 'CHECKER', module: 'EMAIL', action: 'CREATE', isAllowed: true, description: 'Send COI, ITR, Ack emails' },
        { role: 'CHECKER', module: 'ITR_JSON', action: 'CREATE', isAllowed: false, description: 'Cannot upload ITR JSON' },
        { role: 'CHECKER', module: 'APPROVAL', action: 'UPDATE', isAllowed: true, description: 'Approve/reject documents' },
        { role: 'CHECKER', module: 'RECONCILIATION', action: 'UPDATE', isAllowed: true, description: 'Approve/reject reconciliations' },
        { role: 'CHECKER', module: 'RECONCILIATION_26AS', action: 'UPDATE', isAllowed: true, description: 'Review 26AS reconciliation' },
        { role: 'CHECKER', module: 'RECONCILIATION_AIS', action: 'UPDATE', isAllowed: true, description: 'Review AIS reconciliation' },
        { role: 'CHECKER', module: 'FILING', action: 'READ', isAllowed: true, description: 'Can view assigned filings' },
        { role: 'CHECKER', module: 'FILING', action: 'APPROVE', isAllowed: true, description: 'Can approve filings' },
        { role: 'CHECKER', module: 'FILING', action: 'REJECT', isAllowed: true, description: 'Can reject filings' },

        // TEAM_LEAD Permissions
        { role: 'TEAM_LEAD', module: 'ANALYTICS', action: 'READ', isAllowed: true, description: 'View analytics for entire team' },
        { role: 'TEAM_LEAD', module: 'ITR_GENERATION', action: 'CREATE', isAllowed: false, description: 'Cannot generate ITR' },
        { role: 'TEAM_LEAD', module: 'DOCUMENT', action: 'CREATE', isAllowed: true, description: 'Upload documents' },
        { role: 'TEAM_LEAD', module: 'DOCUMENT', action: 'UPDATE', isAllowed: true, description: 'Edit all documents' },
        { role: 'TEAM_LEAD', module: 'DOCUMENT', action: 'READ', isAllowed: true, description: 'View documents' },
        { role: 'TEAM_LEAD', module: 'EMAIL', action: 'CREATE', isAllowed: true, description: 'Send all emails to clients' },
        { role: 'TEAM_LEAD', module: 'ITR_JSON', action: 'CREATE', isAllowed: true, description: 'Upload ITR JSON (exclusive)' },
        { role: 'TEAM_LEAD', module: 'APPROVAL', action: 'UPDATE', isAllowed: true, description: 'Final approval authority' },
        { role: 'TEAM_LEAD', module: 'RECONCILIATION', action: 'UPDATE', isAllowed: true, description: 'Approve/reject reconciliations' },
        { role: 'TEAM_LEAD', module: 'RECONCILIATION_26AS', action: 'UPDATE', isAllowed: true, description: 'Review 26AS reconciliation' },
        { role: 'TEAM_LEAD', module: 'RECONCILIATION_AIS', action: 'UPDATE', isAllowed: true, description: 'Review AIS reconciliation' },
        { role: 'TEAM_LEAD', module: 'FILING', action: 'READ', isAllowed: true, description: 'Can view team filings' },
        { role: 'TEAM_LEAD', module: 'FILING', action: 'APPROVE', isAllowed: true, description: 'Can give final approval' },
        { role: 'TEAM_LEAD', module: 'FILING', action: 'REJECT', isAllowed: true, description: 'Can reject filings' },

        // SUPER_TL Permissions (All access)
        { role: 'SUPER_TL', module: 'ANALYTICS', action: 'READ', isAllowed: true, description: 'Global analytics view' },
        { role: 'SUPER_TL', module: 'ITR_GENERATION', action: 'CREATE', isAllowed: false, description: 'Cannot generate ITR' },
        { role: 'SUPER_TL', module: 'DOCUMENT', action: 'CREATE', isAllowed: true, description: 'Upload documents' },
        { role: 'SUPER_TL', module: 'DOCUMENT', action: 'UPDATE', isAllowed: true, description: 'Edit all documents' },
        { role: 'SUPER_TL', module: 'DOCUMENT', action: 'READ', isAllowed: true, description: 'View documents' },
        { role: 'SUPER_TL', module: 'EMAIL', action: 'CREATE', isAllowed: true, description: 'Send all emails' },
        { role: 'SUPER_TL', module: 'ITR_JSON', action: 'CREATE', isAllowed: true, description: 'Upload ITR JSON' },
        { role: 'SUPER_TL', module: 'APPROVAL', action: 'UPDATE', isAllowed: true, description: 'Override any approval' },
        { role: 'SUPER_TL', module: 'GLOBAL_VIEW', action: 'READ', isAllowed: true, description: 'Access all clients/teams' },
        { role: 'SUPER_TL', module: 'RECONCILIATION', action: 'UPDATE', isAllowed: true, description: 'Approve/reject reconciliations' },
        { role: 'SUPER_TL', module: 'USER_MANAGEMENT', action: 'CREATE', isAllowed: true, description: 'Create users' },
        { role: 'SUPER_TL', module: 'USER_MANAGEMENT', action: 'UPDATE', isAllowed: true, description: 'Manage users' },
        { role: 'SUPER_TL', module: 'FILING', action: 'READ', isAllowed: true, description: 'Can view all filings' },
        { role: 'SUPER_TL', module: 'FILING', action: 'APPROVE', isAllowed: true, description: 'Can approve any filing' },
        { role: 'SUPER_TL', module: 'FILING', action: 'REJECT', isAllowed: true, description: 'Can reject any filing' },

        // PARTNER Permissions (Read-only global view)
        { role: 'PARTNER', module: 'ANALYTICS', action: 'READ', isAllowed: true, description: 'Global analytics view' },
        { role: 'PARTNER', module: 'GLOBAL_VIEW', action: 'READ', isAllowed: true, description: 'View all filings (read-only)' },
        { role: 'PARTNER', module: 'DOCUMENT', action: 'READ', isAllowed: true, description: 'View documents' },
        { role: 'PARTNER', module: 'DOCUMENT', action: 'UPDATE', isAllowed: false, description: 'Cannot edit documents' },
        { role: 'PARTNER', module: 'EMAIL', action: 'CREATE', isAllowed: false, description: 'Cannot send emails (CC only)' },
        { role: 'PARTNER', module: 'APPROVAL', action: 'UPDATE', isAllowed: false, description: 'Cannot approve/reject' },
        { role: 'PARTNER', module: 'FILING', action: 'READ', isAllowed: true, description: 'Can view all filings' },
    ];

    for (const perm of permissions) {
        await prisma.permission.upsert({
            where: {
                role_module_action: {
                    role: perm.role as Role,
                    module: perm.module,
                    action: perm.action as ActionType,
                },
            },
            update: {
                isAllowed: perm.isAllowed,
                description: perm.description,
            },
            create: {
                role: perm.role as Role,
                module: perm.module,
                action: perm.action as ActionType,
                isAllowed: perm.isAllowed,
                description: perm.description,
            },
        });
    }

    console.log('✅ Permissions seeded');

    // Seed Test Users
    const hashedPassword = await bcrypt.hash('Test@1234', 12);

    const superTL = await prisma.user.upsert({
        where: { email: 'super.tl@company.com' },
        update: {},
        create: {
            email: 'super.tl@company.com',
            passwordHash: hashedPassword,
            firstName: 'Super',
            lastName: 'Admin',
            role: 'SUPER_TL',
            isActive: true,
        },
    });

    await prisma.user.upsert({
        where: { email: 'partner@company.com' },
        update: {},
        create: {
            email: 'partner@company.com',
            passwordHash: hashedPassword,
            firstName: 'John',
            lastName: 'Partner',
            role: 'PARTNER',
            isActive: true,
        },
    });

    const teamLead = await prisma.user.upsert({
        where: { email: 'tl@company.com' },
        update: {},
        create: {
            email: 'tl@company.com',
            passwordHash: hashedPassword,
            firstName: 'Team',
            lastName: 'Lead',
            role: 'TEAM_LEAD',
            isActive: true,
        },
    });

    const checker = await prisma.user.upsert({
        where: { email: 'checker@company.com' },
        update: {},
        create: {
            email: 'checker@company.com',
            passwordHash: hashedPassword,
            firstName: 'Jane',
            lastName: 'Checker',
            role: 'CHECKER',
            isActive: true,
        },
    });

    const maker = await prisma.user.upsert({
        where: { email: 'maker@company.com' },
        update: {},
        create: {
            email: 'maker@company.com',
            passwordHash: hashedPassword,
            firstName: 'Bob',
            lastName: 'Maker',
            role: 'MAKER',
            isActive: true,
        },
    });

    console.log('✅ Test users seeded');

    // Seed Test Team
    const team = await prisma.team.upsert({
        where: { id: 'default-team-id' },
        update: {},
        create: {
            id: 'default-team-id',
            name: 'Team Alpha',
            teamLeadId: teamLead.id,
            description: 'Primary tax filing team',
            isActive: true,
        },
    });

    // Team Assignments
    await prisma.teamAssignment.upsert({
        where: { teamId_userId: { teamId: team.id, userId: checker.id } },
        update: {},
        create: {
            teamId: team.id,
            userId: checker.id,
            role: 'CHECKER',
            assignedBy: superTL.id,
        },
    });

    await prisma.teamAssignment.upsert({
        where: { teamId_userId: { teamId: team.id, userId: maker.id } },
        update: {},
        create: {
            teamId: team.id,
            userId: maker.id,
            role: 'MAKER',
            assignedBy: superTL.id,
        },
    });

    console.log('✅ Team structure seeded');

    // Seed Test Clients
    const client1 = await prisma.client.upsert({
        where: { pan: 'ABCDE1234F' },
        update: {},
        create: {
            name: 'Acme Corporation',
            pan: 'ABCDE1234F',
            email: 'contact@acme.com',
            phone: '+91-9876543210',
            riskLevel: 'HIGH_RISK',
            isActive: true,
        },
    });

    const client2 = await prisma.client.upsert({
        where: { pan: 'FGHIJ5678K' },
        update: {},
        create: {
            name: 'Tech Innovations Ltd',
            pan: 'FGHIJ5678K',
            email: 'contact@techinnovations.com',
            phone: '+91-9876543211',
            riskLevel: 'MARQUEE',
            isActive: true,
        },
    });

    console.log('✅ Test clients seeded');

    // Client Assignments
    await prisma.clientAssignment.upsert({
        where: {
            clientId_userId_role: {
                clientId: client1.id,
                userId: maker.id,
                role: 'MAKER'
            }
        },
        update: {},
        create: {
            clientId: client1.id,
            userId: maker.id,
            role: 'MAKER',
            assignedBy: superTL.id,
            isActive: true,
        },
    });

    await prisma.clientAssignment.upsert({
        where: {
            clientId_userId_role: {
                clientId: client1.id,
                userId: checker.id,
                role: 'CHECKER'
            }
        },
        update: {},
        create: {
            clientId: client1.id,
            userId: checker.id,
            role: 'CHECKER',
            assignedBy: superTL.id,
            isActive: true,
        },
    });

    await prisma.clientAssignment.upsert({
        where: {
            clientId_userId_role: {
                clientId: client1.id,
                userId: teamLead.id,
                role: 'TEAM_LEAD'
            }
        },
        update: {},
        create: {
            clientId: client1.id,
            userId: teamLead.id,
            role: 'TEAM_LEAD',
            assignedBy: superTL.id,
            isActive: true,
        },
    });

    // Assign client2 to maker as well for testing
    await prisma.clientAssignment.upsert({
        where: {
            clientId_userId_role: {
                clientId: client2.id,
                userId: maker.id,
                role: 'MAKER'
            }
        },
        update: {},
        create: {
            clientId: client2.id,
            userId: maker.id,
            role: 'MAKER',
            assignedBy: superTL.id,
            isActive: true,
        },
    });

    console.log('✅ Client assignments seeded');

    console.log('\n🎉 Database seeding completed successfully!\n');
    console.log('📝 Test Accounts:');
    console.log('   Super TL: super.tl@company.com / Test@1234');
    console.log('   Partner:  partner@company.com / Test@1234');
    console.log('   TL:       tl@company.com / Test@1234');
    console.log('   Checker:  checker@company.com / Test@1234');
    console.log('   Maker:    maker@company.com / Test@1234\n');
}

main()
    .catch((e) => {
        console.error('❌ Seeding failed:', e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
