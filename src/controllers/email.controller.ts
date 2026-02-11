import { Response, NextFunction } from 'express';
import { AuthRequest } from '../middleware/auth.middleware';
import { EmailService } from '../services/email.service';
import { ResponseUtil } from '../utils/response';
import { ValidationError } from '../utils/errors';

const emailService = new EmailService();

export class EmailController {
    async sendEmail(req: AuthRequest, res: Response, next: NextFunction) {
        try {
            const { filingId } = req.params;

            if (!filingId) {
                throw new ValidationError('Filing ID is required');
            }

            const email = await emailService.sendEmail(
                filingId,
                req.user!.id,
                req.user!.role,
                req.body
            );

            return ResponseUtil.created(res, email, 'Email sent successfully');
        } catch (error) {
            return next(error);
        }
    }

    async getEmailsByFiling(req: AuthRequest, res: Response, next: NextFunction) {
        try {
            const { filingId } = req.params;

            if (!filingId) {
                throw new ValidationError('Filing ID is required');
            }

            const emails = await emailService.getEmailsByFiling(filingId);

            return ResponseUtil.success(res, emails);
        } catch (error) {
            return next(error);
        }
    }
}
