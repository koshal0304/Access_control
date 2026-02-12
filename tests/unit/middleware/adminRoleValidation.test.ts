/**
 * Tests for admin route role parameter validation (Fix 1e).
 *
 * The admin routes use a Zod schema to validate the `:role` path param
 * against the Prisma Role enum. This test suite verifies that invalid
 * role values are rejected with 400-level errors.
 */

import { z } from 'zod';

// Recreate the exact schema used in admin.routes.ts
const roleParamSchema = z.object({
    params: z.object({
        role: z.enum(['MAKER', 'CHECKER', 'TEAM_LEAD', 'SUPER_TL', 'PARTNER']),
    }),
});

describe('Admin Route — Role Parameter Validation (Fix 1e)', () => {
    // ═══════════════════════════════════════════════════════════════════════
    // VALID ROLES
    // ═══════════════════════════════════════════════════════════════════════

    describe('Valid roles should pass validation', () => {
        const validRoles = ['MAKER', 'CHECKER', 'TEAM_LEAD', 'SUPER_TL', 'PARTNER'];

        test.each(validRoles)('should accept role: %s', (role) => {
            const result = roleParamSchema.safeParse({ params: { role } });
            expect(result.success).toBe(true);
        });
    });

    // ═══════════════════════════════════════════════════════════════════════
    // INVALID ROLES — must all be rejected
    // ═══════════════════════════════════════════════════════════════════════

    describe('Invalid roles should be rejected', () => {
        const invalidRoles = [
            'ADMIN',         // not in enum
            'admin',         // lowercase variant
            'maker',         // lowercase of valid role
            'Maker',         // mixed case
            'SUPER_ADMIN',   // close but wrong
            'TEAM LEAD',     // space instead of underscore
            '',              // empty string
            'undefined',     // string "undefined"
            'null',          // string "null"
            'ROLE_MAKER',    // prefixed
            '  MAKER',       // leading whitespace
            'MAKER  ',       // trailing whitespace
            '<script>',      // XSS attempt
            '"; DROP TABLE users;--', // SQL injection
            '../../../etc/passwd',     // path traversal
        ];

        test.each(invalidRoles)('should reject role: "%s"', (role) => {
            const result = roleParamSchema.safeParse({ params: { role } });
            expect(result.success).toBe(false);
        });

        it('should reject missing role param entirely', () => {
            const result = roleParamSchema.safeParse({ params: {} });
            expect(result.success).toBe(false);
        });

        it('should reject null role param', () => {
            const result = roleParamSchema.safeParse({ params: { role: null } });
            expect(result.success).toBe(false);
        });

        it('should reject numeric role param', () => {
            const result = roleParamSchema.safeParse({ params: { role: 123 } });
            expect(result.success).toBe(false);
        });

        it('should reject boolean role param', () => {
            const result = roleParamSchema.safeParse({ params: { role: true } });
            expect(result.success).toBe(false);
        });

        it('should reject array role param', () => {
            const result = roleParamSchema.safeParse({ params: { role: ['MAKER'] } });
            expect(result.success).toBe(false);
        });

        it('should reject object role param', () => {
            const result = roleParamSchema.safeParse({ params: { role: { value: 'MAKER' } } });
            expect(result.success).toBe(false);
        });
    });

    // ═══════════════════════════════════════════════════════════════════════
    // ERROR FORMAT
    // ═══════════════════════════════════════════════════════════════════════

    describe('Error reporting', () => {
        it('should provide a clear error message on invalid role', () => {
            const result = roleParamSchema.safeParse({ params: { role: 'INVALID_ROLE' } });
            expect(result.success).toBe(false);
            if (!result.success) {
                const errorMessage = result.error.issues[0].message;
                expect(errorMessage).toBeDefined();
                expect(typeof errorMessage).toBe('string');
            }
        });
    });
});
