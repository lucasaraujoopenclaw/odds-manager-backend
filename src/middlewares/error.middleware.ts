import { Request, Response, NextFunction } from 'express';
import { Error as MongooseError } from 'mongoose';
import { env, isDevelopment } from '../config/environment';

export interface AppError extends Error {
  statusCode?: number;
  isOperational?: boolean;
}

export class ErrorMiddleware {
  /**
   * Global error handler middleware
   */
  public static handle(error: AppError, req: Request, res: Response, next: NextFunction): void {
    let err = { ...error };
    err.message = error.message;

    // Log error
    console.error('Error:', error);

    // Mongoose bad ObjectId
    if (error.name === 'CastError') {
      const message = 'Resource not found';
      err = ErrorMiddleware.createAppError(message, 404);
    }

    // Mongoose duplicate key
    if (error.name === 'MongoServerError' && (error as any).code === 11000) {
      const message = 'Duplicate field value entered';
      err = ErrorMiddleware.createAppError(message, 400);
    }

    // Mongoose validation error
    if (error.name === 'ValidationError') {
      const mongooseError = error as MongooseError.ValidationError;
      const message = Object.values(mongooseError.errors).map(val => val.message).join(', ');
      err = ErrorMiddleware.createAppError(message, 400);
    }

    // JWT errors
    if (error.name === 'JsonWebTokenError') {
      const message = 'Invalid token';
      err = ErrorMiddleware.createAppError(message, 401);
    }

    if (error.name === 'TokenExpiredError') {
      const message = 'Token expired';
      err = ErrorMiddleware.createAppError(message, 401);
    }

    // Send error response
    res.status(err.statusCode || 500).json({
      success: false,
      message: err.message || 'Internal Server Error',
      ...(isDevelopment && {
        error: err,
        stack: err.stack
      })
    });
  }

  /**
   * Handle async errors
   */
  public static catchAsync(fn: Function) {
    return (req: Request, res: Response, next: NextFunction) => {
      Promise.resolve(fn(req, res, next)).catch(next);
    };
  }

  /**
   * Handle 404 errors
   */
  public static notFound(req: Request, res: Response, next: NextFunction): void {
    const error = ErrorMiddleware.createAppError(`Route ${req.originalUrl} not found`, 404);
    next(error);
  }

  /**
   * Create application error
   */
  public static createAppError(message: string, statusCode: number): AppError {
    const error = new Error(message) as AppError;
    error.statusCode = statusCode;
    error.isOperational = true;
    return error;
  }

  /**
   * Validation error handler
   */
  public static validationError(message: string): AppError {
    return ErrorMiddleware.createAppError(message, 400);
  }

  /**
   * Authentication error handler
   */
  public static authenticationError(message: string = 'Authentication failed'): AppError {
    return ErrorMiddleware.createAppError(message, 401);
  }

  /**
   * Authorization error handler
   */
  public static authorizationError(message: string = 'Access denied'): AppError {
    return ErrorMiddleware.createAppError(message, 403);
  }

  /**
   * Not found error handler
   */
  public static notFoundError(message: string = 'Resource not found'): AppError {
    return ErrorMiddleware.createAppError(message, 404);
  }

  /**
   * Conflict error handler
   */
  public static conflictError(message: string = 'Resource conflict'): AppError {
    return ErrorMiddleware.createAppError(message, 409);
  }

  /**
   * Too many requests error handler
   */
  public static tooManyRequestsError(message: string = 'Too many requests'): AppError {
    return ErrorMiddleware.createAppError(message, 429);
  }

  /**
   * Internal server error handler
   */
  public static internalServerError(message: string = 'Internal server error'): AppError {
    return ErrorMiddleware.createAppError(message, 500);
  }

  /**
   * Service unavailable error handler
   */
  public static serviceUnavailableError(message: string = 'Service unavailable'): AppError {
    return ErrorMiddleware.createAppError(message, 503);
  }
}

/**
 * Custom error classes
 */
export class ValidationError extends Error {
  public statusCode: number;
  public isOperational: boolean;

  constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
    this.statusCode = 400;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}

export class AuthenticationError extends Error {
  public statusCode: number;
  public isOperational: boolean;

  constructor(message: string = 'Authentication failed') {
    super(message);
    this.name = 'AuthenticationError';
    this.statusCode = 401;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}

export class AuthorizationError extends Error {
  public statusCode: number;
  public isOperational: boolean;

  constructor(message: string = 'Access denied') {
    super(message);
    this.name = 'AuthorizationError';
    this.statusCode = 403;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}

export class NotFoundError extends Error {
  public statusCode: number;
  public isOperational: boolean;

  constructor(message: string = 'Resource not found') {
    super(message);
    this.name = 'NotFoundError';
    this.statusCode = 404;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}

export class ConflictError extends Error {
  public statusCode: number;
  public isOperational: boolean;

  constructor(message: string = 'Resource conflict') {
    super(message);
    this.name = 'ConflictError';
    this.statusCode = 409;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}