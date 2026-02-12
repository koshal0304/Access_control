import { Response, NextFunction } from 'express';
import { AuthRequest } from '../middleware/auth.middleware';
import { AuthService } from '../services/auth.service';
import { ResponseUtil } from '../utils/response';
import { ValidationError } from '../utils/errors';
import Container from '../config/container';

const authService = Container.get(AuthService);

export class AuthController {
    async login(req: AuthRequest, res: Response, next: NextFunction) {
        try {
            const { email, password } = req.body;
            const ipAddress = req.ip || req.socket.remoteAddress || 'unknown';
            const userAgent = req.get('user-agent') || 'unknown';

            const result = await authService.login(email, password, ipAddress, userAgent);

            return ResponseUtil.success(res, result, 'Login successful');
        } catch (error) {
            return next(error);
        }
    }

    async refreshToken(req: AuthRequest, res: Response, next: NextFunction) {
        try {
            const { refreshToken } = req.body;

            if (!refreshToken) {
                throw new ValidationError('Refresh token is required');
            }

            const ipAddress = req.ip || req.socket.remoteAddress || 'unknown';
            const userAgent = req.get('user-agent') || 'unknown';

            const result = await authService.refreshToken(refreshToken, ipAddress, userAgent);

            return ResponseUtil.success(res, result, 'Token refreshed');
        } catch (error) {
            return next(error);
        }
    }

    async logout(req: AuthRequest, res: Response, next: NextFunction) {
        try {
            if (!req.user?.sessionId) {
                throw new ValidationError('No active session');
            }

            await authService.logout(req.user.sessionId);

            return ResponseUtil.success(res, null, 'Logged out successfully');
        } catch (error) {
            return next(error);
        }
    }

    async getCurrentUser(req: AuthRequest, res: Response, next: NextFunction) {
        try {
            if (!req.user?.id) {
                throw new ValidationError('User not authenticated');
            }

            const user = await authService.getCurrentUser(req.user.id);

            return ResponseUtil.success(res, user);
        } catch (error) {
            return next(error);
        }
    }
}
