import { Router } from 'express';
import { PermissionAdminController } from '../controllers/permissionAdmin.controller';
import { authenticate, authorize } from '../middleware/auth.middleware';
import { auditLog } from '../middleware/audit.middleware';
import { sensitiveRateLimit } from '../config/security.config';

const router = Router();
const permissionAdminController = new PermissionAdminController();

// All admin routes require authentication and SUPER_TL role.
// PARTNER (hierarchy level 5) is intentionally excluded — Partners have
// global *view-only* access per the Tripod System. They cannot modify
// permissions, users, or system configuration.
router.use(authenticate);
router.use(authorize('SUPER_TL'));

// GET /admin/permissions - Get full permission matrix
router.get(
    '/permissions',
    permissionAdminController.getAllPermissions.bind(permissionAdminController)
);

// GET /admin/permissions/options - Get available modules and actions
router.get(
    '/permissions/options',
    permissionAdminController.getOptions.bind(permissionAdminController)
);

// GET /admin/permissions/roles/:role - Get permissions for a role
router.get(
    '/permissions/roles/:role',
    permissionAdminController.getPermissionsByRole.bind(permissionAdminController)
);

// PUT /admin/permissions/roles/:role/:module/:action - Update single permission
// Issue #20: Sensitive rate limit (3 req / 15 min)
router.put(
    '/permissions/roles/:role/:module/:action',
    sensitiveRateLimit,
    auditLog('UPDATE', 'Permission'),
    permissionAdminController.updatePermission.bind(permissionAdminController)
);

// PUT /admin/permissions/roles/:role - Bulk update permissions for a role
// Issue #20: Sensitive rate limit (3 req / 15 min)
router.put(
    '/permissions/roles/:role',
    sensitiveRateLimit,
    auditLog('UPDATE', 'Permission'),
    permissionAdminController.bulkUpdatePermissions.bind(permissionAdminController)
);

export default router;
