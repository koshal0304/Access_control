import { PrismaClient, ActionType } from '@prisma/client';

const prisma = new PrismaClient();

/**
 * Seed the permissions matrix
 */
async function seedPermissions() {
    console.log('🔐 Seeding permissions...\n');

    // Define permissions matrix: [module, action, roles]
    const permissionsMatrix: [string, ActionType, string[]][] = [
        // Analytics
        ['ANALYTICS', 'READ', ['MAKER', 'CHECKER', 'TEAM_LEAD', 'SUPER_TL', 'PARTNER']],

        // ITR Generation
        ['ITR', 'READ', ['MAKER', 'CHECKER', 'TEAM_LEAD', 'SUPER_TL', 'PARTNER']],
        ['ITR', 'CREATE', ['MAKER']],

        // ITR JSON Upload
        ['ITR_JSON', 'READ', ['TEAM_LEAD', 'SUPER_TL', 'PARTNER']],
        ['ITR_JSON', 'CREATE', ['TEAM_LEAD', 'SUPER_TL']],

        // Documents
        ['DOCUMENT', 'READ', ['MAKER', 'CHECKER', 'TEAM_LEAD', 'SUPER_TL', 'PARTNER']],
        ['DOCUMENT', 'CREATE', ['MAKER', 'CHECKER', 'TEAM_LEAD', 'SUPER_TL']],
        ['DOCUMENT', 'DELETE', ['MAKER', 'TEAM_LEAD', 'SUPER_TL']],

        // Email (Only TL/SUPER_TL can send final client communication per Tripod System)
        ['EMAIL', 'READ', ['TEAM_LEAD', 'SUPER_TL', 'PARTNER']],
        ['EMAIL', 'CREATE', ['TEAM_LEAD', 'SUPER_TL']],

        // Reconciliation
        ['RECONCILIATION', 'READ', ['MAKER', 'CHECKER', 'TEAM_LEAD', 'SUPER_TL', 'PARTNER']],
        ['RECONCILIATION', 'CREATE', ['MAKER']],
        ['RECONCILIATION', 'UPDATE', ['CHECKER', 'TEAM_LEAD', 'SUPER_TL']],

        // Filing
        ['FILING', 'READ', ['MAKER', 'CHECKER', 'TEAM_LEAD', 'SUPER_TL', 'PARTNER']],
        ['FILING', 'CREATE', ['MAKER', 'TEAM_LEAD', 'SUPER_TL']],
        ['FILING', 'UPDATE', ['MAKER', 'CHECKER', 'TEAM_LEAD', 'SUPER_TL']],
        ['FILING', 'SUBMIT', ['MAKER']],
        ['FILING', 'APPROVE', ['CHECKER', 'TEAM_LEAD', 'SUPER_TL']],
        ['FILING', 'REJECT', ['CHECKER', 'TEAM_LEAD', 'SUPER_TL']],

        // Approval
        ['APPROVAL', 'READ', ['CHECKER', 'TEAM_LEAD', 'SUPER_TL', 'PARTNER']],
        ['APPROVAL', 'UPDATE', ['CHECKER', 'TEAM_LEAD', 'SUPER_TL']],

        // User Management
        ['USER', 'READ', ['TEAM_LEAD', 'SUPER_TL', 'PARTNER']],
        ['USER', 'CREATE', ['SUPER_TL']],
        ['USER', 'UPDATE', ['SUPER_TL']],
        ['USER', 'DELETE', ['SUPER_TL']],

        // Team Management
        ['TEAM', 'READ', ['TEAM_LEAD', 'SUPER_TL', 'PARTNER']],
        ['TEAM', 'CREATE', ['SUPER_TL']],
        ['TEAM', 'UPDATE', ['SUPER_TL']],

        // Client Management
        ['CLIENT', 'READ', ['MAKER', 'CHECKER', 'TEAM_LEAD', 'SUPER_TL', 'PARTNER']],
        ['CLIENT', 'CREATE', ['TEAM_LEAD', 'SUPER_TL']],
        ['CLIENT', 'UPDATE', ['TEAM_LEAD', 'SUPER_TL']],
    ];

    const roles = ['MAKER', 'CHECKER', 'TEAM_LEAD', 'SUPER_TL', 'PARTNER'] as const;

    let created = 0;
    let updated = 0;

    for (const [module, action, allowedRoles] of permissionsMatrix) {
        for (const role of roles) {
            const isAllowed = allowedRoles.includes(role);

            await prisma.permission.upsert({
                where: {
                    role_module_action: {
                        role: role as any,
                        module,
                        action,
                    },
                },
                update: {
                    isAllowed,
                    description: `${role} ${isAllowed ? 'can' : 'cannot'} ${action} ${module}`,
                },
                create: {
                    role: role as any,
                    module,
                    action,
                    isAllowed,
                    description: `${role} ${isAllowed ? 'can' : 'cannot'} ${action} ${module}`,
                },
            });

            if (isAllowed) created++;
            else updated++;
        }
    }

    console.log(`✅ Created/updated ${created} allowed permissions`);
    console.log(`✅ Created/updated ${updated} denied permissions`);
    console.log('\nPermissions seeding complete!\n');
}

seedPermissions()
    .then(async () => {
        await prisma.$disconnect();
    })
    .catch(async (e) => {
        console.error('Error seeding permissions:', e);
        await prisma.$disconnect();
        process.exit(1);
    });
