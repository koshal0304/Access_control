/**
 * Service Container (Dependency Injection)
 *
 * Lightweight dependency injection container for better testability
 * and loose coupling between services.
 *
 * @module config/container
 *
 * @example
 * // Get a singleton service instance
 * const authService = Container.get(AuthService);
 *
 * // Register a mock for testing
 * Container.register(AuthService, mockAuthService);
 *
 * // Reset container (useful in tests)
 * Container.reset();
 */

type Constructor<T> = new (...args: any[]) => T;
type Factory<T> = () => T;

interface ServiceEntry<T> {
    instance?: T;
    factory?: Factory<T>;
    singleton: boolean;
}

/**
 * Simple dependency injection container.
 * Supports singleton pattern and factory functions.
 */
export class Container {
    private static instances: Map<string, ServiceEntry<any>> = new Map();

    /**
     * Get or create a service instance.
     * Uses lazy initialization - instance is created on first access.
     *
     * @param ServiceClass - The service class to instantiate
     * @returns Service instance
     *
     * @example
     * const authService = Container.get(AuthService);
     */
    static get<T>(ServiceClass: Constructor<T>): T {
        const key = ServiceClass.name;

        if (!this.instances.has(key)) {
            this.instances.set(key, {
                instance: new ServiceClass(),
                singleton: true,
            });
        }

        const entry = this.instances.get(key)!;

        if (entry.singleton) {
            if (!entry.instance) {
                entry.instance = entry.factory ? entry.factory() : new ServiceClass();
            }
            return entry.instance;
        }

        return entry.factory ? entry.factory() : new ServiceClass();
    }

    /**
     * Register a service instance or factory.
     * Useful for testing or custom initialization.
     *
     * @param ServiceClass - The service class to register
     * @param instanceOrFactory - Instance or factory function
     * @param singleton - Whether to use singleton pattern (default: true)
     *
     * @example
     * // Register a mock
     * Container.register(AuthService, mockAuthService);
     *
     * // Register with factory
     * Container.register(AuthService, () => new AuthService(customConfig), true);
     */
    static register<T>(
        ServiceClass: Constructor<T>,
        instanceOrFactory: T | Factory<T>,
        singleton: boolean = true
    ): void {
        const key = ServiceClass.name;

        if (typeof instanceOrFactory === 'function') {
            this.instances.set(key, {
                factory: instanceOrFactory as Factory<T>,
                singleton,
            });
        } else {
            this.instances.set(key, {
                instance: instanceOrFactory,
                singleton,
            });
        }
    }

    /**
     * Check if a service is registered.
     *
     * @param ServiceClass - The service class to check
     * @returns True if registered
     */
    static has<T>(ServiceClass: Constructor<T>): boolean {
        return this.instances.has(ServiceClass.name);
    }

    /**
     * Remove a service from the container.
     *
     * @param ServiceClass - The service class to remove
     */
    static remove<T>(ServiceClass: Constructor<T>): void {
        this.instances.delete(ServiceClass.name);
    }

    /**
     * Reset the container - removes all registered services.
     * Primarily useful for testing.
     */
    static reset(): void {
        this.instances.clear();
    }

    /**
     * Create a scoped container for request-level dependencies.
     * Returns a new container instance that can be populated per-request.
     *
     * @returns New container instance
     */
    static createScope(): ScopedContainer {
        return new ScopedContainer();
    }
}

/**
 * Scoped container for request-level dependencies.
 * Does not share state with the global Container.
 */
export class ScopedContainer {
    private instances: Map<string, any> = new Map();

    get<T>(ServiceClass: Constructor<T>): T {
        const key = ServiceClass.name;

        if (!this.instances.has(key)) {
            // Fall back to global container if not found in scope
            if (Container.has(ServiceClass)) {
                return Container.get(ServiceClass);
            }
            this.instances.set(key, new ServiceClass());
        }

        return this.instances.get(key);
    }

    set<T>(ServiceClass: Constructor<T>, instance: T): void {
        this.instances.set(ServiceClass.name, instance);
    }
}

/**
 * Decorator for injecting dependencies into class properties.
 * Note: TypeScript decorators require experimentalDecorators.
 *
 * @param ServiceClass - The service class to inject
 * @returns Property decorator
 *
 * @example
 * class FilingController {
 *   @Inject(FilingService) filingService!: FilingService;
 * }
 */
export function Inject<T>(ServiceClass: Constructor<T>) {
    return function (_target: any, propertyKey: string) {
        Object.defineProperty(_target, propertyKey, {
            get() {
                return Container.get(ServiceClass);
            },
            enumerable: true,
            configurable: true,
        });
    };
}

export default Container;
