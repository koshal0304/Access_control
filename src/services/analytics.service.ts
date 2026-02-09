import { Role, FilingStatus } from '@prisma/client';
import prisma from '../config/database.config';
import { getAccessibleClientIds } from '../middleware/dataIsolation.middleware';

export class AnalyticsService {
    /**
     * Get work analytics (filing status breakdown)
     */
    async getWorkAnalytics(
        userId: string,
        role: Role,
        options?: {
            assessmentYear?: string;
            clientId?: string;
        }
    ) {
        const accessibleClientIds = await getAccessibleClientIds(userId, role);

        const where: any = {
            clientId: { in: accessibleClientIds },
        };

        if (options?.assessmentYear) {
            where.assessmentYear = options.assessmentYear;
        }

        if (options?.clientId && accessibleClientIds.includes(options.clientId)) {
            where.clientId = options.clientId;
        }

        // Get filing counts by status
        const statusCounts = await prisma.filing.groupBy({
            by: ['status'],
            where,
            _count: {
                id: true,
            },
        });

        // Get total filings
        const total = await prisma.filing.count({ where });

        // Get completed filings
        const completed = await prisma.filing.count({
            where: {
                ...where,
                status: { in: ['TL_APPROVED', 'COMPLETED'] },
            },
        });

        // Get filings by risk level
        const riskLevelCounts = await prisma.filing.groupBy({
            by: ['clientId'],
            where,
            _count: {
                id: true,
            },
        });

        // Get client risk levels
        const clientRiskLevels = await prisma.client.findMany({
            where: { id: { in: accessibleClientIds } },
            select: { id: true, riskLevel: true },
        });

        const riskLevelMap = new Map(
            clientRiskLevels.map((c) => [c.id, c.riskLevel])
        );

        const byRiskLevel: Record<string, number> = {
            NORMAL: 0,
            HIGH_RISK: 0,
            MARQUEE: 0,
        };

        riskLevelCounts.forEach((item) => {
            const riskLevel = riskLevelMap.get(item.clientId);
            if (riskLevel) {
                byRiskLevel[riskLevel] += item._count.id;
            }
        });

        return {
            total,
            completed,
            completionRate: total > 0 ? ((completed / total) * 100).toFixed(2) : 0,
            byStatus: statusCounts.reduce(
                (acc, item) => {
                    acc[item.status] = item._count.id;
                    return acc;
                },
                {} as Record<FilingStatus, number>
            ),
            byRiskLevel,
        };
    }

    /**
     * Get tracker analytics (personnel allocation)
     */
    async getTrackerAnalytics(
        userId: string,
        role: Role,
        options?: {
            teamId?: string;
        }
    ) {
        // For TL, get team members' allocation
        // For SUPER_TL/PARTNER, can view all teams

        let teamIds: string[] = [];

        if (role === 'TEAM_LEAD') {
            // Get teams led by this user
            const teams = await prisma.team.findMany({
                where: { teamLeadId: userId, isActive: true },
                select: { id: true },
            });
            teamIds = teams.map((t) => t.id);
        } else if (role === 'SUPER_TL' || role === 'PARTNER') {
            // Can view all teams or specific team
            if (options?.teamId) {
                teamIds = [options.teamId];
            } else {
                const teams = await prisma.team.findMany({
                    where: { isActive: true },
                    select: { id: true },
                });
                teamIds = teams.map((t) => t.id);
            }
        }

        // Get team member assignments
        const teamAssignments = await prisma.teamAssignment.findMany({
            where: { teamId: { in: teamIds } },
            include: {
                user: {
                    select: {
                        id: true,
                        email: true,
                        firstName: true,
                        lastName: true,
                        role: true,
                    },
                },
                team: {
                    select: {
                        id: true,
                        name: true,
                    },
                },
            },
        });

        // Get client assignments for each team member
        const userIds = teamAssignments.map((ta) => ta.userId);

        const clientAssignments = await prisma.clientAssignment.groupBy({
            by: ['userId'],
            where: {
                userId: { in: userIds },
                isActive: true,
            },
            _count: {
                clientId: true,
            },
        });

        const clientCountMap = new Map(
            clientAssignments.map((ca) => [ca.userId, ca._count.clientId])
        );

        // Get pending filings for each team member
        const pendingFilings = await prisma.filing.groupBy({
            by: ['makerId'],
            where: {
                makerId: { in: userIds },
                status: { in: ['DRAFT', 'CHECKER_REJECTED', 'TL_REJECTED'] },
            },
            _count: {
                id: true,
            },
        });

        const pendingMap = new Map(
            pendingFilings.map((pf) => [pf.makerId, pf._count.id])
        );

        // Build personnel allocation data
        const personnel = teamAssignments.map((ta) => ({
            user: ta.user,
            team: ta.team,
            assignedClients: clientCountMap.get(ta.userId) || 0,
            pendingFilings: pendingMap.get(ta.userId) || 0,
        }));

        return {
            totalPersonnel: personnel.length,
            byRole: {
                MAKER: personnel.filter((p) => p.user.role === 'MAKER').length,
                CHECKER: personnel.filter((p) => p.user.role === 'CHECKER').length,
                TEAM_LEAD: personnel.filter((p) => p.user.role === 'TEAM_LEAD').length,
            },
            personnel,
        };
    }

    /**
     * Get dashboard summary
     */
    async getDashboardSummary(userId: string, role: Role) {
        const accessibleClientIds = await getAccessibleClientIds(userId, role);

        const now = new Date();
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

        // Get various counts
        const [
            totalClients,
            totalFilings,
            completedFilings,
            pendingFilings,
            thisMonthFilings,
        ] = await Promise.all([
            prisma.client.count({
                where: { id: { in: accessibleClientIds }, isActive: true },
            }),
            prisma.filing.count({
                where: { clientId: { in: accessibleClientIds } },
            }),
            prisma.filing.count({
                where: {
                    clientId: { in: accessibleClientIds },
                    status: { in: ['TL_APPROVED', 'COMPLETED'] },
                },
            }),
            prisma.filing.count({
                where: {
                    clientId: { in: accessibleClientIds },
                    status: { notIn: ['TL_APPROVED', 'COMPLETED', 'TL_REJECTED'] },
                },
            }),
            prisma.filing.count({
                where: {
                    clientId: { in: accessibleClientIds },
                    createdAt: { gte: startOfMonth },
                },
            }),
        ]);

        return {
            totalClients,
            totalFilings,
            completedFilings,
            pendingFilings,
            thisMonthFilings,
            completionRate:
                totalFilings > 0
                    ? ((completedFilings / totalFilings) * 100).toFixed(2)
                    : 0,
        };
    }
}
