import { EmailType, Role } from '@prisma/client';
import nodemailer from 'nodemailer';
import prisma from '../config/database.config';
import { logger } from '../config/logger.config';
import { ValidationError, AuthorizationError } from '../utils/errors';
import { getAccessibleClientIds, hasGlobalAccess } from '../middleware/dataIsolation.middleware';

export class EmailService {
    private transporter: nodemailer.Transporter;

    constructor() {
        this.transporter = nodemailer.createTransport({
            host: process.env.SMTP_HOST,
            port: parseInt(process.env.SMTP_PORT || '587'),
            secure: process.env.SMTP_SECURE === 'true',
            auth: {
                user: process.env.SMTP_USER,
                pass: process.env.SMTP_PASSWORD,
            },
        });
    }

    async sendEmail(
        filingId: string,
        userId: string,
        userRole: Role,
        data: {
            type: EmailType;
            recipientEmail: string;
            recipientName?: string;
            ccEmails?: string[];
            subject: string;
            body: string;
            attachments?: any;
        }
    ) {
        // Verify filing exists
        const filing = await prisma.filing.findUnique({
            where: { id: filingId },
            include: {
                client: {
                    select: {
                        id: true,
                        name: true,
                        email: true,
                    },
                },
            },
        });

        if (!filing) {
            throw new ValidationError('Filing not found');
        }

        // Issue #10: Validate user has access to this filing's client
        const accessibleClientIds = await getAccessibleClientIds(userId, userRole);
        if (!hasGlobalAccess(accessibleClientIds) && !accessibleClientIds.includes(filing.client.id)) {
            logger.warn(
                `Email access denied: User ${userId} (${userRole}) attempted to send email for filing ${filingId}`
            );
            throw new AuthorizationError(
                'Access denied: You do not have permission to send emails for this filing'
            );
        }

        // Get Partner emails to CC
        const partners = await prisma.user.findMany({
            where: {
                role: 'PARTNER',
                isActive: true,
            },
            select: {
                email: true,
            },
        });

        const partnerEmails = partners.map((p) => p.email);
        const allCcEmails = [...(data.ccEmails || []), ...partnerEmails];

        // Create email record
        const emailRecord = await prisma.email.create({
            data: {
                filingId,
                type: data.type,
                recipientEmail: data.recipientEmail,
                recipientName: data.recipientName,
                ccEmails: allCcEmails,
                bccEmails: [],
                subject: data.subject,
                body: data.body,
                attachments: data.attachments,
                sentBy: userId,
            },
        });

        try {
            // Send email
            await this.transporter.sendMail({
                from: process.env.SMTP_FROM_EMAIL,
                to: data.recipientEmail,
                cc: allCcEmails,
                subject: data.subject,
                html: data.body,
            });

            // Update email record as delivered
            await prisma.email.update({
                where: { id: emailRecord.id },
                data: {
                    isDelivered: true,
                    deliveredAt: new Date(),
                },
            });

            logger.info(`Email sent: ${emailRecord.id} to ${data.recipientEmail}`);

            return emailRecord;
        } catch (error: any) {
            // Update email record with error
            await prisma.email.update({
                where: { id: emailRecord.id },
                data: {
                    errorMessage: error.message,
                },
            });

            logger.error(`Email send failed: ${error.message}`);
            throw error;
        }
    }

    async getEmailsByFiling(filingId: string) {
        return prisma.email.findMany({
            where: { filingId },
            orderBy: { sentAt: 'desc' },
        });
    }
}
