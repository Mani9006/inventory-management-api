/**
 * @fileoverview Authentication middleware for JWT-based access control.
 * Simulates user authentication using JSON Web Tokens.
 * @module middleware/auth
 */

'use strict';

const jwt = require('jsonwebtoken');
const config = require('../config');
const logger = require('../utils/logger');

/**
 * Default demo users for authentication simulation.
 * In production, these would be stored in a database with properly hashed passwords.
 * @type {Array<{id: string, username: string, password: string, role: string}>}
 */
const DEMO_USERS = [
  {
    id: 'usr_001',
    username: 'admin',
    password: '$2a$10$N9qo8uLOickgx2ZMRZoMyuMGUeH7nugNmVzDC.xOP7YiYXQeJ9Dey', // admin123
    role: 'admin',
  },
  {
    id: 'usr_002',
    username: 'manager',
    password: '$2a$10$N9qo8uLOickgx2ZMRZoMyuMGUeH7nugNmVzDC.xOP7YiYXQeJ9Dey', // manager123
    role: 'manager',
  },
  {
    id: 'usr_003',
    username: 'viewer',
    password: '$2a$10$N9qo8uLOickgx2ZMRZoMyuMGUeH7nugNmVzDC.xOP7YiYXQeJ9Dey', // viewer123
    role: 'viewer',
  },
];

/**
 * Authentication error class
 * @extends Error
 */
class AuthenticationError extends Error {
  /**
   * @param {string} message - Error message
   * @param {number} statusCode - HTTP status code
   */
  constructor(message, statusCode = 401) {
    super(message);
    this.name = 'AuthenticationError';
    this.statusCode = statusCode;
    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * Middleware to verify JWT token from the Authorization header.
 * Attaches the decoded user payload to req.user.
 *
 * @param {import('express').Request} req - Express request object
 * @param {import('express').Response} res - Express response object
 * @param {import('express').NextFunction} next - Express next function
 * @returns {void}
 *
 * @example
 * // Authorization: Bearer eyJhbGciOiJIUzI1NiIs...
 * app.use(authenticateToken);
 *
 * @example
 * // Route-specific authentication
 * router.get('/products', authenticateToken, getAllProducts);
 */
const authenticateToken = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader) {
      throw new AuthenticationError('Access denied. No authorization header provided.', 401);
    }

    const parts = authHeader.split(' ');

    if (parts.length !== 2 || parts[0] !== 'Bearer') {
      throw new AuthenticationError(
        'Invalid authorization format. Expected: Bearer <token>',
        401
      );
    }

    const token = parts[1];

    jwt.verify(token, config.auth.jwtSecret, (err, decoded) => {
      if (err) {
        if (err.name === 'TokenExpiredError') {
          return next(new AuthenticationError('Token has expired. Please login again.', 401));
        }
        if (err.name === 'JsonWebTokenError') {
          return next(new AuthenticationError('Invalid token provided.', 401));
        }
        return next(new AuthenticationError('Token verification failed.', 401));
      }

      req.user = decoded;
      logger.debug(`Authenticated user: ${decoded.username} (${decoded.role})`);
      next();
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Middleware to enforce role-based access control.
 * Must be used after authenticateToken.
 *
 * @param {string[]} allowedRoles - Array of roles permitted to access the route
 * @returns {import('express').RequestHandler} Express middleware function
 *
 * @example
 * // Admin-only route
 * router.delete('/products/:id', authenticateToken, authorizeRoles(['admin']), deleteProduct);
 *
 * @example
 * // Admin and manager access
 * router.post('/products', authenticateToken, authorizeRoles(['admin', 'manager']), createProduct);
 */
const authorizeRoles = (allowedRoles) => {
  /**
   * @param {import('express').Request} req
   * @param {import('express').Response} res
   * @param {import('express').NextFunction} next
   */
  return (req, res, next) => {
    try {
      if (!req.user) {
        throw new AuthenticationError('User not authenticated.', 401);
      }

      const userRole = req.user.role;

      if (!allowedRoles.includes(userRole)) {
        logger.warn(
          `Unauthorized access attempt by ${req.user.username} (${userRole}). Required: ${allowedRoles.join(', ')}`
        );
        throw new AuthenticationError(
          `Access denied. Required role(s): ${allowedRoles.join(', ')}`,
          403
        );
      }

      logger.debug(`Authorized role: ${userRole} for roles: ${allowedRoles.join(', ')}`);
      next();
    } catch (error) {
      next(error);
    }
  };
};

/**
 * Optional authentication middleware.
 * Attaches user to req if token is valid, but does not reject the request.
 * Useful for public endpoints that have enhanced features for logged-in users.
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
const optionalAuth = (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader) {
    return next();
  }

  const parts = authHeader.split(' ');

  if (parts.length !== 2 || parts[0] !== 'Bearer') {
    return next();
  }

  jwt.verify(parts[1], config.auth.jwtSecret, (err, decoded) => {
    if (!err) {
      req.user = decoded;
    }
    next();
  });
};

module.exports = {
  authenticateToken,
  authorizeRoles,
  optionalAuth,
  AuthenticationError,
  DEMO_USERS,
};