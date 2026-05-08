/**
 * @fileoverview Product routes for the Inventory Management API.
 * Defines all product-related endpoints with middleware.
 * @module routes/products
 */

'use strict';

const express = require('express');
const router = express.Router();

const productController = require('../controllers/productController');
const { validate, createProductSchema, updateProductSchema, queryParamsSchema } = require('../middleware/validation');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');
const { bulkRateLimiter, readRateLimiter } = require('../middleware/rateLimiter');

/**
 * @route   GET /api/v1/products
 * @desc    Get all products with pagination, search, and filtering
 * @access  Public (with optional auth)
 * @query   {number} [page=1] - Page number
 * @query   {number} [limit=20] - Items per page
 * @query   {string} [search] - Search keyword
 * @query   {string} [sortBy] - Field to sort by
 * @query   {string} [sortOrder=asc] - Sort order (asc|desc)
 * @query   {string} [status] - Filter by status
 * @query   {string} [category] - Filter by category
 * @query   {string} [supplier] - Filter by supplier
 * @query   {number} [minPrice] - Minimum price
 * @query   {number} [maxPrice] - Maximum price
 * @query   {boolean} [lowStock=false] - Filter low stock items
 * @returns {Object} Paginated list of products with metadata
 */
router.get('/', readRateLimiter, productController.getAllProducts);

/**
 * @route   GET /api/v1/products/stats
 * @desc    Get product statistics
 * @access  Private (viewer+)
 */
router.get('/stats', authenticateToken, productController.getStats);

/**
 * @route   GET /api/v1/products/low-stock
 * @desc    Get products with low stock
 * @access  Private (viewer+)
 */
router.get('/low-stock', authenticateToken, productController.getLowStock);

/**
 * @route   GET /api/v1/products/critical-stock
 * @desc    Get products with critically low stock
 * @access  Private (viewer+)
 */
router.get('/critical-stock', authenticateToken, productController.getCriticalStock);

/**
 * @route   GET /api/v1/products/valuation
 * @desc    Get inventory valuation report
 * @access  Private (manager+)
 */
router.get('/valuation', authenticateToken, authorizeRoles(['admin', 'manager']), productController.getValuation);

/**
 * @route   POST /api/v1/products
 * @desc    Create a new product
 * @access  Private (manager+)
 * @body    {string} sku - Stock Keeping Unit (required)
 * @body    {string} name - Product name (required)
 * @body    {string} [description] - Product description
 * @body    {string} category - Product category (required)
 * @body    {number} [quantity=0] - Initial quantity
 * @body    {number} unitPrice - Price per unit (required)
 * @body    {string} [supplier] - Supplier name
 * @body    {number} [reorderLevel=10] - Reorder threshold
 * @body    {string} [location] - Storage location
 * @body    {string} [status=active] - Product status
 * @body    {string[]} [tags] - Product tags
 */
router.post(
  '/',
  authenticateToken,
  authorizeRoles(['admin', 'manager']),
  validate(createProductSchema, 'body'),
  productController.createProduct
);

/**
 * @route   POST /api/v1/products/import
 * @desc    Import products from CSV or JSON
 * @access  Private (manager+)
 * @body    {File} file - CSV or JSON file
 * @body    {string} [format=csv] - Import format
 */
router.post(
  '/import',
  authenticateToken,
  authorizeRoles(['admin', 'manager']),
  bulkRateLimiter,
  productController.importProducts
);

/**
 * @route   GET /api/v1/products/export
 * @desc    Export products to CSV or JSON
 * @access  Private (manager+)
 * @query   {string} [format=csv] - Export format (csv|json)
 * @query   {string} [category] - Filter by category
 * @query   {string} [status] - Filter by status
 */
router.get(
  '/export',
  authenticateToken,
  authorizeRoles(['admin', 'manager']),
  bulkRateLimiter,
  productController.exportProducts
);

/**
 * @route   GET /api/v1/products/search/:keyword
 * @desc    Search products by keyword
 * @access  Public
 * @param   {string} keyword - Search term
 */
router.get('/search/:keyword', productController.searchProducts);

/**
 * @route   GET /api/v1/products/:id
 * @desc    Get a single product by ID
 * @access  Public
 * @param   {string} id - Product ID (prod_XXXXXXX format)
 */
router.get('/:id', productController.getProductById);

/**
 * @route   PUT /api/v1/products/:id
 * @desc    Update an existing product
 * @access  Private (manager+)
 * @param   {string} id - Product ID
 */
router.put(
  '/:id',
  authenticateToken,
  authorizeRoles(['admin', 'manager']),
  validate(updateProductSchema, 'body'),
  productController.updateProduct
);

/**
 * @route   DELETE /api/v1/products/:id
 * @desc    Delete a product
 * @access  Private (admin only)
 * @param   {string} id - Product ID
 */
router.delete(
  '/:id',
  authenticateToken,
  authorizeRoles(['admin']),
  productController.deleteProduct
);

/**
 * @route   POST /api/v1/products/:id/adjust-stock
 * @desc    Directly adjust stock quantity for a product
 * @access  Private (manager+)
 * @param   {string} id - Product ID
 * @body    {number} quantity - New quantity
 * @body    {string} [reason] - Adjustment reason
 */
router.post(
  '/:id/adjust-stock',
  authenticateToken,
  authorizeRoles(['admin', 'manager']),
  productController.adjustStock
);

module.exports = router;