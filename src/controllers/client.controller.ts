import { Response, NextFunction } from 'express';
import { AuthRequest } from '../middleware/auth.middleware';
import { ClientService } from '../services/client.service';
import { ResponseUtil } from '../utils/response';
import { ValidationError } from '../utils/errors';
import Container from '../config/container';

const clientService = Container.get(ClientService);

export class ClientController {
    async getAccessibleClients(req: AuthRequest, res: Response, next: NextFunction) {
        try {
            const page = parseInt(req.query.page as string) || 1;
            const limit = Math.min(parseInt(req.query.limit as string) || 20, 100);
            const search = req.query.search as string;
            const riskLevel = req.query.riskLevel as string;

            const result = await clientService.getAccessibleClients(
                req.user!.id,
                req.user!.role,
                { page, limit, search, riskLevel }
            );

            return ResponseUtil.success(res, result);
        } catch (error) {
            return next(error);
        }
    }

    async getClientById(req: AuthRequest, res: Response, next: NextFunction) {
        try {
            const { clientId } = req.params;

            if (!clientId) {
                throw new ValidationError('Client ID is required');
            }

            const client = await clientService.getClientById(clientId);

            return ResponseUtil.success(res, client);
        } catch (error) {
            return next(error);
        }
    }

    async createClient(req: AuthRequest, res: Response, next: NextFunction) {
        try {
            const client = await clientService.createClient(req.body);

            return ResponseUtil.created(res, client, 'Client created successfully');
        } catch (error) {
            return next(error);
        }
    }

    async updateClient(req: AuthRequest, res: Response, next: NextFunction) {
        try {
            const { clientId } = req.params;

            if (!clientId) {
                throw new ValidationError('Client ID is required');
            }

            const client = await clientService.updateClient(clientId, req.body);

            return ResponseUtil.success(res, client, 'Client updated successfully');
        } catch (error) {
            return next(error);
        }
    }

    async assignUsers(req: AuthRequest, res: Response, next: NextFunction) {
        try {
            const { clientId } = req.params;
            const { userId, role } = req.body;

            if (!clientId) {
                throw new ValidationError('Client ID is required');
            }

            const assignment = await clientService.assignUserToClient(
                clientId,
                userId,
                role,
                req.user!.id
            );

            return ResponseUtil.success(res, assignment, 'User assigned to client');
        } catch (error) {
            return next(error);
        }
    }
}
