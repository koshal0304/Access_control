import { Response, NextFunction } from 'express';
import { Role, ActionType } from '@prisma/client';
import { AuthRequest } from '../middleware/auth.middleware';
import { PermissionAdminService } from '../services/permissionAdmin.service';
import { ResponseUtil } from '../utils/response';
import { ValidationError } from '../utils/errors';

const permissionAdminService = new PermissionAdminService();

export class PermissionAdminController {
    /**
     * GET /admin/permissions - Get all permissions matrix
     */
    async getAllPermissions(_req: AuthRequest, res: Response, next: NextFunction) {
        try {
            const data = await permissionAdminService.getAllPermissions();
            return ResponseUtil.success(res, data);
        } catch (error) {
            return next(error);
        }
    }

    /**
     * GET /admin/permissions/roles/:role - Get permissions for a specific role
     */
    async getPermissionsByRole(req: AuthRequest, res: Response, next: NextFunction) {
        try {
            const { role } = req.params;

            if (!['MAKER', 'CHECKER', 'TEAM_LEAD', 'SUPER_TL', 'PARTNER'].includes(role)) {
                throw new ValidationError('Invalid role');
            }

            const permissions = await permissionAdminService.getPermissionsByRole(role as Role);
            return ResponseUtil.success(res, permissions);
        } catch (error) {
            return next(error);
        }
    }

    /**
     * PUT /admin/permissions/roles/:role/:module/:action - Update single permission
     */
    async updatePermission(req: AuthRequest, res: Response, next: NextFunction) {
        try {
            const { role, module, action } = req.params;
            const { isAllowed } = req.body;

            if (!['MAKER', 'CHECKER', 'TEAM_LEAD', 'SUPER_TL', 'PARTNER'].includes(role)) {
                throw new ValidationError('Invalid role');
            }

            if (typeof isAllowed !== 'boolean') {
                throw new ValidationError('isAllowed must be a boolean');
            }

            const permission = await permissionAdminService.updatePermission(
                role as Role,
                module,
                action as ActionType,
                isAllowed
            );

            return ResponseUtil.success(res, permission, 'Permission updated successfully');
        } catch (error) {
            return next(error);
        }
    }

    /**
     * PUT /admin/permissions/roles/:role - Bulk update permissions for a role
     */
    async bulkUpdatePermissions(req: AuthRequest, res: Response, next: NextFunction) {
        try {
            const { role } = req.params;
            const { updates } = req.body;

            if (!['MAKER', 'CHECKER', 'TEAM_LEAD', 'SUPER_TL', 'PARTNER'].includes(role)) {
                throw new ValidationError('Invalid role');
            }

            if (!Array.isArray(updates)) {
                throw new ValidationError('updates must be an array');
            }

            const result = await permissionAdminService.bulkUpdatePermissions(role as Role, updates);

            return ResponseUtil.success(
                res,
                result,
                `Updated ${result.updated} permissions` + (result.failed.length > 0 ? `, ${result.failed.length} failed` : '')
            );
        } catch (error) {
            return next(error);
        }
    }

    /**
     * GET /admin/permissions/options - Get available modules and actions
     */
    async getOptions(_req: AuthRequest, res: Response, next: NextFunction) {
        try {
            const options = await permissionAdminService.getAvailableModulesAndActions();
            return ResponseUtil.success(res, options);
        } catch (error) {
            return next(error);
        }
    }
}
