/**
 * @fileoverview Category model with JSON file persistence.
 * Manages product categories with hierarchical support.
 * @module models/Category
 */

'use strict';

const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const config = require('../config');
const logger = require('../utils/logger');
const { NotFoundError, ConflictError } = require('../middleware/errorHandler');

/**
 * @typedef {Object} CategoryAttribute
 * @property {string} name - Attribute name
 * @property {string} type - Attribute type: text, number, boolean, select
 * @property {boolean} required - Whether attribute is required
 * @property {string[]} [options] - Options for select type
 */

/**
 * @typedef {Object} Category
 * @property {string} id - Unique category identifier (cat_XXXXXXX format)
 * @property {string} name - Category name (unique)
 * @property {string} [description] - Category description
 * @property {string|null} parent - Parent category name
 * @property {CategoryAttribute[]} [attributes] - Category-specific attributes
 * @property {string} createdAt - ISO timestamp
 * @property {string} updatedAt - ISO timestamp
 */

/** @type {string} Path to categories data file */
const DATA_FILE = path.join(config.storage.dataDir, config.storage.categoriesFile);

/** @type {Array<Category>} In-memory cache */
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
    logger.error('Error loading categories:', error);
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
 * Finds a category by ID.
 * @param {string} id - Category ID
 * @returns {Category|null}
 */
const findById = (id) => {
  return getAll().find((c) => c.id === id) || null;
};

/**
 * Finds a category by name (case-insensitive).
 * @param {string} name - Category name
 * @returns {Category|null}
 */
const findByName = (name) => {
  return getAll().find(
    (c) => c.name.toLowerCase() === name.toLowerCase()
  ) || null;
};

/**
 * Creates a new category.
 * @param {Object} data - Category data
 * @returns {Category}
 */
const create = (data) => {
  const existing = findByName(data.name);
  if (existing) {
    throw new ConflictError(`Category "${data.name}" already exists`);
  }

  const now = new Date().toISOString();

  /** @type {Category} */
  const category = {
    id: `cat_${uuidv4().replace(/-/g, '_')}`,
    name: data.name.trim(),
    description: data.description || '',
    parent: data.parent || null,
    attributes: data.attributes || [],
    createdAt: now,
    updatedAt: now,
  };

  cache.push(category);
  save();
  logger.info(`Category created: ${category.id} (${category.name})`);
  return category;
};

/**
 * Updates a category.
 * @param {string} id - Category ID
 * @param {Object} updates - Updates
 * @returns {Category}
 */
const update = (id, updates) => {
  const index = cache.findIndex((c) => c.id === id);
  if (index === -1) {
    throw new NotFoundError('Category', id);
  }

  const category = cache[index];

  // Check name uniqueness if updating name
  if (updates.name && updates.name.toLowerCase() !== category.name.toLowerCase()) {
    if (findByName(updates.name)) {
      throw new ConflictError(`Category "${updates.name}" already exists`);
    }
  }

  cache[index] = {
    ...category,
    ...updates,
    id: category.id,
    createdAt: category.createdAt,
    updatedAt: new Date().toISOString(),
  };

  save();
  logger.info(`Category updated: ${id}`);
  return cache[index];
};

/**
 * Deletes a category.
 * @param {string} id - Category ID
 * @returns {boolean}
 */
const remove = (id) => {
  const index = cache.findIndex((c) => c.id === id);
  if (index === -1) {
    throw new NotFoundError('Category', id);
  }

  const category = cache[index];
  cache.splice(index, 1);
  save();

  logger.info(`Category deleted: ${id}`);
  return true;
};

/**
 * Gets categories with product count.
 * @returns {Array<{category: Category, productCount: number}>}
 */
const getWithProductCounts = () => {
  const categories = getAll();
  // Product counts would be populated by the controller
  // This model method returns raw categories
  return categories;
};

/**
 * Gets category statistics.
 * @returns {Object}
 */
const getStats = () => {
  const categories = getAll();
  const withParent = categories.filter((c) => c.parent).length;

  return {
    total: categories.length,
    topLevel: categories.length - withParent,
    withParent,
  };
};

module.exports = {
  getAll,
  findById,
  findByName,
  create,
  update,
  remove,
  getWithProductCounts,
  getStats,
};