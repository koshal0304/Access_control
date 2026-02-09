import { Response } from 'express';

export interface SuccessResponse<T = any> {
    success: true;
    data: T;
    message?: string;
    timestamp: string;
}

export interface ErrorResponse {
    success: false;
    error: {
        message: string;
        code?: string;
        details?: any;
    };
    timestamp: string;
}

export class ResponseUtil {
    static success<T>(
        res: Response,
        data: T,
        message?: string,
        statusCode: number = 200
    ): Response {
        const response: SuccessResponse<T> = {
            success: true,
            data,
            message,
            timestamp: new Date().toISOString(),
        };
        return res.status(statusCode).json(response);
    }

    static error(
        res: Response,
        message: string,
        statusCode: number = 500,
        code?: string,
        details?: any
    ): Response {
        const response: ErrorResponse = {
            success: false,
            error: {
                message,
                code,
                details,
            },
            timestamp: new Date().toISOString(),
        };
        return res.status(statusCode).json(response);
    }

    static created<T>(res: Response, data: T, message?: string): Response {
        return this.success(res, data, message, 201);
    }

    static noContent(res: Response): Response {
        return res.status(204).send();
    }
}
