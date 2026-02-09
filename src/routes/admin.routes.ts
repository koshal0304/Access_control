import { Router } from 'express';
import { PermissionAdminController } from '../controllers/permissionAdmin.controller';
import { authenticate, authorize } from '../middleware/auth.middleware';
import { auditLog } from '../middleware/audit.middleware';

const router = Router();
const permissionAdminController = new PermissionAdminController();

// All admin routes require authentication and SUPER_TL role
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
router.put(
    '/permissions/roles/:role/:module/:action',
    auditLog('UPDATE', 'Permission'),
    permissionAdminController.updatePermission.bind(permissionAdminController)
);

// PUT /admin/permissions/roles/:role - Bulk update permissions for a role
router.put(
    '/permissions/roles/:role',
    auditLog('UPDATE', 'Permission'),
    permissionAdminController.bulkUpdatePermissions.bind(permissionAdminController)
);

export default router;
