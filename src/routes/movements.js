/**
 * @fileoverview Stock Movement routes for the Inventory Management API.
 * @module routes/movements
 */

'use strict';

const express = require('express');
const router = express.Router();

const movementController = require('../controllers/movementController');
const { validate, stockMovementSchema, queryParamsSchema } = require('../middleware/validation');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');
const { readRateLimiter, bulkRateLimiter } = require('../middleware/rateLimiter');

/**
 * @route   GET /api/v1/movements
 * @desc    Get all stock movements with filtering
 * @access  Private (viewer+)
 * @query   {number} [page=1] - Page number
 * @query   {number} [limit=20] - Items per page
 * @query   {string} [productId] - Filter by product
 * @query   {string} [type] - Filter by type (in|out|adjustment|transfer|return)
 * @query   {string} [startDate] - Start date (ISO 8601)
 * @query   {string} [endDate] - End date (ISO 8601)
 * @query   {string} [reference] - Filter by reference
 */
router.get(
  '/',
  authenticateToken,
  readRateLimiter,
  movementController.getAllMovements
);

/**
 * @route   GET /api/v1/movements/stats
 * @desc    Get movement statistics
 * @access  Private (manager+)
 */
router.get(
  '/stats',
  authenticateToken,
  authorizeRoles(['admin', 'manager']),
  movementController.getStats
);

/**
 * @route   GET /api/v1/movements/recent
 * @desc    Get recent movements
 * @access  Private (viewer+)
 * @query   {number} [limit=10] - Number of recent movements
 */
router.get(
  '/recent',
  authenticateToken,
  movementController.getRecentMovements
);

/**
 * @route   POST /api/v1/movements
 * @desc    Create a new stock movement
 * @access  Private (manager+)
 * @body    {string} productId - Product ID (required)
 * @body    {string} type - Movement type: in|out|adjustment|transfer|return (required)
 * @body    {number} quantity - Movement quantity (required)
 * @body    {string} [reason] - Reason for movement
 * @body    {string} [reference] - Reference number
 * @body    {string} [notes] - Additional notes
 * @body    {string} [sourceLocation] - Source location (transfers)
 * @body    {string} [destinationLocation] - Destination location (transfers)
 */
router.post(
  '/',
  authenticateToken,
  authorizeRoles(['admin', 'manager']),
  bulkRateLimiter,
  validate(stockMovementSchema, 'body'),
  movementController.createMovement
);

/**
 * @route   GET /api/v1/movements/:id
 * @desc    Get a movement by ID
 * @access  Private (viewer+)
 * @param   {string} id - Movement ID (mov_XXXXXXX)
 */
router.get('/:id', authenticateToken, movementController.getMovementById);

/**
 * @route   GET /api/v1/movements/product/:productId
 * @desc    Get movements for a specific product
 * @access  Private (viewer+)
 * @param   {string} productId - Product ID
 */
router.get(
  '/product/:productId',
  authenticateToken,
  movementController.getProductMovements
);

module.exports = router;