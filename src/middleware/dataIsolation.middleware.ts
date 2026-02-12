import { Response, NextFunction } from 'express';
import { Role } from '@prisma/client';
import prisma from '../config/database.config';
import { AuthRequest } from './auth.middleware';
import { AuthorizationError, ValidationError } from '../utils/errors';
import { CacheService } from '../config/redis.config';
import { CONSTANTS } from '../utils/constants';
import { logger } from '../config/logger.config';

export const validateClientAccess = async (
    req: AuthRequest,
    _res: Response,
    next: NextFunction
) => {
    try {
        if (!req.user) {
            throw new AuthorizationError('Unauthorized');
        }

        const { role, id: userId } = req.user;
        const clientId = req.params.clientId || req.body.clientId;

        if (!clientId) {
            throw new ValidationError('Client ID is required');
        }

        // SUPER_TL and PARTNER have global access
        if (role === 'SUPER_TL' || role === 'PARTNER') {
            return next();
        }

        // Check cache first
        const cacheKey = `client-access:${userId}:${clientId}`;
        const cachedAccess = await CacheService.get<boolean>(cacheKey);

        if (cachedAccess !== null) {
            if (!cachedAccess) {
                throw new AuthorizationError(
                    'Access denied: You do not have permission to access this client'
                );
            }
            return next();
        }

        // Check if user has access to this client
        const assignment = await prisma.clientAssignment.findFirst({
            where: {
                userId,
                clientId,
                isActive: true,
                user: { isActive: true },
            },
        });

        const hasAccess = !!assignment;

        // Cache result
        await CacheService.set(cacheKey, hasAccess, CONSTANTS.SESSION_CACHE_TTL);

        if (!hasAccess) {
            logger.warn(
                `Client access denied: User ${userId} (${role}) attempted to access client ${clientId}`
            );
            throw new AuthorizationError(
                'Access denied: You do not have permission to access this client'
            );
        }

        next();
    } catch (error) {
        next(error);
    }
};

export const validateFilingAccess = async (
    req: AuthRequest,
    _res: Response,
    next: NextFunction
) => {
    try {
        if (!req.user) {
            throw new AuthorizationError('Unauthorized');
        }

        const { role, id: userId } = req.user;
        const filingId = req.params.filingId || req.body.filingId;

        if (!filingId) {
            throw new ValidationError('Filing ID is required');
        }

        // SUPER_TL and PARTNER have global access
        if (role === 'SUPER_TL' || role === 'PARTNER') {
            return next();
        }

        // Get filing with client info
        const filing = await prisma.filing.findUnique({
            where: { id: filingId },
            select: { clientId: true },
        });

        if (!filing) {
            throw new ValidationError('Filing not found');
        }

        // Check if user has access to this client
        const accessibleClientIds = await getAccessibleClientIds(userId, role);

        if (!accessibleClientIds.includes(filing.clientId)) {
            logger.warn(
                `Filing access denied: User ${userId} (${role}) attempted to access filing ${filingId}`
            );
            throw new AuthorizationError(
                'Access denied: You do not have permission to access this filing'
            );
        }

        next();
    } catch (error) {
        next(error);
    }
};

// Get accessible client IDs for a user (for filtering queries)
export async function getAccessibleClientIds(
    userId: string,
    role: Role
): Promise<string[]> {
    // Check cache first
    const cacheKey = `accessible-clients:${userId}`;
    const cached = await CacheService.get<string[]>(cacheKey);
    if (cached) {
        return cached;
    }

    let clientIds: string[] = [];

    // Global roles can see all clients — return sentinel
    if (role === 'SUPER_TL' || role === 'PARTNER') {
        // Issue #7: Instead of loading ALL client IDs (memory-intensive for 10k+ clients),
        // return a sentinel array ['*'] indicating global access.
        // Callers must check with hasGlobalAccess() before using client IDs.
        const sentinel = ['*'];
        await CacheService.set(cacheKey, sentinel, CONSTANTS.SESSION_CACHE_TTL);
        return sentinel;
    } else if (role === 'TEAM_LEAD') {
        // TL can see clients assigned to their entire team
        const teamAssignment = await prisma.teamAssignment.findFirst({
            where: {
                userId,
                role: 'TEAM_LEAD',
            },
            include: {
                team: {
                    include: {
                        members: {
                            include: {
                                user: {
                                    include: {
                                        clientAssignments: {
                                            where: { isActive: true },
                                            select: { clientId: true },
                                        },
                                    },
                                },
                            },
                        },
                    },
                },
            },
        });

        if (teamAssignment) {
            const clientIdSet = new Set<string>();
            teamAssignment.team.members.forEach((member) => {
                member.user.clientAssignments.forEach((assignment) => {
                    clientIdSet.add(assignment.clientId);
                });
            });
            clientIds = Array.from(clientIdSet);
        }

        // Also include directly assigned clients
        const directAssignments = await prisma.clientAssignment.findMany({
            where: {
                userId,
                isActive: true,
            },
            select: { clientId: true },
        });
        directAssignments.forEach((a) => {
            if (!clientIds.includes(a.clientId)) {
                clientIds.push(a.clientId);
            }
        });
    } else if (role === 'CHECKER') {
        // Checker can see clients assigned to them AND clients of Makers in their team
        // Per Tripod System: "Can see the work of all Makers assigned to them"
        const teamAssignment = await prisma.teamAssignment.findFirst({
            where: {
                userId,
                role: 'CHECKER',
            },
            include: {
                team: {
                    include: {
                        members: {
                            where: { role: 'MAKER' },
                            include: {
                                user: {
                                    include: {
                                        clientAssignments: {
                                            where: { isActive: true },
                                            select: { clientId: true },
                                        },
                                    },
                                },
                            },
                        },
                    },
                },
            },
        });

        const clientIdSet = new Set<string>();

        // Add clients from Makers in the same team
        if (teamAssignment) {
            teamAssignment.team.members.forEach((member) => {
                member.user.clientAssignments.forEach((assignment) => {
                    clientIdSet.add(assignment.clientId);
                });
            });
        }

        // Also include directly assigned clients
        const directAssignments = await prisma.clientAssignment.findMany({
            where: {
                userId,
                isActive: true,
            },
            select: { clientId: true },
        });
        directAssignments.forEach((a) => clientIdSet.add(a.clientId));

        clientIds = Array.from(clientIdSet);
    } else if (role === 'MAKER') {
        // Maker can only see their directly assigned clients
        const assignments = await prisma.clientAssignment.findMany({
            where: {
                userId,
                role: 'MAKER',
                isActive: true,
            },
            select: { clientId: true },
        });
        clientIds = assignments.map((a) => a.clientId);
    }

    // Cache result
    await CacheService.set(cacheKey, clientIds, CONSTANTS.SESSION_CACHE_TTL);

    return clientIds;
}

/**
 * Check if client IDs list represents global access (sentinel value).
 * Use this before filtering queries — if true, skip the `IN (...)` clause entirely.
 */
export function hasGlobalAccess(clientIds: string[]): boolean {
    return clientIds.length === 1 && clientIds[0] === '*';
}

/**
 * Issue #8: Clear access cache when assignments change.
 * Call this from client.service.ts when creating/modifying ClientAssignment.
 */
export async function clearAccessCache(userId: string) {
    await CacheService.delete(`accessible-clients:${userId}`);
    await CacheService.deletePattern(`client-access:${userId}:*`);
    logger.info(`Access cache cleared for user ${userId}`);
}
