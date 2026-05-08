/**
 * @fileoverview Rate limiting middleware for API protection.
 * Uses express-rate-limit with configurable settings.
 * @module middleware/rateLimiter
 */

'use strict';

const rateLimit = require('express-rate-limit');
const config = require('../config');
const logger = require('../utils/logger');

/**
 * Default rate limiter configuration.
 * Applies to all API routes.
 *
 * @type {import('express-rate-limit').RateLimitRequestHandler}
 *
 * @example
 * // Apply to all routes
 * app.use(defaultRateLimiter);
 */
const defaultRateLimiter = rateLimit({
  windowMs: config.rateLimit.windowMs,
  max: config.rateLimit.max,
  standardHeaders: config.rateLimit.standardHeaders,
  legacyHeaders: config.rateLimit.legacyHeaders,

  /**
   * Custom handler for rate limit exceeded
   * @param {import('express').Request} req
   * @param {import('express').Response} res
   */
  handler: (req, res) => {
    logger.warn(`Rate limit exceeded for IP: ${req.ip} on ${req.path}`);

    res.status(429).json({
      success: false,
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Too many requests, please try again later.',
        retryAfter: Math.ceil(config.rateLimit.windowMs / 1000),
      },
      meta: {
        timestamp: new Date().toISOString(),
        path: req.path,
      },
    });
  },

  /**
   * Custom key generator for rate limiting
   * Uses authenticated user ID if available, falls back to IP address
   * @param {import('express').Request} req
   * @returns {string}
   */
  keyGenerator: (req) => {
    return req.user?.id || req.ip || 'anonymous';
  },

  /**
   * Skip rate limiting for health checks
   * @param {import('express').Request} req
   * @returns {boolean}
   */
  skip: (req) => {
    return req.path === '/health' || req.path === '/api/v1/health';
  },
});

/**
 * Stricter rate limiter for authentication endpoints.
 * Prevents brute force attacks on login/register routes.
 *
 * @type {import('express-rate-limit').RateLimitRequestHandler}
 *
 * @example
 * // Apply to auth routes
 * router.use('/auth/login', authRateLimiter);
 */
const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // 10 attempts per window
  standardHeaders: true,
  legacyHeaders: false,

  handler: (req, res) => {
    logger.warn(`Auth rate limit exceeded for IP: ${req.ip}`);

    res.status(429).json({
      success: false,
      error: {
        code: 'AUTH_RATE_LIMIT_EXCEEDED',
        message: 'Too many authentication attempts. Please try again in 15 minutes.',
        retryAfter: 900, // 15 minutes in seconds
      },
    });
  },

  keyGenerator: (req) => {
    // Use username if provided, otherwise IP
    return req.body?.username || req.ip || 'anonymous';
  },
});

/**
 * Rate limiter for bulk operations.
 * More restrictive due to higher resource usage.
 *
 * @type {import('express-rate-limit').RateLimitRequestHandler}
 *
 * @example
 * // Apply to bulk import/export
 * router.post('/products/import', bulkRateLimiter, importProducts);
 */
const bulkRateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 30, // 30 bulk operations per hour
  standardHeaders: true,
  legacyHeaders: false,

  handler: (req, res) => {
    logger.warn(`Bulk rate limit exceeded for IP: ${req.ip}`);

    res.status(429).json({
      success: false,
      error: {
        code: 'BULK_RATE_LIMIT_EXCEEDED',
        message: 'Bulk operation limit reached. Please try again in an hour.',
        retryAfter: 3600, // 1 hour in seconds
      },
    });
  },
});

/**
 * Lightweight rate limiter for read-heavy endpoints.
 * More permissive for GET requests.
 *
 * @type {import('express-rate-limit').RateLimitRequestHandler}
 */
const readRateLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 120, // 120 requests per minute
  standardHeaders: true,
  legacyHeaders: false,

  handler: (req, res) => {
    res.status(429).json({
      success: false,
      error: {
        code: 'READ_RATE_LIMIT_EXCEEDED',
        message: 'Too many read requests. Please slow down.',
        retryAfter: 60,
      },
    });
  },
});

module.exports = {
  defaultRateLimiter,
  authRateLimiter,
  bulkRateLimiter,
  readRateLimiter,
};