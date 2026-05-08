/**
 * @fileoverview Application configuration module.
 * Centralizes all configuration settings for the Inventory Management API.
 * @module config
 */

'use strict';

const path = require('path');

/**
 * Application configuration object
 * @typedef {Object} AppConfig
 * @property {Object} server - Server configuration
 * @property {Object} auth - Authentication configuration
 * @property {Object} rateLimit - Rate limiting configuration
 * @property {Object} pagination - Default pagination settings
 * @property {Object} inventory - Inventory-specific settings
 * @property {Object} storage - Data storage paths
 */

/**
 * Loads and returns the application configuration.
 * Uses environment variables with sensible defaults.
 * @returns {AppConfig} The application configuration
 */
const loadConfig = () => {
  const env = process.env.NODE_ENV || 'development';

  const config = {
    /** @type {string} Application environment */
    env,

    /** @type {boolean} Debug mode flag */
    debug: process.env.DEBUG === 'true' || env === 'development',

    server: {
      /** @type {number} Port to listen on */
      port: parseInt(process.env.PORT, 10) || 3000,

      /** @type {string} API base path with versioning */
      apiBase: '/api/v1',

      /** @type {string} Server hostname */
      host: process.env.HOST || '0.0.0.0',
    },

    auth: {
      /** @type {string} JWT secret for token signing */
      jwtSecret: process.env.JWT_SECRET || 'inventory-api-secret-key-dev-only',

      /** @type {string} JWT token expiration time */
      jwtExpiresIn: process.env.JWT_EXPIRES_IN || '24h',

      /** @type {string} Default admin username for demo */
      defaultUsername: process.env.DEFAULT_USERNAME || 'admin',

      /** @type {string} Default admin password for demo */
      defaultPassword: process.env.DEFAULT_PASSWORD || 'admin123',

      /** @type {number} Bcrypt salt rounds */
      saltRounds: 10,
    },

    rateLimit: {
      /** @type {number} Max requests per window */
      windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS, 10) || 15 * 60 * 1000, // 15 minutes

      /** @type {number} Max requests allowed per window */
      max: parseInt(process.env.RATE_LIMIT_MAX, 10) || 100,

      /** @type {boolean} Include rate limit info in headers */
      standardHeaders: true,

      /** @type {boolean} Include legacy rate limit headers */
      legacyHeaders: false,
    },

    pagination: {
      /** @type {number} Default page size */
      defaultLimit: 20,

      /** @type {number} Maximum allowed page size */
      maxLimit: 100,

      /** @type {number} Default page number */
      defaultPage: 1,
    },

    inventory: {
      /** @type {number} Default low stock threshold */
      lowStockThreshold: parseInt(process.env.LOW_STOCK_THRESHOLD, 10) || 10,

      /** @type {number} Default critical stock threshold */
      criticalStockThreshold: parseInt(process.env.CRITICAL_STOCK_THRESHOLD, 10) || 5,

      /** @type {string} Currency for pricing */
      currency: process.env.CURRENCY || 'USD',
    },

    storage: {
      /** @type {string} Path to data directory */
      dataDir: path.resolve(__dirname, '..', '..', 'data'),

      /** @type {string} Products data file */
      productsFile: 'products.json',

      /** @type {string} Categories data file */
      categoriesFile: 'categories.json',

      /** @type {string} Suppliers data file */
      suppliersFile: 'suppliers.json',

      /** @type {string} Movements data file */
      movementsFile: 'movements.json',

      /** @type {string} Users data file */
      usersFile: 'users.json',
    },

    logging: {
      /** @type {string} Log level */
      level: process.env.LOG_LEVEL || (env === 'development' ? 'debug' : 'info'),

      /** @type {string} Log file path */
      file: path.resolve(__dirname, '..', '..', 'logs', 'app.log'),
    },
  };

  return config;
};

/** @type {AppConfig} */
const config = loadConfig();

module.exports = config;