/**
 * @fileoverview Global error handling middleware.
 * Provides centralized error processing with structured responses and logging.
 * @module middleware/errorHandler
 */

'use strict';

const logger = require('../utils/logger');

/**
 * Application error classes
 */

/**
 * Base application error class
 * @extends Error
 */
class AppError extends Error {
  /**
   * @param {string} message - Error message
   * @param {number} statusCode - HTTP status code
   * @param {string} code - Error code for client reference
   */
  constructor(message, statusCode = 500, code = 'INTERNAL_ERROR') {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * Not Found error - 404
 * @extends AppError
 */
class NotFoundError extends AppError {
  /**
   * @param {string} resource - Resource name that was not found
   * @param {string} identifier - Identifier used to lookup the resource
   */
  constructor(resource = 'Resource', identifier = '') {
    const message = identifier
      ? `${resource} not found with identifier: ${identifier}`
      : `${resource} not found`;
    super(message, 404, 'NOT_FOUND');
    this.name = 'NotFoundError';
  }
}

/**
 * Conflict error - 409
 * @extends AppError
 */
class ConflictError extends AppError {
  /**
   * @param {string} message - Error message
   */
  constructor(message = 'Resource conflict detected') {
    super(message, 409, 'CONFLICT');
    this.name = 'ConflictError';
  }
}

/**
 * Bad Request error - 400
 * @extends AppError
 */
class BadRequestError extends AppError {
  /**
   * @param {string} message - Error message
   */
  constructor(message = 'Bad request') {
    super(message, 400, 'BAD_REQUEST');
    this.name = 'BadRequestError';
  }
}

/**
 * Unauthorized error - 401
 * @extends AppError
 */
class UnauthorizedError extends AppError {
  /**
   * @param {string} message - Error message
   */
  constructor(message = 'Unauthorized') {
    super(message, 401, 'UNAUTHORIZED');
    this.name = 'UnauthorizedError';
  }
}

/**
 * Forbidden error - 403
 * @extends AppError
 */
class ForbiddenError extends AppError {
  /**
   * @param {string} message - Error message
   */
  constructor(message = 'Forbidden') {
    super(message, 403, 'FORBIDDEN');
    this.name = 'ForbiddenError';
  }
}

/**
 * Builds a structured error response object.
 *
 * @param {Error} err - The error object
 * @returns {Object} Structured error response
 */
const buildErrorResponse = (err) => {
  const response = {
    success: false,
    error: {
      code: err.code || 'INTERNAL_ERROR',
      message: err.message || 'An unexpected error occurred',
    },
    meta: {
      timestamp: new Date().toISOString(),
    },
  };

  // Include validation details if available
  if (err.details && Array.isArray(err.details)) {
    response.error.details = err.details;
  }

  // Include stack trace in development
  if (process.env.NODE_ENV === 'development') {
    response.error.stack = err.stack?.split('\n');
  }

  return response;
};

/**
 * Global error handling middleware.
 * Catches all errors and returns structured JSON responses.
 *
 * @param {Error} err - Error object
 * @param {import('express').Request} req - Express request
 * @param {import('express').Response} res - Express response
 * @param {import('express').NextFunction} next - Express next
 * @returns {void}
 *
 * @example
 * // Must be registered after all other middleware and routes
 * app.use(errorHandler);
 */
const errorHandler = (err, req, res, next) => {
  // Log the error
  logger.error('Error occurred:', {
    message: err.message,
    name: err.name,
    code: err.code,
    path: req.path,
    method: req.method,
    ip: req.ip,
    stack: err.stack,
  });

  // Handle known operational errors
  if (err.isOperational) {
    return res.status(err.statusCode).json(buildErrorResponse(err));
  }

  // Handle JWT errors
  if (err.name === 'JsonWebTokenError') {
    return res.status(401).json({
      success: false,
      error: {
        code: 'INVALID_TOKEN',
        message: 'Invalid authentication token provided.',
      },
      meta: { timestamp: new Date().toISOString() },
    });
  }

  if (err.name === 'TokenExpiredError') {
    return res.status(401).json({
      success: false,
      error: {
        code: 'TOKEN_EXPIRED',
        message: 'Authentication token has expired. Please login again.',
      },
      meta: { timestamp: new Date().toISOString() },
    });
  }

  // Handle validation errors (Joi)
  if (err.name === 'ValidationError' && err.statusCode) {
    return res.status(err.statusCode).json(buildErrorResponse(err));
  }

  // Handle syntax errors (e.g., malformed JSON)
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'INVALID_JSON',
        message: 'Invalid JSON in request body.',
      },
      meta: { timestamp: new Date().toISOString() },
    });
  }

  // Handle 404 for undefined routes
  if (err.name === 'NotFoundError' || err.code === 'NOT_FOUND') {
    return res.status(404).json(buildErrorResponse(err));
  }

  // For all other errors, return 500 without leaking details in production
  const statusCode = err.statusCode || 500;

  if (process.env.NODE_ENV === 'production') {
    return res.status(statusCode).json({
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An internal server error occurred.',
      },
      meta: { timestamp: new Date().toISOString() },
    });
  }

  // In development, return full error details
  return res.status(statusCode).json(buildErrorResponse(err));
};

/**
 * 404 route handler middleware.
 * Catches requests to undefined routes.
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
const notFoundHandler = (req, res, next) => {
  const error = new NotFoundError('Route', `${req.method} ${req.path}`);
  next(error);
};

module.exports = {
  errorHandler,
  notFoundHandler,
  AppError,
  NotFoundError,
  ConflictError,
  BadRequestError,
  UnauthorizedError,
  ForbiddenError,
};