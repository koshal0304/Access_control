import { Role } from '@prisma/client';
import prisma from '../config/database.config';
import { getAccessibleClientIds } from '../middleware/dataIsolation.middleware';

export class AuthorizationService {
    /**
     * Check if user can access a specific filing based on their role and client assignments
     */
    async canAccessFiling(userId: string, role: Role, filingId: string): Promise<boolean> {
        // Global roles have access to all filings
        if (role === 'SUPER_TL' || role === 'PARTNER') {
            return true;
        }

        const filing = await prisma.filing.findUnique({
            where: { id: filingId },
            select: { clientId: true },
        });

        if (!filing) {
            return false;
        }

        const accessibleClientIds = await getAccessibleClientIds(userId, role);
        return accessibleClientIds.includes(filing.clientId);
    }

    /**
     * Check if user can perform a workflow action on a filing
     */
    async canPerformWorkflowAction(
        userId: string,
        filingId: string,
        role: Role,
        action: 'SUBMIT' | 'APPROVE' | 'REJECT'
    ): Promise<{ allowed: boolean; reason?: string }> {
        const filing = await prisma.filing.findUnique({
            where: { id: filingId },
            select: {
                status: true,
                makerId: true,
                checkerId: true,
                teamLeadId: true,
                clientId: true,
            },
        });

        if (!filing) {
            return { allowed: false, reason: 'Filing not found' };
        }

        // Check access to client
        const hasAccess = await this.canAccessFiling(userId, role, filingId);
        if (!hasAccess) {
            return { allowed: false, reason: 'No access to this filing' };
        }

        // MAKER can only submit from DRAFT or CHECKER_REJECTED
        if (role === 'MAKER') {
            if (action === 'SUBMIT') {
                if (filing.status === 'DRAFT' || filing.status === 'CHECKER_REJECTED') {
                    // Verify this maker is assigned to this filing
                    if (filing.makerId === userId) {
                        return { allowed: true };
                    }
                    return { allowed: false, reason: 'Not assigned as Maker' };
                }
                return {
                    allowed: false,
                    reason: `Cannot submit from status: ${filing.status}`,
                };
            }
            return { allowed: false, reason: 'Makers cannot approve/reject' };
        }

        // CHECKER can approve/reject from MAKER_SUBMITTED
        if (role === 'CHECKER') {
            if (action === 'APPROVE' || action === 'REJECT') {
                if (filing.status === 'MAKER_SUBMITTED') {
                    // Verify this checker is assigned
                    if (filing.checkerId === userId) {
                        return { allowed: true };
                    }
                    return { allowed: false, reason: 'Not assigned as Checker' };
                }
                return {
                    allowed: false,
                    reason: `Cannot review from status: ${filing.status}`,
                };
            }
        }

        // TEAM_LEAD or SUPER_TL can approve/reject from CHECKER_APPROVED
        if (role === 'TEAM_LEAD' || role === 'SUPER_TL') {
            if (action === 'APPROVE' || action === 'REJECT') {
                if (filing.status === 'CHECKER_APPROVED') {
                    return { allowed: true };
                }
                return {
                    allowed: false,
                    reason: `Cannot review from status: ${filing.status}`,
                };
            }
        }

        return { allowed: false, reason: 'Invalid action for role' };
    }

    /**
     * Get user's accessible resources with filtering
     */
    async getAccessibleResources(userId: string, role: Role) {
        const clientIds = await getAccessibleClientIds(userId, role);

        return {
            clientIds,
            canAccessGlobal: role === 'SUPER_TL' || role === 'PARTNER',
        };
    }

    /**
     * Validate ITR JSON upload permission (TL and SUPER_TL only)
     */
    async canUploadITRJson(_userId: string, role: Role): Promise<boolean> {
        return role === 'TEAM_LEAD' || role === 'SUPER_TL';
    }

    /**
     * Validate ITR generation permission (MAKER only)
     */
    async canGenerateITR(_userId: string, role: Role): Promise<boolean> {
        return role === 'MAKER';
    }
}
