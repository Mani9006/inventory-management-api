/**
 * @fileoverview Product controller handling all product-related operations.
 * Implements CRUD, search, filtering, import/export, and valuation logic.
 * @module controllers/productController
 */

'use strict';

const Product = require('../models/Product');
const Category = require('../models/Category');
const Supplier = require('../models/Supplier');
const { paginate, sortItems, buildPaginationLinks } = require('../utils/paginator');
const { exportToCsv, exportToJson, parseCsv, parseJson, validateImportRecords } = require('../utils/csvHandler');
const logger = require('../utils/logger');
const { NotFoundError, BadRequestError } = require('../middleware/errorHandler');
const path = require('path');

/**
 * @typedef {import('express').Request} Request
 * @typedef {import('express').Response} Response
 * @typedef {import('express').NextFunction} NextFunction
 */

/**
 * GET /api/v1/products
 * Retrieves all products with optional filtering, sorting, and pagination.
 *
 * @param {Request} req
 * @param {Response} res
 * @param {NextFunction} next
 */
const getAllProducts = async (req, res, next) => {
  try {
    let products = Product.getAll();

    // Apply search
    if (req.query.search) {
      products = Product.search(req.query.search);
    }

    // Apply filters
    products = Product.filter({
      status: req.query.status,
      category: req.query.category,
      supplier: req.query.supplier,
      minPrice: req.query.minPrice ? parseFloat(req.query.minPrice) : undefined,
      maxPrice: req.query.maxPrice ? parseFloat(req.query.maxPrice) : undefined,
      lowStock: req.query.lowStock === 'true',
    });

    // Apply sorting
    if (req.query.sortBy) {
      products = sortItems(products, req.query.sortBy, req.query.sortOrder || 'asc');
    }

    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 20;
    const result = paginate(products, { page, limit });

    const links = buildPaginationLinks(`${req.baseUrl}/products`, result.pagination, req.query);

    res.status(200).json({
      success: true,
      data: result.data,
      pagination: result.pagination,
      links,
      meta: {
        totalFiltered: products.length,
        appliedFilters: {
          search: req.query.search || null,
          status: req.query.status || null,
          category: req.query.category || null,
          supplier: req.query.supplier || null,
          lowStock: req.query.lowStock === 'true',
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/v1/products/:id
 * Retrieves a single product by ID.
 *
 * @param {Request} req
 * @param {Response} res
 * @param {NextFunction} next
 */
const getProductById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const product = Product.findById(id);

    if (!product) {
      throw new NotFoundError('Product', id);
    }

    res.status(200).json({
      success: true,
      data: product,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/v1/products
 * Creates a new product.
 *
 * @param {Request} req
 * @param {Response} res
 * @param {NextFunction} next
 */
const createProduct = async (req, res, next) => {
  try {
    const product = Product.create(req.body);

    res.status(201).json({
      success: true,
      message: 'Product created successfully',
      data: product,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PUT /api/v1/products/:id
 * Updates an existing product.
 *
 * @param {Request} req
 * @param {Response} res
 * @param {NextFunction} next
 */
const updateProduct = async (req, res, next) => {
  try {
    const { id } = req.params;
    const product = Product.update(id, req.body);

    res.status(200).json({
      success: true,
      message: 'Product updated successfully',
      data: product,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * DELETE /api/v1/products/:id
 * Deletes a product.
 *
 * @param {Request} req
 * @param {Response} res
 * @param {NextFunction} next
 */
const deleteProduct = async (req, res, next) => {
  try {
    const { id } = req.params;
    Product.remove(id);

    res.status(200).json({
      success: true,
      message: 'Product deleted successfully',
      data: { id },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/v1/products/search/:keyword
 * Searches products by keyword.
 *
 * @param {Request} req
 * @param {Response} res
 * @param {NextFunction} next
 */
const searchProducts = async (req, res, next) => {
  try {
    const { keyword } = req.params;
    let products = Product.search(keyword);

    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 20;
    const result = paginate(products, { page, limit });

    res.status(200).json({
      success: true,
      data: result.data,
      pagination: result.pagination,
      meta: {
        keyword,
        totalResults: products.length,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/v1/products/low-stock
 * Gets products with low stock (quantity <= reorderLevel).
 *
 * @param {Request} req
 * @param {Response} res
 * @param {NextFunction} next
 */
const getLowStock = async (req, res, next) => {
  try {
    const products = Product.getLowStock();

    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 20;
    const result = paginate(products, { page, limit });

    res.status(200).json({
      success: true,
      data: result.data,
      pagination: result.pagination,
      meta: {
        totalLowStock: products.length,
        threshold: 'quantity <= reorderLevel',
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/v1/products/critical-stock
 * Gets products with critical stock.
 *
 * @param {Request} req
 * @param {Response} res
 * @param {NextFunction} next
 */
const getCriticalStock = async (req, res, next) => {
  try {
    const products = Product.getCriticalStock();

    res.status(200).json({
      success: true,
      data: products,
      meta: {
        totalCritical: products.length,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/v1/products/valuation
 * Calculates inventory valuation.
 *
 * @param {Request} req
 * @param {Response} res
 * @param {NextFunction} next
 */
const getValuation = async (req, res, next) => {
  try {
    const valuation = Product.getValuation();

    res.status(200).json({
      success: true,
      data: valuation,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/v1/products/stats
 * Gets product statistics.
 *
 * @param {Request} req
 * @param {Response} res
 * @param {NextFunction} next
 */
const getStats = async (req, res, next) => {
  try {
    const stats = Product.getStats();

    res.status(200).json({
      success: true,
      data: stats,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/v1/products/import
 * Imports products from CSV or JSON file.
 *
 * @param {Request} req
 * @param {Response} res
 * @param {NextFunction} next
 */
const importProducts = async (req, res, next) => {
  try {
    if (!req.file && !req.body.data) {
      throw new BadRequestError('No file or data provided. Use multipart/form-data with "file" field, or JSON body with "data" array.');
    }

    let records = [];
    const format = req.body.format || 'csv';

    if (req.file) {
      // File upload
      if (req.file.originalname.endsWith('.json') || format === 'json') {
        records = await parseJson(req.file.path);
      } else {
        records = await parseCsv(req.file.path);
      }
    } else if (req.body.data) {
      // Direct data array
      records = Array.isArray(req.body.data) ? req.body.data : [req.body.data];
    }

    // Validate records
    const { valid, invalid } = validateImportRecords(records);

    // Create valid products
    const result = Product.bulkCreate(valid);

    res.status(200).json({
      success: true,
      message: 'Import completed',
      data: {
        importSummary: {
          ...result.summary,
          preValidated: valid.length,
          preValidationFailed: invalid.length,
        },
        created: result.created,
        failed: [...invalid, ...result.failed],
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/v1/products/export
 * Exports products to CSV or JSON.
 *
 * @param {Request} req
 * @param {Response} res
 * @param {NextFunction} next
 */
const exportProducts = async (req, res, next) => {
  try {
    const format = (req.query.format || 'csv').toLowerCase();
    let products = Product.getAll();

    // Apply filters if provided
    if (req.query.category) {
      products = products.filter((p) => p.category === req.query.category);
    }
    if (req.query.status) {
      products = products.filter((p) => p.status === req.query.status);
    }

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');

    if (format === 'json') {
      const outputPath = path.join('/tmp', `products_export_${timestamp}.json`);
      await exportToJson(products, outputPath);

      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Content-Disposition', `attachment; filename=products_export_${timestamp}.json`);
      res.download(outputPath, `products_export_${timestamp}.json`);
    } else {
      const outputPath = path.join('/tmp', `products_export_${timestamp}.csv`);
      await exportToCsv(products, outputPath);

      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename=products_export_${timestamp}.csv`);
      res.download(outputPath, `products_export_${timestamp}.csv`);
    }

    logger.info(`Products exported: ${products.length} records in ${format} format`);
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/v1/products/:id/adjust-stock
 * Adjusts the stock quantity of a product directly.
 *
 * @param {Request} req
 * @param {Response} res
 * @param {NextFunction} next
 */
const adjustStock = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { quantity, reason } = req.body;

    const product = Product.findById(id);
    if (!product) {
      throw new NotFoundError('Product', id);
    }

    const previousQuantity = product.quantity;
    const updatedProduct = Product.update(id, { quantity });

    // Create movement record
    const Movement = require('../models/Movement');
    const MovementController = require('./movementController');

    res.status(200).json({
      success: true,
      message: 'Stock adjusted successfully',
      data: {
        product: updatedProduct,
        adjustment: {
          previousQuantity,
          newQuantity: updatedProduct.quantity,
          difference: updatedProduct.quantity - previousQuantity,
          reason: reason || 'Manual adjustment',
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAllProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
  searchProducts,
  getLowStock,
  getCriticalStock,
  getValuation,
  getStats,
  importProducts,
  exportProducts,
  adjustStock,
};