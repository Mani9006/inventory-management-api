/**
 * @fileoverview Supplier controller for managing suppliers.
 * @module controllers/supplierController
 */

'use strict';

const Supplier = require('../models/Supplier');
const Product = require('../models/Product');
const { paginate, sortItems } = require('../utils/paginator');
const logger = require('../utils/logger');
const { NotFoundError } = require('../middleware/errorHandler');

/**
 * @typedef {import('express').Request} Request
 * @typedef {import('express').Response} Response
 * @typedef {import('express').NextFunction} NextFunction
 */

/**
 * GET /api/v1/suppliers
 * Retrieves all suppliers.
 *
 * @param {Request} req
 * @param {Response} res
 * @param {NextFunction} next
 */
const getAllSuppliers = async (req, res, next) => {
  try {
    let suppliers = Supplier.getAll();

    if (req.query.search) {
      suppliers = Supplier.search(req.query.search);
    }

    if (req.query.status) {
      suppliers = suppliers.filter((s) => s.status === req.query.status);
    }

    if (req.query.sortBy) {
      suppliers = sortItems(suppliers, req.query.sortBy, req.query.sortOrder);
    }

    // Include product count for each supplier
    const allProducts = Product.getAll();
    const suppliersWithCounts = suppliers.map((sup) => ({
      ...sup,
      productCount: allProducts.filter((p) => p.supplier === sup.name).length,
    }));

    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 20;
    const result = paginate(suppliersWithCounts, { page, limit });

    res.status(200).json({
      success: true,
      data: result.data,
      pagination: result.pagination,
      meta: {
        totalSuppliers: suppliers.length,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/v1/suppliers/:id
 * Retrieves a supplier by ID.
 *
 * @param {Request} req
 * @param {Response} res
 * @param {NextFunction} next
 */
const getSupplierById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const supplier = Supplier.findById(id);

    if (!supplier) {
      throw new NotFoundError('Supplier', id);
    }

    const products = Product.getAll().filter((p) => p.supplier === supplier.name);

    res.status(200).json({
      success: true,
      data: {
        ...supplier,
        productCount: products.length,
        products: products.map((p) => ({
          id: p.id,
          name: p.name,
          sku: p.sku,
          quantity: p.quantity,
          unitPrice: p.unitPrice,
        })),
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/v1/suppliers
 * Creates a new supplier.
 *
 * @param {Request} req
 * @param {Response} res
 * @param {NextFunction} next
 */
const createSupplier = async (req, res, next) => {
  try {
    const supplier = Supplier.create(req.body);

    res.status(201).json({
      success: true,
      message: 'Supplier created successfully',
      data: supplier,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PUT /api/v1/suppliers/:id
 * Updates a supplier.
 *
 * @param {Request} req
 * @param {Response} res
 * @param {NextFunction} next
 */
const updateSupplier = async (req, res, next) => {
  try {
    const { id } = req.params;
    const supplier = Supplier.update(id, req.body);

    res.status(200).json({
      success: true,
      message: 'Supplier updated successfully',
      data: supplier,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * DELETE /api/v1/suppliers/:id
 * Deletes a supplier.
 *
 * @param {Request} req
 * @param {Response} res
 * @param {NextFunction} next
 */
const deleteSupplier = async (req, res, next) => {
  try {
    const { id } = req.params;
    Supplier.remove(id);

    res.status(200).json({
      success: true,
      message: 'Supplier deleted successfully',
      data: { id },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/v1/suppliers/:id/products
 * Gets products from a supplier.
 *
 * @param {Request} req
 * @param {Response} res
 * @param {NextFunction} next
 */
const getSupplierProducts = async (req, res, next) => {
  try {
    const { id } = req.params;
    const supplier = Supplier.findById(id);

    if (!supplier) {
      throw new NotFoundError('Supplier', id);
    }

    const products = Product.getAll().filter((p) => p.supplier === supplier.name);
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 20;
    const result = paginate(products, { page, limit });

    res.status(200).json({
      success: true,
      data: result.data,
      pagination: result.pagination,
      meta: {
        supplierName: supplier.name,
        totalProducts: products.length,
        totalValue: parseFloat(
          products.reduce((sum, p) => sum + p.quantity * p.unitPrice, 0).toFixed(2)
        ),
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/v1/suppliers/stats
 * Gets supplier statistics.
 *
 * @param {Request} req
 * @param {Response} res
 * @param {NextFunction} next
 */
const getStats = async (req, res, next) => {
  try {
    const stats = Supplier.getStats();

    res.status(200).json({
      success: true,
      data: stats,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAllSuppliers,
  getSupplierById,
  createSupplier,
  updateSupplier,
  deleteSupplier,
  getSupplierProducts,
  getStats,
};