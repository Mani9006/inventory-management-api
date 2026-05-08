/**
 * @fileoverview Stock Movement model with JSON file persistence.
 * Tracks all inventory movements: in, out, adjustment, transfer, return.
 * @module models/Movement
 */

'use strict';

const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const config = require('../config');
const logger = require('../utils/logger');
const { NotFoundError } = require('../middleware/errorHandler');

/**
 * @typedef {Object} StockMovement
 * @property {string} id - Unique movement ID (mov_XXXXXXX format)
 * @property {string} productId - Associated product ID
 * @property {string} type - Movement type: in, out, adjustment, transfer, return
 * @property {number} quantity - Movement quantity (absolute value)
 * @property {number} previousQuantity - Stock quantity before movement
 * @property {number} newQuantity - Stock quantity after movement
 * @property {string} [reason] - Reason for movement
 * @property {string} [reference] - Reference number (PO, invoice)
 * @property {string} [notes] - Additional notes
 * @property {string} [sourceLocation] - Source location for transfers
 * @property {string} [destinationLocation] - Destination location for transfers
 * @property {string} [performedBy] - User who performed the movement
 * @property {string} createdAt - ISO timestamp
 */

/** @type {string} Path to movements data file */
const DATA_FILE = path.join(config.storage.dataDir, config.storage.movementsFile);

/** @type {Array<StockMovement>} In-memory cache */
let cache = [];
let initialized = false;

const ensureDataFile = () => {
  if (!fs.existsSync(config.storage.dataDir)) {
    fs.mkdirSync(config.storage.dataDir, { recursive: true });
  }
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify([], null, 2));
  }
};

const load = () => {
  ensureDataFile();
  try {
    const data = fs.readFileSync(DATA_FILE, 'utf8');
    cache = JSON.parse(data);
    initialized = true;
    return cache;
  } catch (error) {
    logger.error('Error loading movements:', error);
    cache = [];
    initialized = true;
    return [];
  }
};

const save = () => {
  ensureDataFile();
  fs.writeFileSync(DATA_FILE, JSON.stringify(cache, null, 2));
};

const getAll = () => {
  if (!initialized) return load();
  return cache;
};

/**
 * Finds a movement by ID.
 * @param {string} id - Movement ID
 * @returns {StockMovement|null}
 */
const findById = (id) => {
  return getAll().find((m) => m.id === id) || null;
};

/**
 * Creates a new stock movement record.
 *
 * @param {Object} data - Movement data
 * @param {number} previousQuantity - Stock quantity before movement
 * @param {number} newQuantity - Stock quantity after movement
 * @returns {StockMovement}
 */
const create = (data, previousQuantity, newQuantity) => {
  const now = new Date().toISOString();

  /** @type {StockMovement} */
  const movement = {
    id: `mov_${uuidv4().replace(/-/g, '_')}`,
    productId: data.productId,
    type: data.type,
    quantity: Math.abs(data.quantity),
    previousQuantity,
    newQuantity,
    reason: data.reason || '',
    reference: data.reference || '',
    notes: data.notes || '',
    sourceLocation: data.sourceLocation || '',
    destinationLocation: data.destinationLocation || '',
    performedBy: data.performedBy || 'system',
    createdAt: now,
  };

  cache.push(movement);
  save();
  logger.info(`Stock movement created: ${movement.id} (${data.type} ${Math.abs(data.quantity)} units)`);
  return movement;
};

/**
 * Gets movements for a specific product.
 * @param {string} productId - Product ID
 * @returns {Array<StockMovement>}
 */
const getByProduct = (productId) => {
  return getAll().filter((m) => m.productId === productId);
};

/**
 * Gets movements by type.
 * @param {string} type - Movement type
 * @returns {Array<StockMovement>}
 */
const getByType = (type) => {
  return getAll().filter((m) => m.type === type);
};

/**
 * Filters movements with optional criteria.
 *
 * @param {Object} filters - Filter criteria
 * @param {string} [filters.productId] - Filter by product
 * @param {string} [filters.type] - Filter by type
 * @param {string} [filters.startDate] - Start date (ISO)
 * @param {string} [filters.endDate] - End date (ISO)
 * @param {string} [filters.reference] - Filter by reference
 * @returns {Array<StockMovement>}
 */
const filter = (filters = {}) => {
  let movements = getAll();

  if (filters.productId) {
    movements = movements.filter((m) => m.productId === filters.productId);
  }

  if (filters.type) {
    movements = movements.filter((m) => m.type === filters.type);
  }

  if (filters.startDate) {
    const start = new Date(filters.startDate);
    movements = movements.filter((m) => new Date(m.createdAt) >= start);
  }

  if (filters.endDate) {
    const end = new Date(filters.endDate);
    movements = movements.filter((m) => new Date(m.createdAt) <= end);
  }

  if (filters.reference) {
    movements = movements.filter((m) =>
      m.reference.toLowerCase().includes(filters.reference.toLowerCase())
    );
  }

  return movements;
};

/**
 * Gets movement statistics.
 * @returns {Object}
 */
const getStats = () => {
  const movements = getAll();

  const byType = {};
  movements.forEach((m) => {
    byType[m.type] = (byType[m.type] || 0) + 1;
  });

  const totalIn = movements
    .filter((m) => m.type === 'in')
    .reduce((sum, m) => sum + m.quantity, 0);
  const totalOut = movements
    .filter((m) => m.type === 'out')
    .reduce((sum, m) => sum + m.quantity, 0);

  // Group by date (last 30 days)
  const today = new Date();
  const dailyStats = {};
  for (let i = 0; i < 30; i++) {
    const date = new Date(today);
    date.setDate(date.getDate() - i);
    const dateStr = date.toISOString().split('T')[0];
    dailyStats[dateStr] = { in: 0, out: 0, adjustments: 0 };
  }

  movements.forEach((m) => {
    const dateStr = m.createdAt.split('T')[0];
    if (dailyStats[dateStr]) {
      if (m.type === 'in') dailyStats[dateStr].in += m.quantity;
      else if (m.type === 'out') dailyStats[dateStr].out += m.quantity;
      else if (m.type === 'adjustment') dailyStats[dateStr].adjustments += 1;
    }
  });

  return {
    totalMovements: movements.length,
    byType,
    totalIn,
    totalOut,
    netChange: totalIn - totalOut,
    dailyStats,
  };
};

/**
 * Gets the most recent movements.
 * @param {number} [limit=10] - Number of movements to return
 * @returns {Array<StockMovement>}
 */
const getRecent = (limit = 10) => {
  return getAll()
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, limit);
};

module.exports = {
  getAll,
  findById,
  create,
  getByProduct,
  getByType,
  filter,
  getStats,
  getRecent,
};