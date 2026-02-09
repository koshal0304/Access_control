import { Response, NextFunction } from 'express';
import { ActionType } from '@prisma/client';
import prisma from '../config/database.config';
import { AuthRequest } from './auth.middleware';
import { AuthorizationError } from '../utils/errors';
import { CacheService } from '../config/redis.config';
import { CONSTANTS } from '../utils/constants';
import { logger } from '../config/logger.config';

export const checkPermission = (module: string, action: ActionType) => {
    return async (req: AuthRequest, _res: Response, next: NextFunction) => {
        try {
            if (!req.user) {
                throw new AuthorizationError('Unauthorized');
            }

            const { role, id: userId } = req.user;
            const cacheKey = `permission:${role}:${module}:${action}`;

            // Check cache first
            const cachedPermission = await CacheService.get<boolean>(cacheKey);
            if (cachedPermission !== null) {
                if (!cachedPermission) {
                    logger.warn(
                        `Permission denied (cached): User ${userId} (${role}) attempted ${action} on ${module}`
                    );
                    throw new AuthorizationError(
                        `Permission denied for action '${action}' on module '${module}'`
                    );
                }
                return next();
            }

            // Query database for permission
            const permission = await prisma.permission.findUnique({
                where: {
                    role_module_action: {
                        role,
                        module,
                        action,
                    },
                },
            });

            const isAllowed = permission?.isAllowed || false;

            // Cache result
            await CacheService.set(cacheKey, isAllowed, CONSTANTS.PERMISSION_CACHE_TTL);

            if (!isAllowed) {
                logger.warn(
                    `Permission denied: User ${userId} (${role}) attempted ${action} on ${module}`
                );
                throw new AuthorizationError(
                    `Permission denied for action '${action}' on module '${module}'`
                );
            }

            next();
        } catch (error) {
            next(error);
        }
    };
};

// Utility function to clear permission cache (call after permission updates)
export async function clearPermissionCache(role?: string, module?: string) {
    if (role && module) {
        await CacheService.deletePattern(`permission:${role}:${module}:*`);
    } else if (role) {
        await CacheService.deletePattern(`permission:${role}:*`);
    } else {
        await CacheService.deletePattern('permission:*');
    }
}
