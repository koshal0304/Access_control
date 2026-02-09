import { z } from 'zod';

// Auth validators
export const loginSchema = z.object({
    email: z.string().email('Invalid email address'),
    password: z.string().min(1, 'Password is required'),
});

export const refreshTokenSchema = z.object({
    refreshToken: z.string().min(1, 'Refresh token is required'),
});

// User validators
export const createUserSchema = z.object({
    email: z.string().email('Invalid email address'),
    password: z
        .string()
        .min(12, 'Password must be at least 12 characters')
        .regex(
            /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*(),.?":{}|<>])/,
            'Password must contain uppercase, lowercase, number, and special character'
        ),
    firstName: z.string().min(1, 'First name is required'),
    lastName: z.string().min(1, 'Last name is required'),
    role: z.enum(['MAKER', 'CHECKER', 'TEAM_LEAD', 'SUPER_TL', 'PARTNER']),
});

// Client validators
export const createClientSchema = z.object({
    name: z.string().min(1, 'Client name is required'),
    pan: z.string().regex(/^[A-Z]{5}[0-9]{4}[A-Z]$/, 'Invalid PAN format'),
    email: z.string().email('Invalid email address'),
    phone: z.string().optional(),
    address: z.string().optional(),
    riskLevel: z.enum(['NORMAL', 'HIGH_RISK', 'MARQUEE']).optional(),
});

export const updateClientSchema = z.object({
    name: z.string().min(1).optional(),
    email: z.string().email('Invalid email address').optional(),
    phone: z.string().optional(),
    address: z.string().optional(),
    riskLevel: z.enum(['NORMAL', 'HIGH_RISK', 'MARQUEE']).optional(),
});

// Filing validators
export const createFilingSchema = z.object({
    clientId: z.string().uuid('Invalid client ID'),
    financialYear: z.string().regex(/^\d{4}-\d{2}$/, 'Invalid financial year format (YYYY-YY)'),
    assessmentYear: z.string().regex(/^\d{4}-\d{4}$/, 'Invalid assessment year format (YYYY-YYYY)'),
});

export const filingActionSchema = z.object({
    comments: z.string().optional(),
});

export const rejectFilingSchema = z.object({
    comments: z.string().min(1, 'Comments are mandatory when rejecting'),
});

// Document validators
export const uploadDocumentSchema = z.object({
    type: z.enum(['FORM_26AS', 'COI', 'ITR', 'BOP', 'NTR', 'AIS']),
    fileName: z.string().min(1, 'File name is required'),
    fileUrl: z.string().url('Invalid file URL'),
    fileSize: z.number().positive('File size must be positive'),
    mimeType: z.string().min(1, 'MIME type is required'),
});

export const reviewDocumentSchema = z.object({
    isApproved: z.boolean(),
    comments: z.string().optional(),
}).refine(
    (data) => data.isApproved || (data.comments && data.comments.length > 0),
    {
        message: 'Comments are mandatory when rejecting',
        path: ['comments'],
    }
);

// Email validators
export const sendEmailSchema = z.object({
    type: z.enum(['COI', 'ITR', 'ACKNOWLEDGEMENT']),
    recipientEmail: z.string().email('Invalid recipient email'),
    recipientName: z.string().optional(),
    ccEmails: z.array(z.string().email()).optional(),
    subject: z.string().min(1, 'Subject is required'),
    body: z.string().min(1, 'Email body is required'),
});

// Reconciliation validators
export const createReconciliationSchema = z.object({
    type: z.enum(['FORM_26AS', 'AIS']),
    reconciliationData: z.record(z.any()),
});

export const reviewReconciliationSchema = z.object({
    status: z.enum(['APPROVED', 'REJECTED']),
    comments: z.string().optional(),
}).refine(
    (data) => data.status === 'APPROVED' || (data.comments && data.comments.length > 0),
    {
        message: 'Comments are mandatory when rejecting',
        path: ['comments'],
    }
);

// Assignment validators
export const assignClientSchema = z.object({
    userId: z.string().uuid('Invalid user ID'),
    role: z.enum(['MAKER', 'CHECKER', 'TEAM_LEAD']),
});

export const assignTeamSchema = z.object({
    teamId: z.string().uuid('Invalid team ID'),
    userId: z.string().uuid('Invalid user ID'),
    role: z.enum(['MAKER', 'CHECKER', 'TEAM_LEAD']),
});

// ITR JSON upload validator
export const uploadITRJsonSchema = z.object({
    fileUrl: z.string().url('Invalid file URL'),
});

// Pagination validators
export const paginationSchema = z.object({
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(20),
});
