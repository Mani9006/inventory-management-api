/**
 * @fileoverview Stock Movement controller for tracking inventory changes.
 * @module controllers/movementController
 */

'use strict';

const Movement = require('../models/Movement');
const Product = require('../models/Product');
const { paginate, sortItems } = require('../utils/paginator');
const logger = require('../utils/logger');
const { NotFoundError, BadRequestError } = require('../middleware/errorHandler');

/**
 * @typedef {import('express').Request} Request
 * @typedef {import('express').Response} Response
 * @typedef {import('express').NextFunction} NextFunction
 */

/**
 * GET /api/v1/movements
 * Retrieves all stock movements with optional filtering.
 *
 * @param {Request} req
 * @param {Response} res
 * @param {NextFunction} next
 */
const getAllMovements = async (req, res, next) => {
  try {
    let movements = Movement.filter({
      productId: req.query.productId,
      type: req.query.type,
      startDate: req.query.startDate,
      endDate: req.query.endDate,
      reference: req.query.reference,
    });

    // Sort by newest first
    movements = movements.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    if (req.query.sortBy) {
      movements = sortItems(movements, req.query.sortBy, req.query.sortOrder);
    }

    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 20;
    const result = paginate(movements, { page, limit });

    // Enrich with product names
    const products = Product.getAll();
    const enrichedData = result.data.map((m) => ({
      ...m,
      productName: products.find((p) => p.id === m.productId)?.name || 'Unknown',
      productSku: products.find((p) => p.id === m.productId)?.sku || 'Unknown',
    }));

    res.status(200).json({
      success: true,
      data: enrichedData,
      pagination: result.pagination,
      meta: {
        totalMovements: movements.length,
        filters: {
          productId: req.query.productId || null,
          type: req.query.type || null,
          dateRange: req.query.startDate || req.query.endDate
            ? { start: req.query.startDate, end: req.query.endDate }
            : null,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/v1/movements/:id
 * Retrieves a movement by ID.
 *
 * @param {Request} req
 * @param {Response} res
 * @param {NextFunction} next
 */
const getMovementById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const movement = Movement.findById(id);

    if (!movement) {
      throw new NotFoundError('Movement', id);
    }

    const product = Product.findById(movement.productId);

    res.status(200).json({
      success: true,
      data: {
        ...movement,
        productName: product?.name || 'Unknown',
        productSku: product?.sku || 'Unknown',
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/v1/movements
 * Creates a new stock movement and updates product quantity.
 *
 * @param {Request} req
 * @param {Response} res
 * @param {NextFunction} next
 */
const createMovement = async (req, res, next) => {
  try {
    const { productId, type, quantity, reason, reference, notes, sourceLocation, destinationLocation } = req.body;

    // Find the product
    const product = Product.findById(productId);
    if (!product) {
      throw new NotFoundError('Product', productId);
    }

    const previousQuantity = product.quantity;
    let newQuantity = previousQuantity;

    // Calculate new quantity based on movement type
    switch (type) {
      case 'in':
      case 'return':
        newQuantity = previousQuantity + Math.abs(quantity);
        break;

      case 'out':
        newQuantity = previousQuantity - Math.abs(quantity);
        if (newQuantity < 0) {
          throw new BadRequestError(
            `Insufficient stock for removal. Current: ${previousQuantity}, requested: ${Math.abs(quantity)}`
          );
        }
        break;

      case 'adjustment':
        newQuantity = quantity;
        if (newQuantity < 0) {
          throw new BadRequestError('Adjusted quantity cannot be negative');
        }
        break;

      case 'transfer':
        newQuantity = previousQuantity - Math.abs(quantity);
        if (newQuantity < 0) {
          throw new BadRequestError('Insufficient stock for transfer');
        }
        break;

      default:
        throw new BadRequestError(`Unknown movement type: ${type}`);
    }

    // Update product quantity
    Product.update(productId, { quantity: newQuantity });

    // Create movement record
    const movement = Movement.create(
      {
        productId,
        type,
        quantity: Math.abs(quantity),
        reason,
        reference,
        notes,
        sourceLocation,
        destinationLocation,
        performedBy: req.user?.username || 'system',
      },
      previousQuantity,
      newQuantity
    );

    logger.info(`Stock movement: ${type} ${Math.abs(quantity)} for product ${productId}`);

    res.status(201).json({
      success: true,
      message: `Stock ${type} movement recorded successfully`,
      data: {
        movement: {
          ...movement,
          productName: product.name,
          productSku: product.sku,
        },
        stockUpdate: {
          previousQuantity,
          newQuantity,
          difference: newQuantity - previousQuantity,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/v1/movements/product/:productId
 * Gets movements for a specific product.
 *
 * @param {Request} req
 * @param {Response} res
 * @param {NextFunction} next
 */
const getProductMovements = async (req, res, next) => {
  try {
    const { productId } = req.params;

    const product = Product.findById(productId);
    if (!product) {
      throw new NotFoundError('Product', productId);
    }

    let movements = Movement.getByProduct(productId);
    movements = movements.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 20;
    const result = paginate(movements, { page, limit });

    res.status(200).json({
      success: true,
      data: result.data,
      pagination: result.pagination,
      meta: {
        productName: product.name,
        productSku: product.sku,
        currentStock: product.quantity,
        totalMovements: movements.length,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/v1/movements/stats
 * Gets movement statistics.
 *
 * @param {Request} req
 * @param {Response} res
 * @param {NextFunction} next
 */
const getStats = async (req, res, next) => {
  try {
    const stats = Movement.getStats();

    res.status(200).json({
      success: true,
      data: stats,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/v1/movements/recent
 * Gets recent movements.
 *
 * @param {Request} req
 * @param {Response} res
 * @param {NextFunction} next
 */
const getRecentMovements = async (req, res, next) => {
  try {
    const limit = parseInt(req.query.limit, 10) || 10;
    const movements = Movement.getRecent(limit);

    const products = Product.getAll();
    const enriched = movements.map((m) => ({
      ...m,
      productName: products.find((p) => p.id === m.productId)?.name || 'Unknown',
      productSku: products.find((p) => p.id === m.productId)?.sku || 'Unknown',
    }));

    res.status(200).json({
      success: true,
      data: enriched,
      meta: {
        limit,
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAllMovements,
  getMovementById,
  createMovement,
  getProductMovements,
  getStats,
  getRecentMovements,
};