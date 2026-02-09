import { Role, ActionType } from '@prisma/client';
import prisma from '../config/database.config';
import { CacheService } from '../config/redis.config';
import { ValidationError } from '../utils/errors';
import { logger } from '../config/logger.config';

interface PermissionUpdate {
    module: string;
    action: ActionType;
    isAllowed: boolean;
}

interface PermissionMatrix {
    [role: string]: {
        [module: string]: {
            [action: string]: boolean;
        };
    };
}

export class PermissionAdminService {
    /**
     * Get all permissions as a structured matrix
     */
    async getAllPermissions(): Promise<{
        matrix: PermissionMatrix;
        permissions: any[];
        roles: string[];
        modules: string[];
        actions: string[];
    }> {
        const permissions = await prisma.permission.findMany({
            orderBy: [{ role: 'asc' }, { module: 'asc' }, { action: 'asc' }],
        });

        // Build matrix structure
        const matrix: PermissionMatrix = {};
        const modules = new Set<string>();
        const actions = new Set<string>();
        const roles = ['MAKER', 'CHECKER', 'TEAM_LEAD', 'SUPER_TL', 'PARTNER'];

        permissions.forEach((p) => {
            if (!matrix[p.role]) {
                matrix[p.role] = {};
            }
            if (!matrix[p.role][p.module]) {
                matrix[p.role][p.module] = {};
            }
            matrix[p.role][p.module][p.action] = p.isAllowed;
            modules.add(p.module);
            actions.add(p.action);
        });

        return {
            matrix,
            permissions,
            roles,
            modules: Array.from(modules).sort(),
            actions: Array.from(actions).sort(),
        };
    }

    /**
     * Get permissions for a specific role
     */
    async getPermissionsByRole(role: Role): Promise<any[]> {
        const permissions = await prisma.permission.findMany({
            where: { role },
            orderBy: [{ module: 'asc' }, { action: 'asc' }],
        });

        return permissions;
    }

    /**
     * Update a single permission
     */
    async updatePermission(
        role: Role,
        module: string,
        action: ActionType,
        isAllowed: boolean
    ): Promise<any> {
        const permission = await prisma.permission.findUnique({
            where: {
                role_module_action: { role, module, action },
            },
        });

        if (!permission) {
            // Create new permission if doesn't exist
            const newPermission = await prisma.permission.create({
                data: {
                    role,
                    module,
                    action,
                    isAllowed,
                    description: `${role} ${isAllowed ? 'can' : 'cannot'} ${action} ${module}`,
                },
            });

            await this.clearPermissionCache(role, module);
            logger.info(`Permission created: ${role}:${module}:${action} = ${isAllowed}`);
            return newPermission;
        }

        const updated = await prisma.permission.update({
            where: {
                role_module_action: { role, module, action },
            },
            data: {
                isAllowed,
                description: `${role} ${isAllowed ? 'can' : 'cannot'} ${action} ${module}`,
            },
        });

        await this.clearPermissionCache(role, module);
        logger.info(`Permission updated: ${role}:${module}:${action} = ${isAllowed}`);

        return updated;
    }

    /**
     * Bulk update permissions for a role
     */
    async bulkUpdatePermissions(
        role: Role,
        updates: PermissionUpdate[]
    ): Promise<{ updated: number; failed: string[] }> {
        if (!updates || updates.length === 0) {
            throw new ValidationError('No updates provided');
        }

        let updated = 0;
        const failed: string[] = [];

        for (const update of updates) {
            try {
                await this.updatePermission(role, update.module, update.action, update.isAllowed);
                updated++;
            } catch (error: any) {
                failed.push(`${update.module}:${update.action} - ${error.message}`);
            }
        }

        // Clear all permission cache for this role
        await this.clearPermissionCache(role);

        return { updated, failed };
    }

    /**
     * Get available modules and actions for adding new permissions
     */
    async getAvailableModulesAndActions(): Promise<{
        modules: string[];
        actions: ActionType[];
    }> {
        // Get unique modules from existing permissions
        const existingModules = await prisma.permission.findMany({
            select: { module: true },
            distinct: ['module'],
        });

        const modules = existingModules.map((m) => m.module);

        // Add any missing standard modules
        const standardModules = [
            'ANALYTICS',
            'ITR',
            'ITR_JSON',
            'DOCUMENT',
            'EMAIL',
            'RECONCILIATION',
            'FILING',
            'APPROVAL',
            'USER',
            'TEAM',
            'CLIENT',
        ];

        standardModules.forEach((m) => {
            if (!modules.includes(m)) {
                modules.push(m);
            }
        });

        return {
            modules: modules.sort(),
            actions: ['CREATE', 'READ', 'UPDATE', 'DELETE', 'APPROVE', 'REJECT', 'SUBMIT', 'EMAIL_SEND', 'JSON_UPLOAD'] as ActionType[],
        };
    }

    /**
     * Clear permission cache
     */
    private async clearPermissionCache(role?: Role, module?: string): Promise<void> {
        try {
            if (role && module) {
                await CacheService.deletePattern(`permission:${role}:${module}:*`);
            } else if (role) {
                await CacheService.deletePattern(`permission:${role}:*`);
            } else {
                await CacheService.deletePattern('permission:*');
            }
            logger.info(`Permission cache cleared for role: ${role || 'all'}, module: ${module || 'all'}`);
        } catch (error) {
            logger.warn('Failed to clear permission cache:', error);
        }
    }
}
