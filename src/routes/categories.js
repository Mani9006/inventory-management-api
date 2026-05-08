/**
 * @fileoverview Category routes for the Inventory Management API.
 * @module routes/categories
 */

'use strict';

const express = require('express');
const router = express.Router();

const categoryController = require('../controllers/categoryController');
const { validate, createCategorySchema, updateCategorySchema, queryParamsSchema } = require('../middleware/validation');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');
const { readRateLimiter } = require('../middleware/rateLimiter');

/**
 * @route   GET /api/v1/categories
 * @desc    Get all categories with pagination
 * @access  Public
 * @query   {number} [page=1] - Page number
 * @query   {number} [limit=20] - Items per page
 * @query   {string} [search] - Search term
 * @query   {string} [sortBy] - Sort field
 * @query   {string} [sortOrder=asc] - Sort direction
 */
router.get('/', readRateLimiter, categoryController.getAllCategories);

/**
 * @route   GET /api/v1/categories/stats
 * @desc    Get category statistics
 * @access  Private
 */
router.get('/stats', authenticateToken, categoryController.getStats);

/**
 * @route   POST /api/v1/categories
 * @desc    Create a new category
 * @access  Private (manager+)
 * @body    {string} name - Category name (required, unique)
 * @body    {string} [description] - Category description
 * @body    {string|null} [parent] - Parent category name
 * @body    {Object[]} [attributes] - Category attributes schema
 */
router.post(
  '/',
  authenticateToken,
  authorizeRoles(['admin', 'manager']),
  validate(createCategorySchema, 'body'),
  categoryController.createCategory
);

/**
 * @route   GET /api/v1/categories/:id
 * @desc    Get a category by ID with products
 * @access  Public
 * @param   {string} id - Category ID (cat_XXXXXXX)
 */
router.get('/:id', categoryController.getCategoryById);

/**
 * @route   PUT /api/v1/categories/:id
 * @desc    Update a category
 * @access  Private (manager+)
 * @param   {string} id - Category ID
 */
router.put(
  '/:id',
  authenticateToken,
  authorizeRoles(['admin', 'manager']),
  validate(updateCategorySchema, 'body'),
  categoryController.updateCategory
);

/**
 * @route   DELETE /api/v1/categories/:id
 * @desc    Delete a category
 * @access  Private (admin only)
 * @param   {string} id - Category ID
 */
router.delete(
  '/:id',
  authenticateToken,
  authorizeRoles(['admin']),
  categoryController.deleteCategory
);

/**
 * @route   GET /api/v1/categories/:id/products
 * @desc    Get products in a category
 * @access  Public
 * @param   {string} id - Category ID
 */
router.get('/:id/products', categoryController.getCategoryProducts);

module.exports = router;