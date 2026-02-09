import { ActionType } from '@prisma/client';
import prisma from '../config/database.config';
import { logger } from '../config/logger.config';

export class AuditService {
    /**
     * Log user action with complete context
     */
    async logAction(params: {
        userId: string;
        action: ActionType;
        resource: string;
        resourceId: string;
        changes?: any;
        ipAddress?: string;
        userAgent?: string;
        success?: boolean;
        errorMessage?: string;
    }) {
        try {
            await prisma.auditLog.create({
                data: {
                    userId: params.userId,
                    action: params.action,
                    resource: params.resource,
                    resourceId: params.resourceId,
                    changes: params.changes || {},
                    ipAddress: params.ipAddress,
                    userAgent: params.userAgent,
                    success: params.success !== undefined ? params.success : true,
                    errorMessage: params.errorMessage,
                    timestamp: new Date(),
                },
            });
        } catch (error) {
            // Log audit failures separately (don't block main operation)
            logger.error(`Audit logging failed: ${error}`);
        }
    }

    /**
     * Get audit trail for specific resource
     */
    async getAuditTrail(resource: string, resourceId: string) {
        return prisma.auditLog.findMany({
            where: {
                resource,
                resourceId,
            },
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
            },
            orderBy: {
                timestamp: 'desc',
            },
            take: 100, // Limit to last 100 entries
        });
    }

    /**
     * Get user activity report
     */
    async getUserActivity(userId: string, startDate: Date, endDate: Date) {
        return prisma.auditLog.findMany({
            where: {
                userId,
                timestamp: {
                    gte: startDate,
                    lte: endDate,
                },
            },
            orderBy: {
                timestamp: 'desc',
            },
        });
    }

    /**
     * Get system-wide activity summary
     */
    async getActivitySummary(startDate: Date, endDate: Date) {
        const summary = await prisma.auditLog.groupBy({
            by: ['action', 'resource'],
            where: {
                timestamp: {
                    gte: startDate,
                    lte: endDate,
                },
            },
            _count: {
                id: true,
            },
        });

        return summary;
    }

    /**
     * Get security events (failed actions)
     */
    async getSecurityEvents(startDate: Date, endDate: Date) {
        return prisma.auditLog.findMany({
            where: {
                success: false,
                timestamp: {
                    gte: startDate,
                    lte: endDate,
                },
            },
            include: {
                user: {
                    select: {
                        id: true,
                        email: true,
                        role: true,
                    },
                },
            },
            orderBy: {
                timestamp: 'desc',
            },
            take: 500,
        });
    }
}
