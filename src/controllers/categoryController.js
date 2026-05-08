/**
 * @fileoverview Category controller for managing product categories.
 * @module controllers/categoryController
 */

'use strict';

const Category = require('../models/Category');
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
 * GET /api/v1/categories
 * Retrieves all categories.
 *
 * @param {Request} req
 * @param {Response} res
 * @param {NextFunction} next
 */
const getAllCategories = async (req, res, next) => {
  try {
    let categories = Category.getAll();

    if (req.query.search) {
      const term = req.query.search.toLowerCase();
      categories = categories.filter(
        (c) =>
          c.name.toLowerCase().includes(term) ||
          (c.description && c.description.toLowerCase().includes(term))
      );
    }

    if (req.query.sortBy) {
      categories = sortItems(categories, req.query.sortBy, req.query.sortOrder);
    }

    // Include product count for each category
    const allProducts = Product.getAll();
    const categoriesWithCounts = categories.map((cat) => ({
      ...cat,
      productCount: allProducts.filter((p) => p.category === cat.name).length,
    }));

    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 20;
    const result = paginate(categoriesWithCounts, { page, limit });

    res.status(200).json({
      success: true,
      data: result.data,
      pagination: result.pagination,
      meta: {
        totalCategories: categories.length,
        topLevel: categories.filter((c) => !c.parent).length,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/v1/categories/:id
 * Retrieves a category by ID.
 *
 * @param {Request} req
 * @param {Response} res
 * @param {NextFunction} next
 */
const getCategoryById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const category = Category.findById(id);

    if (!category) {
      throw new NotFoundError('Category', id);
    }

    const products = Product.getAll().filter((p) => p.category === category.name);

    res.status(200).json({
      success: true,
      data: {
        ...category,
        productCount: products.length,
        products: products.map((p) => ({ id: p.id, name: p.name, sku: p.sku, quantity: p.quantity })),
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/v1/categories
 * Creates a new category.
 *
 * @param {Request} req
 * @param {Response} res
 * @param {NextFunction} next
 */
const createCategory = async (req, res, next) => {
  try {
    const category = Category.create(req.body);

    res.status(201).json({
      success: true,
      message: 'Category created successfully',
      data: category,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PUT /api/v1/categories/:id
 * Updates a category.
 *
 * @param {Request} req
 * @param {Response} res
 * @param {NextFunction} next
 */
const updateCategory = async (req, res, next) => {
  try {
    const { id } = req.params;
    const category = Category.update(id, req.body);

    res.status(200).json({
      success: true,
      message: 'Category updated successfully',
      data: category,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * DELETE /api/v1/categories/:id
 * Deletes a category.
 *
 * @param {Request} req
 * @param {Response} res
 * @param {NextFunction} next
 */
const deleteCategory = async (req, res, next) => {
  try {
    const { id } = req.params;
    Category.remove(id);

    res.status(200).json({
      success: true,
      message: 'Category deleted successfully',
      data: { id },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/v1/categories/:id/products
 * Gets products in a category.
 *
 * @param {Request} req
 * @param {Response} res
 * @param {NextFunction} next
 */
const getCategoryProducts = async (req, res, next) => {
  try {
    const { id } = req.params;
    const category = Category.findById(id);

    if (!category) {
      throw new NotFoundError('Category', id);
    }

    const products = Product.getAll().filter((p) => p.category === category.name);
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 20;
    const result = paginate(products, { page, limit });

    res.status(200).json({
      success: true,
      data: result.data,
      pagination: result.pagination,
      meta: {
        categoryName: category.name,
        totalProducts: products.length,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/v1/categories/stats
 * Gets category statistics.
 *
 * @param {Request} req
 * @param {Response} res
 * @param {NextFunction} next
 */
const getStats = async (req, res, next) => {
  try {
    const categories = Category.getAll();
    const products = Product.getAll();

    const categoryStats = categories.map((cat) => ({
      id: cat.id,
      name: cat.name,
      productCount: products.filter((p) => p.category === cat.name).length,
      totalValue: parseFloat(
        products
          .filter((p) => p.category === cat.name)
          .reduce((sum, p) => sum + p.quantity * p.unitPrice, 0)
          .toFixed(2)
      ),
      totalQuantity: products
        .filter((p) => p.category === cat.name)
        .reduce((sum, p) => sum + p.quantity, 0),
    }));

    res.status(200).json({
      success: true,
      data: {
        summary: {
          totalCategories: categories.length,
          totalProducts: products.length,
        },
        categories: categoryStats,
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAllCategories,
  getCategoryById,
  createCategory,
  updateCategory,
  deleteCategory,
  getCategoryProducts,
  getStats,
};