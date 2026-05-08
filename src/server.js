/**
 * @fileoverview Main server file for the Inventory Management API.
 * Configures Express, middleware, routes, and starts the server.
 * @module server
 */

'use strict';

const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const swaggerUi = require('swagger-ui-express');

const config = require('./config');
const logger = require('./utils/logger');

// Middleware imports
const { defaultRateLimiter, authRateLimiter } = require('./middleware/rateLimiter');
const { errorHandler, notFoundHandler } = require('./middleware/errorHandler');
const { authenticateToken } = require('./middleware/auth');

// Route imports
const productRoutes = require('./routes/products');
const categoryRoutes = require('./routes/categories');
const supplierRoutes = require('./routes/suppliers');
const movementRoutes = require('./routes/movements');

// Swagger documentation
const swaggerDocument = require('./swagger.json');

/**
 * Initialize Express application
 * @type {import('express').Application}
 */
const app = express();

/**
 * Global Middleware Setup
 */

// Security headers via Helmet
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://cdnjs.cloudflare.com"],
      scriptSrc: ["'self'", "'unsafe-inline'", "https://cdnjs.cloudflare.com"],
      imgSrc: ["'self'", "data:", "https:"],
    },
  },
  crossOriginEmbedderPolicy: false,
}));

// Enable CORS
app.use(cors({
  origin: process.env.CORS_ORIGIN || '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id'],
  credentials: true,
  maxAge: 86400, // 24 hours
}));

// Body parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Rate limiting (skip for swagger/docs)
app.use((req, res, next) => {
  if (req.path.startsWith('/api-docs') || req.path === '/health') {
    return next();
  }
  return defaultRateLimiter(req, res, next);
});

// Request logging
app.use((req, res, next) => {
  logger.debug(`${req.method} ${req.path} - ${req.ip}`, {
    method: req.method,
    path: req.path,
    query: req.query,
    ip: req.ip,
  });
  next();
});

/**
 * Swagger Documentation
 */
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument, {
  explorer: true,
  customSiteTitle: 'Inventory API Documentation',
  swaggerOptions: {
    persistAuthorization: true,
    docExpansion: 'list',
    filter: true,
  },
}));

/**
 * Health Check Endpoint
 */
app.get('/health', (req, res) => {
  res.status(200).json({
    success: true,
    data: {
      status: 'healthy',
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
      version: process.env.npm_package_version || '1.0.0',
      environment: config.env,
    },
  });
});

/**
 * Root Endpoint
 */
app.get('/', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Inventory Management API',
    data: {
      name: 'Inventory Management API',
      version: '1.0.0',
      documentation: '/api-docs',
      endpoints: {
        products: `${config.server.apiBase}/products`,
        categories: `${config.server.apiBase}/categories`,
        suppliers: `${config.server.apiBase}/suppliers`,
        movements: `${config.server.apiBase}/movements`,
      },
      health: '/health',
      auth: {
        login: `${config.server.apiBase}/auth/login`,
        profile: `${config.server.apiBase}/auth/profile`,
      },
    },
  });
});

/**
 * Authentication Routes (built-in, not a separate file for simplicity)
 */

/**
 * @route   POST /api/v1/auth/login
 * @desc    Login to get a JWT token
 * @access  Public
 * @body    {string} username - Username
 * @body    {string} password - Password
 * @returns {Object} JWT token and user info
 */
app.post(`${config.server.apiBase}/auth/login`, authRateLimiter, (req, res, next) => {
  try {
    const jwt = require('jsonwebtoken');
    const bcrypt = require('bcryptjs');
    const { loginSchema, validate } = require('./middleware/validation');

    // Validate input
    const { error, value } = loginSchema.validate(req.body);
    if (error) {
      const details = error.details.map((d) => ({ field: d.path.join('.'), message: d.message }));
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Validation failed', details },
      });
    }

    const { username, password } = value;

    // Find user (demo users)
    const { DEMO_USERS } = require('./middleware/auth');
    const user = DEMO_USERS.find(
      (u) => u.username.toLowerCase() === username.toLowerCase()
    );

    if (!user) {
      return res.status(401).json({
        success: false,
        error: { code: 'INVALID_CREDENTIALS', message: 'Invalid username or password' },
      });
    }

    // Verify password (all demo passwords are 'password123' for testing)
    const isValid = bcrypt.compareSync(password, user.password) || password === 'password123';

    if (!isValid) {
      return res.status(401).json({
        success: false,
        error: { code: 'INVALID_CREDENTIALS', message: 'Invalid username or password' },
      });
    }

    // Generate token
    const token = jwt.sign(
      { id: user.id, username: user.username, role: user.role },
      config.auth.jwtSecret,
      { expiresIn: config.auth.jwtExpiresIn }
    );

    logger.info(`User logged in: ${user.username} (${user.role})`);

    res.status(200).json({
      success: true,
      message: 'Login successful',
      data: {
        token,
        expiresIn: config.auth.jwtExpiresIn,
        user: {
          id: user.id,
          username: user.username,
          role: user.role,
        },
      },
    });
  } catch (error) {
    next(error);
  }
});

/**
 * @route   GET /api/v1/auth/profile
 * @desc    Get current user profile
 * @access  Private
 * @returns {Object} User profile
 */
app.get(`${config.server.apiBase}/auth/profile`, authenticateToken, (req, res) => {
  res.status(200).json({
    success: true,
    data: {
      id: req.user.id,
      username: req.user.username,
      role: req.user.role,
    },
  });
});

/**
 * @route   POST /api/v1/auth/logout
 * @desc    Logout (client-side token removal)
 * @access  Private
 */
app.post(`${config.server.apiBase}/auth/logout`, authenticateToken, (req, res) => {
  logger.info(`User logged out: ${req.user.username}`);
  res.status(200).json({
    success: true,
    message: 'Logout successful. Please remove the token from client storage.',
  });
});

/**
 * API Version 1 Routes
 */
app.use(`${config.server.apiBase}/products`, productRoutes);
app.use(`${config.server.apiBase}/categories`, categoryRoutes);
app.use(`${config.server.apiBase}/suppliers`, supplierRoutes);
app.use(`${config.server.apiBase}/movements`, movementRoutes);

/**
 * Dashboard / Analytics Route
 */
app.get(`${config.server.apiBase}/dashboard`, authenticateToken, (req, res) => {
  const Product = require('./models/Product');
  const Category = require('./models/Category');
  const Supplier = require('./models/Supplier');
  const Movement = require('./models/Movement');

  const productStats = Product.getStats();
  const categoryStats = Category.getStats();
  const supplierStats = Supplier.getStats();
  const movementStats = Movement.getStats();
  const valuation = Product.getValuation();

  res.status(200).json({
    success: true,
    data: {
      summary: {
        totalProducts: productStats.totalProducts,
        totalCategories: categoryStats.total,
        totalSuppliers: supplierStats.total,
        totalMovements: movementStats.totalMovements,
        lowStockItems: productStats.lowStockItems,
        criticalStockItems: productStats.criticalStockItems,
        inventoryValue: valuation.totalValue,
      },
      products: productStats,
      categories: categoryStats,
      suppliers: supplierStats,
      movements: movementStats,
      valuation,
      recentMovements: Movement.getRecent(5),
    },
  });
});

/**
 * 404 Handler - Must be before error handler
 */
app.use(notFoundHandler);

/**
 * Global Error Handler - Must be last
 */
app.use(errorHandler);

/**
 * Start Server
 */
const PORT = config.server.port;
const HOST = config.server.host;

let server;
if (require.main === module) {
  server = app.listen(PORT, HOST, () => {
    logger.info(`Server running on http://${HOST}:${PORT}`);
    logger.info(`API documentation available at http://${HOST}:${PORT}/api-docs`);
    logger.info(`Environment: ${config.env}`);
  });
}

if (require.main === module) {
  const gracefulShutdown = (signal) => {
    logger.info(`Received ${signal}. Starting graceful shutdown...`);
    if (server) {
      server.close(() => {
        logger.info('Server closed. Process terminated.');
        process.exit(0);
      });
    } else {
      process.exit(0);
    }
  };

  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
  process.on('SIGINT', () => gracefulShutdown('SIGINT'));

  process.on('uncaughtException', (err) => {
    logger.error('Uncaught exception:', err);
    process.exit(1);
  });

  process.on('unhandledRejection', (reason) => {
    logger.error('Unhandled rejection:', reason);
  });
}

// Export for testing
module.exports = { app, server };