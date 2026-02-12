/**
 * Services Barrel Export
 *
 * Central export point for all service classes.
 * Provides clean imports throughout the application.
 *
 * @example
 * import { AuthService, FilingService, ClientService } from '@/services';
 *
 * @module services
 */

// Core Authentication & Authorization
export { AuthService } from './auth.service';
export { AuthorizationService } from './authorization.service';
export { TokenService } from './token.service';
export { PasswordService } from './password.service';

// Business Domain Services
export { FilingService } from './filing.service';
export { ClientService } from './client.service';

// Communication Services
export { EmailService } from './email.service';

// Data Processing Services
export { ReconciliationService } from './reconciliation.service';
export { AnalyticsService } from './analytics.service';

// Admin & Audit Services
export { PermissionAdminService } from './permissionAdmin.service';
export { AuditService } from './audit.service';

// Base Service Class
export { BaseService, PaginatedResult, ServiceResult, AuditParams, PaginationOptions } from './base.service';

