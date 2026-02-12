/**
 * Type Definitions
 *
 * Central type definitions for the tax-automation-platform.
 * Provides strong typing throughout the application.
 *
 * @module types
 */

import { Role, FilingStatus, ActionType } from '@prisma/client';

// =============================================================================
// RE-EXPORTS FOR CONVENIENCE
// =============================================================================

export { Role, FilingStatus, ActionType } from '@prisma/client';

// =============================================================================
// AUTHENTICATION & AUTHORIZATION
// =============================================================================

/**
 * User payload included in JWT tokens.
 * Contains minimal information needed for authentication.
 */
export interface UserPayload {
    id: string;
    email: string;
    role: Role;
    sessionId: string;
}

/**
 * Extended user profile with permissions.
 * Returned when fetching current user details.
 */
export interface UserProfile extends UserPayload {
    firstName: string;
    lastName: string;
    isActive: boolean;
    permissions: Permission[];
}

/**
 * Authorization context for middleware and services.
 * Provides complete context for access control decisions.
 */
export interface AuthContext {
    userId: string;
    email: string;
    role: Role;
    sessionId: string;
    permissions?: Permission[];
    /** Client IDs the user has access to */
    accessibleClientIds?: string[];
    /** Whether user has global access (SUPER_TL, PARTNER) */
    hasGlobalAccess?: boolean;
}

/**
 * Permission definition from the database.
 */
export interface Permission {
    module: string;
    action: string;
}

/**
 * Result of an authorization check.
 */
export interface AuthResult {
    allowed: boolean;
    reason?: string;
    requiredRole?: Role[];
}

// =============================================================================
// CLIENT TYPES
// =============================================================================

/**
 * Minimal client summary for listings and references.
 */
export interface ClientSummary {
    id: string;
    name: string;
    pan: string;
    riskLevel: string;
}

/**
 * Full client details including assignments.
 */
export interface ClientDetails extends ClientSummary {
    email: string;
    phone?: string;
    address?: string;
    isActive: boolean;
    createdAt: Date;
    /** Personnel assigned to this client */
    assignments?: ClientAssignmentSummary[];
}

/**
 * Client assignment summary.
 */
export interface ClientAssignmentSummary {
    userId: string;
    userEmail: string;
    userName: string;
    role: Role;
    assignedAt: Date;
}

// =============================================================================
// FILING & WORKFLOW TYPES
// =============================================================================

/**
 * Minimal filing summary for listings.
 */
export interface FilingSummary {
    id: string;
    clientId: string;
    assessmentYear: string;
    financialYear: string;
    status: FilingStatus;
    client?: ClientSummary;
}

/**
 * Full filing details with workflow information.
 */
export interface FilingWithDetails extends FilingSummary {
    makerId: string | null;
    checkerId: string | null;
    teamLeadId: string | null;
    makerSubmittedAt: Date | null;
    checkerReviewedAt: Date | null;
    tlReviewedAt: Date | null;
    completedAt: Date | null;
}

/**
 * Workflow actions that can be performed on a filing.
 */
export type WorkflowAction = 'SUBMIT' | 'APPROVE' | 'REJECT';

/**
 * Definition of a workflow state transition.
 */
export interface WorkflowTransition {
    fromStatus: FilingStatus;
    toStatus: FilingStatus;
    allowedRoles: Role[];
    action: WorkflowAction;
}

/**
 * Input for performing a workflow action.
 */
export interface WorkflowActionInput {
    filingId: string;
    action: WorkflowAction;
    comments?: string;
}

// =============================================================================
// API RESPONSE TYPES
// =============================================================================

/**
 * Standard API response wrapper.
 * All API endpoints return this structure.
 *
 * @example
 * // Success response
 * { success: true, data: { ... }, message: 'Operation successful', timestamp: '...' }
 *
 * // Error response
 * { success: false, error: { code: 'AUTH_001', message: '...' }, timestamp: '...' }
 */
export interface ApiResponse<T = unknown> {
    success: boolean;
    data?: T;
    message?: string;
    timestamp?: string;
    error?: ApiError;
}

/**
 * API error details.
 */
export interface ApiError {
    code: string;
    message: string;
    details?: Record<string, unknown>;
}

/**
 * Paginated response wrapper.
 */
export interface PaginatedResponse<T> {
    items: T[];
    pagination: PaginationMetadata;
}

/**
 * Pagination metadata.
 */
export interface PaginationMetadata {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
}

/**
 * Pagination request options.
 */
export interface PaginationOptions {
    page: number;
    limit: number;
}

// =============================================================================
// SERVICE LAYER TYPES
// =============================================================================

/**
 * Typed result wrapper for service operations.
 * Provides consistent success/error handling without exceptions.
 *
 * @example
 * const result = await service.createFiling(data);
 * if (result.success) {
 *   console.log(result.data);
 * } else {
 *   console.error(result.error);
 * }
 */
export type ServiceResult<T> =
    | { success: true; data: T }
    | { success: false; error: string; code?: string };

/**
 * Helper to create a success result.
 */
export const successResult = <T>(data: T): ServiceResult<T> => ({
    success: true,
    data,
});

/**
 * Helper to create an error result.
 */
export const errorResult = (error: string, code?: string): ServiceResult<never> => ({
    success: false,
    error,
    code,
});

// =============================================================================
// ANALYTICS TYPES
// =============================================================================

/**
 * Work analytics summary.
 */
export interface WorkAnalytics {
    total: number;
    completed: number;
    completionRate: number | string;
    byStatus: Record<FilingStatus, number>;
    byRiskLevel: Record<string, number>;
}

/**
 * Personnel tracker analytics.
 */
export interface TrackerAnalytics {
    totalPersonnel: number;
    byRole: Record<string, number>;
    personnel: PersonnelAllocation[];
}

/**
 * Individual personnel allocation details.
 */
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

/**
 * Dashboard summary statistics.
 */
export interface DashboardSummary {
    totalClients: number;
    totalFilings: number;
    completedFilings: number;
    pendingFilings: number;
    thisMonthFilings: number;
    completionRate: number | string;
}

// =============================================================================
// UTILITY TYPES
// =============================================================================

/**
 * Make all properties in T optional and nullable.
 */
export type PartialNullable<T> = {
    [P in keyof T]?: T[P] | null;
};

/**
 * Extract the resolved type of a Promise.
 */
export type Awaited<T> = T extends Promise<infer U> ? U : T;

/**
 * Function type with context.
 */
export type ContextualHandler<TContext, TResult> = (context: TContext) => Promise<TResult>;

/**
 * Audit log input parameters.
 */
export interface AuditLogInput {
    userId: string;
    action: ActionType;
    resource: string;
    resourceId: string;
    changes?: Record<string, unknown>;
    ipAddress?: string;
    userAgent?: string;
    success?: boolean;
    errorMessage?: string;
}

