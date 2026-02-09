import { Router } from 'express';
import { z } from 'zod';
import { ClientController } from '../controllers/client.controller';
import { authenticate, authorize } from '../middleware/auth.middleware';
import { checkPermission } from '../middleware/permission.middleware';
import { validateClientAccess } from '../middleware/dataIsolation.middleware';
import { validate } from '../middleware/validation.middleware';
import { auditLog } from '../middleware/audit.middleware';
import { createClientSchema, updateClientSchema, assignClientSchema } from '../utils/validators';

const router = Router();
const clientController = new ClientController();

// All routes require authentication
router.use(authenticate);

// GET /clients - List accessible clients
router.get(
    '/',
    checkPermission('DOCUMENT', 'READ'),
    clientController.getAccessibleClients.bind(clientController)
);

// GET /clients/:clientId - Get client by ID
router.get(
    '/:clientId',
    validateClientAccess,
    clientController.getClientById.bind(clientController)
);

// POST /clients - Create new client (TL and above)
router.post(
    '/',
    authorize('TEAM_LEAD', 'SUPER_TL'),
    validate(z.object({ body: createClientSchema })),
    auditLog('CREATE', 'Client'),
    clientController.createClient.bind(clientController)
);

// PATCH /clients/:clientId - Update client (TL and above)
router.patch(
    '/:clientId',
    authorize('TEAM_LEAD', 'SUPER_TL'),
    validateClientAccess,
    validate(z.object({ body: updateClientSchema })),
    auditLog('UPDATE', 'Client'),
    clientController.updateClient.bind(clientController)
);

// POST /clients/:clientId/assign - Assign user to client (SUPER_TL only)
router.post(
    '/:clientId/assign',
    authorize('SUPER_TL'),
    validate(z.object({ body: assignClientSchema })),
    auditLog('UPDATE', 'ClientAssignment'),
    clientController.assignUsers.bind(clientController)
);

export default router;
