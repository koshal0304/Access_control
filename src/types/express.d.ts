import { Role } from '@prisma/client';
import { Request } from 'express';

declare global {
    namespace Express {
        interface Request {
            user?: {
                id: string;
                email: string;
                role: Role;
                sessionId: string;
            };
        }
    }
}

export { };
