import { Role } from '@prisma/client';
import prisma from '../config/database.config';
import { NotFoundError, ConflictError } from '../utils/errors';
import { getAccessibleClientIds, hasGlobalAccess, clearAccessCache } from '../middleware/dataIsolation.middleware';
import { logger } from '../config/logger.config';

export class ClientService {
    async getAccessibleClients(
        userId: string,
        role: Role,
        options: {
            page: number;
            limit: number;
            search?: string;
            riskLevel?: string;
        }
    ) {
        const { page, limit, search, riskLevel } = options;
        const skip = (page - 1) * limit;

        // Get accessible client IDs based on role
        const accessibleClientIds = await getAccessibleClientIds(userId, role);

        // Build where clause
        const where: any = {
            isActive: true,
        };

        // Issue #7: If global access, don't filter by client IDs
        if (!hasGlobalAccess(accessibleClientIds)) {
            where.id = { in: accessibleClientIds };
        }

        if (search) {
            where.OR = [
                { name: { contains: search, mode: 'insensitive' } },
                { pan: { contains: search, mode: 'insensitive' } },
                { email: { contains: search, mode: 'insensitive' } },
            ];
        }

        if (riskLevel) {
            where.riskLevel = riskLevel;
        }

        // Get total count and clients
        const [total, clients] = await Promise.all([
            prisma.client.count({ where }),
            prisma.client.findMany({
                where,
                skip,
                take: limit,
                orderBy: { name: 'asc' },
                include: {
                    assignments: {
                        where: { isActive: true },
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
                    },
                    _count: {
                        select: { filings: true },
                    },
                },
            }),
        ]);

        return {
            clients,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit),
            },
        };
    }

    async getClientById(clientId: string) {
        const client = await prisma.client.findUnique({
            where: { id: clientId },
            include: {
                assignments: {
                    where: { isActive: true },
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
                },
                filings: {
                    orderBy: { createdAt: 'desc' },
                    take: 10,
                    select: {
                        id: true,
                        assessmentYear: true,
                        financialYear: true,
                        status: true,
                        createdAt: true,
                    },
                },
            },
        });

        if (!client) {
            throw new NotFoundError('Client');
        }

        return client;
    }

    async createClient(data: {
        name: string;
        pan: string;
        email: string;
        phone?: string;
        address?: string;
        riskLevel?: 'NORMAL' | 'HIGH_RISK' | 'MARQUEE';
    }) {
        // Check if PAN already exists
        const existing = await prisma.client.findUnique({
            where: { pan: data.pan },
        });

        if (existing) {
            throw new ConflictError('Client with this PAN already exists');
        }

        const client = await prisma.client.create({
            data: {
                name: data.name,
                pan: data.pan,
                email: data.email,
                phone: data.phone,
                address: data.address,
                riskLevel: data.riskLevel || 'NORMAL',
            },
        });

        logger.info(`Client created: ${client.id} (${client.name})`);

        return client;
    }

    async updateClient(
        clientId: string,
        data: {
            name?: string;
            email?: string;
            phone?: string;
            address?: string;
            riskLevel?: 'NORMAL' | 'HIGH_RISK' | 'MARQUEE';
        }
    ) {
        const client = await prisma.client.findUnique({
            where: { id: clientId },
        });

        if (!client) {
            throw new NotFoundError('Client');
        }

        const updatedClient = await prisma.client.update({
            where: { id: clientId },
            data,
        });

        logger.info(`Client updated: ${clientId}`);

        return updatedClient;
    }

    async assignUserToClient(
        clientId: string,
        userId: string,
        role: 'MAKER' | 'CHECKER' | 'TEAM_LEAD',
        assignedBy: string
    ) {
        // Check if client exists
        const client = await prisma.client.findUnique({
            where: { id: clientId },
        });

        if (!client) {
            throw new NotFoundError('Client');
        }

        // Check if user exists and has the correct role
        const user = await prisma.user.findUnique({
            where: { id: userId },
        });

        if (!user) {
            throw new NotFoundError('User');
        }

        if (user.role !== role) {
            throw new ConflictError(
                `User's role (${user.role}) does not match assignment role (${role})`
            );
        }

        // Create or update assignment
        const assignment = await prisma.clientAssignment.upsert({
            where: {
                clientId_userId_role: {
                    clientId,
                    userId,
                    role,
                },
            },
            update: {
                isActive: true,
                assignedAt: new Date(),
                assignedBy,
            },
            create: {
                clientId,
                userId,
                role,
                assignedBy,
                isActive: true,
            },
        });

        // Issue #8: Clear access cache so the user immediately sees the new assignment
        await clearAccessCache(userId);

        logger.info(`User ${userId} assigned to client ${clientId} as ${role}`);

        return assignment;
    }
}
