/**
 * @fileoverview Supplier routes for the Inventory Management API.
 * @module routes/suppliers
 */

'use strict';

const express = require('express');
const router = express.Router();

const supplierController = require('../controllers/supplierController');
const { validate, createSupplierSchema, queryParamsSchema } = require('../middleware/validation');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');
const { readRateLimiter } = require('../middleware/rateLimiter');

/**
 * @route   GET /api/v1/suppliers
 * @desc    Get all suppliers with pagination
 * @access  Private (viewer+)
 * @query   {number} [page=1] - Page number
 * @query   {number} [limit=20] - Items per page
 * @query   {string} [search] - Search term
 * @query   {string} [status] - Filter by status
 * @query   {string} [sortBy] - Sort field
 * @query   {string} [sortOrder=asc] - Sort direction
 */
router.get(
  '/',
  authenticateToken,
  readRateLimiter,
  supplierController.getAllSuppliers
);

/**
 * @route   GET /api/v1/suppliers/stats
 * @desc    Get supplier statistics
 * @access  Private (manager+)
 */
router.get(
  '/stats',
  authenticateToken,
  authorizeRoles(['admin', 'manager']),
  supplierController.getStats
);

/**
 * @route   POST /api/v1/suppliers
 * @desc    Create a new supplier
 * @access  Private (manager+)
 * @body    {string} name - Supplier name (required)
 * @body    {string} [contactPerson] - Primary contact
 * @body    {string} [email] - Contact email
 * @body    {string} [phone] - Contact phone
 * @body    {Object} [address] - Address object
 * @body    {string} [paymentTerms] - Payment terms
 * @body    {number} [leadTime] - Lead time in days
 * @body    {number} [rating] - Rating 0-5
 * @body    {string} [status=active] - Supplier status
 * @body    {string} [notes] - Additional notes
 */
router.post(
  '/',
  authenticateToken,
  authorizeRoles(['admin', 'manager']),
  validate(createSupplierSchema, 'body'),
  supplierController.createSupplier
);

/**
 * @route   GET /api/v1/suppliers/:id
 * @desc    Get a supplier by ID with products
 * @access  Private (viewer+)
 * @param   {string} id - Supplier ID (sup_XXXXXXX)
 */
router.get('/:id', authenticateToken, supplierController.getSupplierById);

/**
 * @route   PUT /api/v1/suppliers/:id
 * @desc    Update a supplier
 * @access  Private (manager+)
 * @param   {string} id - Supplier ID
 */
router.put(
  '/:id',
  authenticateToken,
  authorizeRoles(['admin', 'manager']),
  supplierController.updateSupplier
);

/**
 * @route   DELETE /api/v1/suppliers/:id
 * @desc    Delete a supplier
 * @access  Private (admin only)
 * @param   {string} id - Supplier ID
 */
router.delete(
  '/:id',
  authenticateToken,
  authorizeRoles(['admin']),
  supplierController.deleteSupplier
);

/**
 * @route   GET /api/v1/suppliers/:id/products
 * @desc    Get products from a supplier
 * @access  Private (viewer+)
 * @param   {string} id - Supplier ID
 */
router.get(
  '/:id/products',
  authenticateToken,
  supplierController.getSupplierProducts
);

module.exports = router;