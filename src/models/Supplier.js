/**
 * @fileoverview Supplier model with JSON file persistence.
 * Manages supplier information and relationships.
 * @module models/Supplier
 */

'use strict';

const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const config = require('../config');
const logger = require('../utils/logger');
const { NotFoundError, ConflictError } = require('../middleware/errorHandler');

/**
 * @typedef {Object} Supplier
 * @property {string} id - Unique supplier identifier (sup_XXXXXXX format)
 * @property {string} name - Supplier name
 * @property {string} [contactPerson] - Primary contact person
 * @property {string} [email] - Contact email
 * @property {string} [phone] - Contact phone
 * @property {Object} [address] - Supplier address
 * @property {string} [address.street] - Street address
 * @property {string} [address.city] - City
 * @property {string} [address.state] - State/Province
 * @property {string} [address.zipCode] - Postal code
 * @property {string} [address.country] - Country
 * @property {string} [paymentTerms] - Payment terms
 * @property {number} [leadTime] - Lead time in days
 * @property {number} [rating] - Supplier rating (0-5)
 * @property {string} status - Supplier status: active, inactive, blacklisted
 * @property {string} [notes] - Additional notes
 * @property {string} createdAt - ISO timestamp
 * @property {string} updatedAt - ISO timestamp
 */

/** @type {string} Path to suppliers data file */
const DATA_FILE = path.join(config.storage.dataDir, config.storage.suppliersFile);

/** @type {Array<Supplier>} In-memory cache */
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
    logger.error('Error loading suppliers:', error);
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
 * Finds a supplier by ID.
 * @param {string} id - Supplier ID
 * @returns {Supplier|null}
 */
const findById = (id) => {
  return getAll().find((s) => s.id === id) || null;
};

/**
 * Finds a supplier by name.
 * @param {string} name - Supplier name
 * @returns {Supplier|null}
 */
const findByName = (name) => {
  return getAll().find(
    (s) => s.name.toLowerCase() === name.toLowerCase()
  ) || null;
};

/**
 * Creates a new supplier.
 * @param {Object} data - Supplier data
 * @returns {Supplier}
 */
const create = (data) => {
  const now = new Date().toISOString();

  /** @type {Supplier} */
  const supplier = {
    id: `sup_${uuidv4().replace(/-/g, '_')}`,
    name: data.name.trim(),
    contactPerson: data.contactPerson || '',
    email: data.email || '',
    phone: data.phone || '',
    address: data.address || null,
    paymentTerms: data.paymentTerms || '',
    leadTime: data.leadTime || null,
    rating: data.rating || null,
    status: data.status || 'active',
    notes: data.notes || '',
    createdAt: now,
    updatedAt: now,
  };

  cache.push(supplier);
  save();
  logger.info(`Supplier created: ${supplier.id} (${supplier.name})`);
  return supplier;
};

/**
 * Updates a supplier.
 * @param {string} id - Supplier ID
 * @param {Object} updates - Updates
 * @returns {Supplier}
 */
const update = (id, updates) => {
  const index = cache.findIndex((s) => s.id === id);
  if (index === -1) {
    throw new NotFoundError('Supplier', id);
  }

  const supplier = cache[index];

  cache[index] = {
    ...supplier,
    ...updates,
    id: supplier.id,
    createdAt: supplier.createdAt,
    updatedAt: new Date().toISOString(),
  };

  save();
  logger.info(`Supplier updated: ${id}`);
  return cache[index];
};

/**
 * Deletes a supplier.
 * @param {string} id - Supplier ID
 * @returns {boolean}
 */
const remove = (id) => {
  const index = cache.findIndex((s) => s.id === id);
  if (index === -1) {
    throw new NotFoundError('Supplier', id);
  }

  cache.splice(index, 1);
  save();
  logger.info(`Supplier deleted: ${id}`);
  return true;
};

/**
 * Searches suppliers.
 * @param {string} keyword - Search term
 * @returns {Array<Supplier>}
 */
const search = (keyword) => {
  const term = keyword.toLowerCase().trim();
  return getAll().filter((s) => {
    return (
      s.name.toLowerCase().includes(term) ||
      (s.contactPerson && s.contactPerson.toLowerCase().includes(term)) ||
      (s.email && s.email.toLowerCase().includes(term)) ||
      (s.phone && s.phone.includes(term))
    );
  });
};

/**
 * Gets supplier statistics.
 * @returns {Object}
 */
const getStats = () => {
  const suppliers = getAll();
  return {
    total: suppliers.length,
    active: suppliers.filter((s) => s.status === 'active').length,
    inactive: suppliers.filter((s) => s.status === 'inactive').length,
    blacklisted: suppliers.filter((s) => s.status === 'blacklisted').length,
    averageRating: suppliers.length > 0
      ? parseFloat(
          (suppliers.reduce((sum, s) => sum + (s.rating || 0), 0) / suppliers.length).toFixed(1)
        )
      : 0,
  };
};

module.exports = {
  getAll,
  findById,
  findByName,
  create,
  update,
  remove,
  search,
  getStats,
};