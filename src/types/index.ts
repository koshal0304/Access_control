import { Role, FilingStatus } from '@prisma/client'; // Unused types removed

// User types
export interface UserPayload {
    id: string;
    email: string;
    role: Role;
    sessionId: string;
}

export interface UserProfile extends UserPayload {
    firstName: string;
    lastName: string;
    isActive: boolean;
    permissions: Permission[];
}

// Permission types
export interface Permission {
    module: string;
    action: string;
}

// Client types
export interface ClientSummary {
    id: string;
    name: string;
    pan: string;
    riskLevel: string;
}

// Filing types
export interface FilingSummary {
    id: string;
    clientId: string;
    assessmentYear: string;
    financialYear: string;
    status: FilingStatus;
    client?: ClientSummary;
}

export interface FilingWithDetails extends FilingSummary {
    makerId: string | null;
    checkerId: string | null;
    teamLeadId: string | null;
    makerSubmittedAt: Date | null;
    checkerReviewedAt: Date | null;
    tlReviewedAt: Date | null;
    completedAt: Date | null;
}

// Workflow types
export type WorkflowAction = 'SUBMIT' | 'APPROVE' | 'REJECT';

export interface WorkflowTransition {
    fromStatus: FilingStatus;
    toStatus: FilingStatus;
    allowedRoles: Role[];
    action: WorkflowAction;
}

// API Response types
export interface ApiResponse<T = any> {
    success: boolean;
    data?: T;
    message?: string;
    error?: {
        code: string;
        message: string;
        details?: any;
    };
}

export interface PaginatedResponse<T> {
    items: T[];
    pagination: {
        page: number;
        limit: number;
        total: number;
        totalPages: number;
    };
}

// Analytics types
export interface WorkAnalytics {
    total: number;
    completed: number;
    completionRate: number | string;
    byStatus: Record<FilingStatus, number>;
    byRiskLevel: Record<string, number>;
}

export interface TrackerAnalytics {
    totalPersonnel: number;
    byRole: Record<string, number>;
    personnel: PersonnelAllocation[];
}

export interface PersonnelAllocation {
    user: {
        id: string;
        email: string;
        firstName: string;
        lastName: string;
        role: Role;
    };
    team: {
        id: string;
        name: string;
    };
    assignedClients: number;
    pendingFilings: number;
}

export interface DashboardSummary {
    totalClients: number;
    totalFilings: number;
    completedFilings: number;
    pendingFilings: number;
    thisMonthFilings: number;
    completionRate: number | string;
}
