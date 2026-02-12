/**
 * Controllers Barrel Export
 *
 * Central export point for all controller classes.
 * Provides clean imports throughout the application.
 *
 * @example
 * import { AuthController, FilingController, ClientController } from '@/controllers';
 *
 * @module controllers
 */

// Authentication
export { AuthController } from './auth.controller';

// Core Business Logic
export { FilingController } from './filing.controller';
export { ClientController } from './client.controller';
export { DocumentController } from './document.controller';

// Communication
export { EmailController } from './email.controller';

// Data Processing
export { ReconciliationController } from './reconciliation.controller';
export { AnalyticsController } from './analytics.controller';

// Administration
export { PermissionAdminController } from './permissionAdmin.controller';
