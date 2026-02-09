import { Router } from 'express';
import { z } from 'zod';
import { AuthController } from '../controllers/auth.controller';
import { validate } from '../middleware/validation.middleware';
import { authenticate } from '../middleware/auth.middleware';
import { loginSchema, refreshTokenSchema } from '../utils/validators';

const router = Router();
const authController = new AuthController();

// Login - Public route
router.post(
    '/login',
    validate(z.object({ body: loginSchema })),
    authController.login.bind(authController)
);

// Refresh token - Public route
router.post(
    '/refresh',
    validate(z.object({ body: refreshTokenSchema })),
    authController.refreshToken.bind(authController)
);

// Protected routes
router.post('/logout', authenticate, authController.logout.bind(authController));

router.get('/me', authenticate, authController.getCurrentUser.bind(authController));

export default router;
