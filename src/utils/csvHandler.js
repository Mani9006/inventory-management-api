/**
 * @fileoverview CSV import/export utility for bulk operations.
 * Handles parsing and generating CSV files for product data.
 * @module utils/csvHandler
 */

'use strict';

const csvParser = require('csv-parser');
const createCsvWriter = require('csv-writer').createObjectCsvWriter;
const fs = require('fs');
const path = require('path');
const logger = require('./logger');

/**
 * Default CSV headers for product export/import
 * @type {Array<{id: string, title: string}>}
 */
const PRODUCT_CSV_HEADERS = [
  { id: 'sku', title: 'SKU' },
  { id: 'name', title: 'Name' },
  { id: 'description', title: 'Description' },
  { id: 'category', title: 'Category' },
  { id: 'quantity', title: 'Quantity' },
  { id: 'unitPrice', title: 'UnitPrice' },
  { id: 'supplier', title: 'Supplier' },
  { id: 'reorderLevel', title: 'ReorderLevel' },
  { id: 'location', title: 'Location' },
  { id: 'status', title: 'Status' },
  { id: 'tags', title: 'Tags' },
];

/**
 * Parses a CSV file into an array of product objects.
 *
 * @param {string} filePath - Path to the CSV file
 * @returns {Promise<Array<Object>>} Parsed product records
 * @throws {Error} If file cannot be read or parsed
 *
 * @example
 * const products = await parseCsv('/tmp/products.csv');
 * console.log(products.length); // Number of products imported
 */
const parseCsv = (filePath) => {
  return new Promise((resolve, reject) => {
    const results = [];

    const stream = fs.createReadStream(filePath)
      .pipe(csvParser())
      .on('data', (data) => {
        try {
          // Transform and validate each row
          const record = transformRow(data);
          if (record) {
            results.push(record);
          }
        } catch (error) {
          logger.warn(`Error parsing CSV row: ${error.message}`, { row: data });
        }
      })
      .on('end', () => {
        logger.info(`CSV parsing complete. ${results.length} records parsed.`);
        resolve(results);
      })
      .on('error', (error) => {
        logger.error('CSV parsing error:', error);
        reject(new Error(`Failed to parse CSV: ${error.message}`));
      });

    // Handle stream errors
    stream.on('error', (error) => {
      logger.error('CSV stream error:', error);
      reject(new Error(`CSV stream error: ${error.message}`));
    });
  });
};

/**
 * Transforms a CSV row into a product object.
 *
 * @param {Object} row - CSV row data
 * @returns {Object|null} Transformed product object or null if invalid
 */
const transformRow = (row) => {
  try {
    const record = {};

    // Map CSV columns to product fields
    if (row.SKU || row.sku) record.sku = (row.SKU || row.sku).trim();
    if (row.Name || row.name) record.name = (row.Name || row.name).trim();
    if (row.Description || row.description) record.description = (row.Description || row.description).trim();
    if (row.Category || row.category) record.category = (row.Category || row.category).trim();
    if (row.Supplier || row.supplier) record.supplier = (row.Supplier || row.supplier).trim();
    if (row.Location || row.location) record.location = (row.Location || row.location).trim();
    if (row.Status || row.status) record.status = (row.Status || row.status).trim();

    // Numeric fields
    if (row.Quantity || row.quantity !== undefined) {
      const qty = parseInt(row.Quantity || row.quantity, 10);
      record.quantity = isNaN(qty) ? 0 : Math.max(0, qty);
    }

    if (row.UnitPrice || row.unitPrice !== undefined) {
      const price = parseFloat(row.UnitPrice || row.unitPrice);
      record.unitPrice = isNaN(price) ? 0 : Math.max(0, price);
    }

    if (row.ReorderLevel || row.reorderLevel !== undefined) {
      const reorder = parseInt(row.ReorderLevel || row.reorderLevel, 10);
      record.reorderLevel = isNaN(reorder) ? 10 : Math.max(0, reorder);
    }

    // Tags - comma-separated
    if (row.Tags || row.tags) {
      const tagsStr = row.Tags || row.tags;
      record.tags = tagsStr.split(',').map((t) => t.trim()).filter(Boolean);
    }

    // Validate required fields
    if (!record.sku || !record.name || !record.category || record.unitPrice === undefined) {
      logger.warn('Skipping CSV row with missing required fields', { row });
      return null;
    }

    return record;
  } catch (error) {
    logger.warn(`Row transformation error: ${error.message}`);
    return null;
  }
};

/**
 * Exports products to a CSV file.
 *
 * @param {Array<Object>} products - Products to export
 * @param {string} [outputPath] - Output file path (auto-generated if not provided)
 * @returns {Promise<string>} Path to the generated CSV file
 * @throws {Error} If export fails
 *
 * @example
 * const filePath = await exportToCsv(products, '/tmp/export.csv');
 * console.log(filePath); // /tmp/export.csv
 */
const exportToCsv = async (products, outputPath) => {
  const filePath = outputPath || generateExportPath('products');

  // Ensure directory exists
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const csvWriter = createCsvWriter({
    path: filePath,
    header: PRODUCT_CSV_HEADERS,
  });

  // Normalize products for CSV output
  const records = products.map((product) => ({
    sku: product.sku || '',
    name: product.name || '',
    description: product.description || '',
    category: product.category || '',
    quantity: product.quantity || 0,
    unitPrice: product.unitPrice || 0,
    supplier: product.supplier || '',
    reorderLevel: product.reorderLevel || 10,
    location: product.location || '',
    status: product.status || 'active',
    tags: product.tags ? product.tags.join('; ') : '',
  }));

  await csvWriter.writeRecords(records);

  logger.info(`CSV export complete: ${filePath} (${records.length} records)`);
  return filePath;
};

/**
 * Exports products to a JSON file.
 *
 * @param {Array<Object>} products - Products to export
 * @param {string} [outputPath] - Output file path (auto-generated if not provided)
 * @returns {Promise<string>} Path to the generated JSON file
 * @throws {Error} If export fails
 */
const exportToJson = async (products, outputPath) => {
  const filePath = outputPath || generateExportPath('products', 'json');

  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const exportData = {
    exportedAt: new Date().toISOString(),
    total: products.length,
    products: products,
  };

  fs.writeFileSync(filePath, JSON.stringify(exportData, null, 2));

  logger.info(`JSON export complete: ${filePath} (${products.length} records)`);
  return filePath;
};

/**
 * Parses a JSON file into an array of product objects.
 *
 * @param {string} filePath - Path to the JSON file
 * @returns {Promise<Array<Object>>} Parsed product records
 * @throws {Error} If file cannot be read or parsed
 */
const parseJson = async (filePath) => {
  try {
    const content = fs.readFileSync(filePath, 'utf8');
    const data = JSON.parse(content);

    const products = Array.isArray(data) ? data : data.products || [];

    logger.info(`JSON parsing complete. ${products.length} records parsed.`);
    return products;
  } catch (error) {
    logger.error('JSON parsing error:', error);
    throw new Error(`Failed to parse JSON: ${error.message}`);
  }
};

/**
 * Validates imported product records.
 *
 * @param {Array<Object>} records - Product records to validate
 * @returns {Object} Validation result with valid and invalid records
 */
const validateImportRecords = (records) => {
  const valid = [];
  const invalid = [];

  records.forEach((record, index) => {
    const errors = [];

    if (!record.sku || record.sku.length < 3) {
      errors.push('SKU is required and must be at least 3 characters');
    }

    if (!record.name || record.name.length < 2) {
      errors.push('Name is required and must be at least 2 characters');
    }

    if (!record.category) {
      errors.push('Category is required');
    }

    if (record.unitPrice === undefined || record.unitPrice < 0 || isNaN(record.unitPrice)) {
      errors.push('Valid unit price is required');
    }

    if (record.quantity !== undefined && (record.quantity < 0 || !Number.isInteger(record.quantity))) {
      errors.push('Quantity must be a non-negative integer');
    }

    if (errors.length > 0) {
      invalid.push({
        index,
        record,
        errors,
      });
    } else {
      valid.push(record);
    }
  });

  return { valid, invalid, total: records.length };
};

/**
 * Generates a unique export file path.
 *
 * @param {string} prefix - File name prefix
 * @param {string} [extension='csv'] - File extension
 * @returns {string} Generated file path
 */
const generateExportPath = (prefix, extension = 'csv') => {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const dir = path.resolve(__dirname, '..', '..', 'tmp');

  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  return path.join(dir, `${prefix}_export_${timestamp}.${extension}`);
};

module.exports = {
  parseCsv,
  exportToCsv,
  exportToJson,
  parseJson,
  validateImportRecords,
  generateExportPath,
  PRODUCT_CSV_HEADERS,
};