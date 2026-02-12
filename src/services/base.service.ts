/**
 * Base Service Class
 *
 * Abstract base class providing common functionality for all services.
 * Includes audit logging wrapper, pagination helper, and error handling.
 *
 * @module services/base
 *
 * @example
 * class FilingService extends BaseService {
 *   async createFiling(userId: string, data: CreateFilingDto) {
 *     return this.withAudit(
 *       async () => {
 *         // Business logic here
 *       },
 *       { userId, action: 'CREATE', resource: 'Filing' }
 *     );
 *   }
 * }
 */

import { logger } from '../config/logger.config';
import { AuditService } from './audit.service';
import { ActionType } from '@prisma/client';

/**
 * Parameters for audit logging
 */
export interface AuditParams {
    userId: string;
    action: ActionType;
    resource: string;
    resourceId?: string;
    changes?: Record<string, any>;
    ipAddress?: string;
    userAgent?: string;
}

/**
 * Options for paginated queries
 */
export interface PaginationOptions {
    page: number;
    limit: number;
}

/**
 * Result wrapper for paginated data
 */
export interface PaginatedResult<T> {
    items: T[];
    pagination: {
        page: number;
        limit: number;
        total: number;
        totalPages: number;
    };
}

/**
 * Service operation result with typed success/error states
 */
export type ServiceResult<T> =
    | { success: true; data: T }
    | { success: false; error: string; code?: string };

/**
 * Abstract base class for all services.
 * Provides common patterns and utilities.
 */
export abstract class BaseService {
    protected auditService: AuditService;
    protected serviceName: string;

    constructor(auditService?: AuditService) {
        this.auditService = auditService || new AuditService();
        this.serviceName = this.constructor.name;
    }

    /**
     * Wrap an operation with audit logging.
     * Automatically logs the action after successful completion.
     *
     * @param operation - Async function to execute
     * @param auditParams - Audit log parameters
     * @returns Result of the operation
     *
     * @example
     * async createFiling(userId: string, data: CreateFilingDto) {
     *   return this.withAudit(
     *     async () => {
     *       const filing = await prisma.filing.create({ data });
     *       return filing;
     *     },
     *     {
     *       userId,
     *       action: 'CREATE',
     *       resource: 'Filing',
     *     }
     *   );
     * }
     */
    protected async withAudit<T>(
        operation: () => Promise<T>,
        auditParams: AuditParams
    ): Promise<T> {
        try {
            const result = await operation();

            // Extract resourceId from result if not provided
            const resourceId =
                auditParams.resourceId ||
                (result && typeof result === 'object' && 'id' in result
                    ? (result as { id: string }).id
                    : 'unknown');

            this.auditService.logAction({
                ...auditParams,
                resourceId,
                success: true,
            });

            return result;
        } catch (error) {
            this.auditService.logAction({
                ...auditParams,
                resourceId: auditParams.resourceId || 'unknown',
                success: false,
                errorMessage: error instanceof Error ? error.message : 'Unknown error',
            });
            throw error;
        }
    }

    /**
     * Build pagination metadata from query results.
     *
     * @param total - Total number of items
     * @param options - Pagination options (page, limit)
     * @returns Pagination metadata object
     *
     * @example
     * const [total, items] = await Promise.all([
     *   prisma.filing.count({ where }),
     *   prisma.filing.findMany({ where, skip, take: limit }),
     * ]);
     * return this.buildPaginatedResult(items, total, { page, limit });
     */
    protected buildPaginatedResult<T>(
        items: T[],
        total: number,
        options: PaginationOptions
    ): PaginatedResult<T> {
        return {
            items,
            pagination: {
                page: options.page,
                limit: options.limit,
                total,
                totalPages: Math.ceil(total / options.limit),
            },
        };
    }

    /**
     * Calculate pagination skip value.
     *
     * @param page - Current page number (1-indexed)
     * @param limit - Items per page
     * @returns Number of items to skip
     */
    protected calculateSkip(page: number, limit: number): number {
        return (page - 1) * limit;
    }

    /**
     * Wrap an operation result in a ServiceResult type.
     * Provides consistent success/error handling.
     *
     * @param operation - Async function to execute
     * @returns ServiceResult with success or error
     *
     * @example
     * const result = await this.wrapResult(async () => {
     *   return await this.createFiling(data);
     * });
     *
     * if (result.success) {
     *   return result.data;
     * } else {
     *   throw new Error(result.error);
     * }
     */
    protected async wrapResult<T>(
        operation: () => Promise<T>
    ): Promise<ServiceResult<T>> {
        try {
            const data = await operation();
            return { success: true, data };
        } catch (error) {
            const message = error instanceof Error ? error.message : 'Unknown error';
            logger.error(`${this.serviceName} error: ${message}`);
            return { success: false, error: message };
        }
    }

    /**
     * Log a service-level message with the service name prefix.
     *
     * @param level - Log level (info, warn, error, debug)
     * @param message - Log message
     * @param meta - Additional metadata
     */
    protected log(
        level: 'info' | 'warn' | 'error' | 'debug',
        message: string,
        meta?: Record<string, any>
    ): void {
        const prefixedMessage = `[${this.serviceName}] ${message}`;
        logger[level](prefixedMessage, meta);
    }
}
