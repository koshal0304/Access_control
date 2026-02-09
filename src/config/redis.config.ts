import Redis from 'ioredis';
import { logger } from './logger.config';

const redisClient = new Redis({
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379'),
    password: process.env.REDIS_PASSWORD || undefined,
    db: parseInt(process.env.REDIS_DB || '0'),
    retryStrategy(times) {
        const delay = Math.min(times * 50, 2000);
        return delay;
    },
    maxRetriesPerRequest: 3,
});

redisClient.on('connect', () => {
    logger.info('✅ Redis connected successfully');
});

redisClient.on('error', (error) => {
    logger.error(`❌ Redis connection error: ${error.message}`);
});

redisClient.on('ready', () => {
    logger.info('🚀 Redis is ready');
});

export default redisClient;

// Cache utility class
export class CacheService {
    static async get<T>(key: string): Promise<T | null> {
        try {
            const data = await redisClient.get(key);
            return data ? JSON.parse(data) : null;
        } catch (error) {
            logger.error(`Cache GET error for key ${key}: ${error}`);
            return null;
        }
    }

    static async set(key: string, value: any, ttlSeconds?: number): Promise<void> {
        try {
            const serialized = JSON.stringify(value);
            if (ttlSeconds) {
                await redisClient.setex(key, ttlSeconds, serialized);
            } else {
                await redisClient.set(key, serialized);
            }
        } catch (error) {
            logger.error(`Cache SET error for key ${key}: ${error}`);
        }
    }

    static async delete(key: string): Promise<void> {
        try {
            await redisClient.del(key);
        } catch (error) {
            logger.error(`Cache DELETE error for key ${key}: ${error}`);
        }
    }

    static async deletePattern(pattern: string): Promise<void> {
        try {
            const keys = await redisClient.keys(pattern);
            if (keys.length > 0) {
                await redisClient.del(...keys);
            }
        } catch (error) {
            logger.error(`Cache DELETE PATTERN error for pattern ${pattern}: ${error}`);
        }
    }

    static async exists(key: string): Promise<boolean> {
        try {
            const result = await redisClient.exists(key);
            return result === 1;
        } catch (error) {
            logger.error(`Cache EXISTS error for key ${key}: ${error}`);
            return false;
        }
    }
}
