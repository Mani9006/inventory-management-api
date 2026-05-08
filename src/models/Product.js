/**
 * @fileoverview Product model with JSON file persistence.
 * Handles CRUD operations, search, filtering, and inventory valuation.
 * @module models/Product
 */

'use strict';

const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const config = require('../config');
const logger = require('../utils/logger');
const { NotFoundError, ConflictError } = require('../middleware/errorHandler');

/**
 * @typedef {Object} Product
 * @property {string} id - Unique product identifier (prod_XXXXXXX format)
 * @property {string} sku - Stock Keeping Unit (unique)
 * @property {string} name - Product name
 * @property {string} [description] - Product description
 * @property {string} category - Product category name
 * @property {number} quantity - Current stock quantity
 * @property {number} unitPrice - Price per unit
 * @property {string} [supplier] - Supplier name
 * @property {number} reorderLevel - Stock level that triggers reorder
 * @property {string} [location] - Storage location
 * @property {string} status - Product status: active, discontinued, out_of_stock
 * @property {string[]} [tags] - Product tags
 * @property {Object} [metadata] - Additional metadata
 * @property {string} createdAt - ISO timestamp of creation
 * @property {string} updatedAt - ISO timestamp of last update
 */

/** @type {string} Path to products data file */
const DATA_FILE = path.join(config.storage.dataDir, config.storage.productsFile);

/** @type {Array<Product>} In-memory product cache */
let productsCache = [];

/** @type {boolean} Whether cache is initialized */
let cacheInitialized = false;

/**
 * Ensures the data file exists and loads initial data.
 * @returns {void}
 */
const ensureDataFile = () => {
  if (!fs.existsSync(config.storage.dataDir)) {
    fs.mkdirSync(config.storage.dataDir, { recursive: true });
  }
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify([], null, 2));
  }
};

/**
 * Loads products from disk into memory cache.
 * @returns {Array<Product>} All products
 */
const loadFromDisk = () => {
  ensureDataFile();
  try {
    const data = fs.readFileSync(DATA_FILE, 'utf8');
    const products = JSON.parse(data);
    productsCache = products;
    cacheInitialized = true;
    return products;
  } catch (error) {
    logger.error('Error loading products from disk:', error);
    productsCache = [];
    cacheInitialized = true;
    return [];
  }
};

/**
 * Saves products to disk from memory cache.
 * @returns {void}
 */
const saveToDisk = () => {
  ensureDataFile();
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(productsCache, null, 2));
  } catch (error) {
    logger.error('Error saving products to disk:', error);
    throw new Error('Failed to save products data');
  }
};

/**
 * Gets all products from cache or disk.
 * @returns {Array<Product>} All products
 */
const getAll = () => {
  if (!cacheInitialized) {
    return loadFromDisk();
  }
  return productsCache;
};

/**
 * Finds a product by its unique ID.
 *
 * @param {string} id - Product ID
 * @returns {Product|null} The product or null if not found
 */
const findById = (id) => {
  const products = getAll();
  return products.find((p) => p.id === id) || null;
};

/**
 * Finds a product by its SKU.
 *
 * @param {string} sku - Product SKU
 * @returns {Product|null} The product or null if not found
 */
const findBySku = (sku) => {
  const products = getAll();
  return products.find((p) => p.sku.toLowerCase() === sku.toLowerCase()) || null;
};

/**
 * Creates a new product.
 *
 * @param {Object} data - Product data
 * @returns {Product} The created product
 * @throws {ConflictError} If SKU already exists
 */
const create = (data) => {
  // Check for duplicate SKU
  const existing = findBySku(data.sku);
  if (existing) {
    throw new ConflictError(`Product with SKU "${data.sku}" already exists`);
  }

  const now = new Date().toISOString();

  /** @type {Product} */
  const product = {
    id: `prod_${uuidv4().replace(/-/g, '_')}`,
    sku: data.sku.trim(),
    name: data.name.trim(),
    description: data.description || '',
    category: data.category.trim(),
    quantity: data.quantity || 0,
    unitPrice: parseFloat(data.unitPrice),
    supplier: data.supplier || null,
    reorderLevel: data.reorderLevel || config.inventory.lowStockThreshold,
    location: data.location || '',
    status: data.quantity === 0 ? 'out_of_stock' : (data.status || 'active'),
    tags: data.tags || [],
    metadata: data.metadata || {},
    createdAt: now,
    updatedAt: now,
  };

  productsCache.push(product);
  saveToDisk();

  logger.info(`Product created: ${product.id} (${product.sku})`);
  return product;
};

/**
 * Updates an existing product.
 *
 * @param {string} id - Product ID
 * @param {Object} updates - Fields to update
 * @returns {Product} The updated product
 * @throws {NotFoundError} If product not found
 * @throws {ConflictError} If SKU conflicts with another product
 */
const update = (id, updates) => {
  const index = productsCache.findIndex((p) => p.id === id);

  if (index === -1) {
    throw new NotFoundError('Product', id);
  }

  const product = productsCache[index];

  // Check SKU uniqueness if being updated
  if (updates.sku && updates.sku.toLowerCase() !== product.sku.toLowerCase()) {
    const existing = findBySku(updates.sku);
    if (existing && existing.id !== id) {
      throw new ConflictError(`Product with SKU "${updates.sku}" already exists`);
    }
  }

  const updatedProduct = {
    ...product,
    ...updates,
    id: product.id, // Prevent ID changes
    createdAt: product.createdAt, // Prevent creation date changes
    updatedAt: new Date().toISOString(),
  };

  // Auto-update status based on quantity
  if (updates.quantity !== undefined) {
    if (updatedProduct.quantity <= 0) {
      updatedProduct.status = 'out_of_stock';
    } else if (product.status === 'out_of_stock' && !updates.status) {
      updatedProduct.status = 'active';
    }
  }

  productsCache[index] = updatedProduct;
  saveToDisk();

  logger.info(`Product updated: ${id}`);
  return updatedProduct;
};

/**
 * Deletes a product by ID.
 *
 * @param {string} id - Product ID
 * @returns {boolean} True if deleted
 * @throws {NotFoundError} If product not found
 */
const remove = (id) => {
  const index = productsCache.findIndex((p) => p.id === id);

  if (index === -1) {
    throw new NotFoundError('Product', id);
  }

  const product = productsCache[index];
  productsCache.splice(index, 1);
  saveToDisk();

  logger.info(`Product deleted: ${id}`);
  return true;
};

/**
 * Searches products by keyword across name, SKU, description, and tags.
 *
 * @param {string} keyword - Search keyword
 * @returns {Array<Product>} Matching products
 */
const search = (keyword) => {
  const products = getAll();
  const term = keyword.toLowerCase().trim();

  return products.filter((p) => {
    const searchable = [
      p.name,
      p.sku,
      p.description,
      p.category,
      p.location,
      ...(p.tags || []),
    ].filter(Boolean);

    return searchable.some((field) => field.toLowerCase().includes(term));
  });
};

/**
 * Filters products by various criteria.
 *
 * @param {Object} filters - Filter criteria
 * @param {string} [filters.status] - Filter by status
 * @param {string} [filters.category] - Filter by category
 * @param {string} [filters.supplier] - Filter by supplier
 * @param {number} [filters.minPrice] - Minimum price
 * @param {number} [filters.maxPrice] - Maximum price
 * @param {boolean} [filters.lowStock] - Filter low stock items
 * @returns {Array<Product>} Filtered products
 */
const filter = (filters = {}) => {
  let products = getAll();

  if (filters.status) {
    products = products.filter((p) => p.status === filters.status);
  }

  if (filters.category) {
    products = products.filter((p) => p.category === filters.category);
  }

  if (filters.supplier) {
    products = products.filter((p) => p.supplier === filters.supplier);
  }

  if (filters.minPrice !== undefined) {
    products = products.filter((p) => p.unitPrice >= filters.minPrice);
  }

  if (filters.maxPrice !== undefined) {
    products = products.filter((p) => p.unitPrice <= filters.maxPrice);
  }

  if (filters.lowStock === true || filters.lowStock === 'true') {
    products = products.filter((p) => p.quantity <= p.reorderLevel);
  }

  return products;
};

/**
 * Gets products with low stock (quantity at or below reorder level).
 *
 * @returns {Array<Product>} Low stock products
 */
const getLowStock = () => {
  const products = getAll();
  return products.filter((p) => p.quantity <= p.reorderLevel && p.status === 'active');
};

/**
 * Gets critically low stock products (quantity at or below critical threshold).
 *
 * @returns {Array<Product>} Critically low stock products
 */
const getCriticalStock = () => {
  const products = getAll();
  return products.filter(
    (p) => p.quantity <= config.inventory.criticalStockThreshold && p.quantity > 0 && p.status === 'active'
  );
};

/**
 * Updates the quantity of a product (used by movement tracking).
 *
 * @param {string} productId - Product ID
 * @param {number} delta - Quantity change (positive or negative)
 * @returns {Product} The updated product
 * @throws {NotFoundError} If product not found
 */
const updateQuantity = (productId, delta) => {
  const product = findById(productId);

  if (!product) {
    throw new NotFoundError('Product', productId);
  }

  const newQuantity = product.quantity + delta;

  if (newQuantity < 0) {
    throw new Error(`Insufficient stock. Current: ${product.quantity}, requested: ${Math.abs(delta)}`);
  }

  return update(productId, { quantity: newQuantity });
};

/**
 * Calculates inventory valuation.
 *
 * @returns {Object} Valuation summary
 * @property {number} totalValue - Total inventory value
 * @property {number} totalItems - Total item count
 * @property {Object} byCategory - Value breakdown by category
 * @property {Object} byStatus - Value breakdown by status
 */
const getValuation = () => {
  const products = getAll();

  let totalValue = 0;
  let totalItems = 0;
  const byCategory = {};
  const byStatus = {};

  products.forEach((product) => {
    const value = product.quantity * product.unitPrice;
    totalValue += value;
    totalItems += product.quantity;

    // By category
    if (!byCategory[product.category]) {
      byCategory[product.category] = { value: 0, count: 0, products: 0 };
    }
    byCategory[product.category].value += value;
    byCategory[product.category].count += product.quantity;
    byCategory[product.category].products += 1;

    // By status
    if (!byStatus[product.status]) {
      byStatus[product.status] = { value: 0, count: 0, products: 0 };
    }
    byStatus[product.status].value += value;
    byStatus[product.status].count += product.quantity;
    byStatus[product.status].products += 1;
  });

  return {
    totalValue: parseFloat(totalValue.toFixed(2)),
    totalItems,
    productCount: products.length,
    currency: config.inventory.currency,
    byCategory,
    byStatus,
    computedAt: new Date().toISOString(),
  };
};

/**
 * Gets summary statistics for products.
 *
 * @returns {Object} Summary statistics
 */
const getStats = () => {
  const products = getAll();
  const lowStock = getLowStock();
  const criticalStock = getCriticalStock();

  const byCategory = {};
  const byStatus = {};

  products.forEach((p) => {
    byCategory[p.category] = (byCategory[p.category] || 0) + 1;
    byStatus[p.status] = (byStatus[p.status] || 0) + 1;
  });

  return {
    totalProducts: products.length,
    activeProducts: products.filter((p) => p.status === 'active').length,
    lowStockItems: lowStock.length,
    criticalStockItems: criticalStock.length,
    outOfStock: products.filter((p) => p.status === 'out_of_stock').length,
    discontinued: products.filter((p) => p.status === 'discontinued').length,
    byCategory,
    byStatus,
    averageUnitPrice: products.length > 0
      ? parseFloat((products.reduce((sum, p) => sum + p.unitPrice, 0) / products.length).toFixed(2))
      : 0,
    totalQuantity: products.reduce((sum, p) => sum + p.quantity, 0),
  };
};

/**
 * Bulk creates products from import data.
 *
 * @param {Array<Object>} records - Product records to create
 * @returns {Object} Result with created products, failed records, and summary
 */
const bulkCreate = (records) => {
  const created = [];
  const failed = [];

  records.forEach((record, index) => {
    try {
      // Skip duplicates by SKU
      if (findBySku(record.sku)) {
        failed.push({ index, record, reason: `SKU "${record.sku}" already exists` });
        return;
      }
      const product = create(record);
      created.push(product);
    } catch (error) {
      failed.push({ index, record, reason: error.message });
    }
  });

  logger.info(`Bulk import complete: ${created.length} created, ${failed.length} failed`);

  return {
    created,
    failed,
    summary: {
      total: records.length,
      created: created.length,
      failed: failed.length,
      successRate: records.length > 0 ? ((created.length / records.length) * 100).toFixed(2) : 0,
    },
  };
};

module.exports = {
  getAll,
  findById,
  findBySku,
  create,
  update,
  remove,
  search,
  filter,
  getLowStock,
  getCriticalStock,
  updateQuantity,
  getValuation,
  getStats,
  bulkCreate,
  loadFromDisk,
};