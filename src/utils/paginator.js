/**
 * @fileoverview Pagination utility for API responses.
 * Provides consistent pagination across all list endpoints.
 * @module utils/paginator
 */

'use strict';

const config = require('../config');

/**
 * @typedef {Object} PaginatedResult
 * @property {Array} data - The paginated data items
 * @property {Object} pagination - Pagination metadata
 * @property {number} pagination.page - Current page number
 * @property {number} pagination.limit - Items per page
 * @property {number} pagination.totalItems - Total number of items
 * @property {number} pagination.totalPages - Total number of pages
 * @property {boolean} pagination.hasNextPage - Whether there is a next page
 * @property {boolean} pagination.hasPrevPage - Whether there is a previous page
 * @property {number|null} pagination.nextPage - Next page number or null
 * @property {number|null} pagination.prevPage - Previous page number or null
 */

/**
 * Paginates an array of items.
 *
 * @param {Array} items - Array of items to paginate
 * @param {Object} options - Pagination options
 * @param {number} [options.page=1] - Page number (1-indexed)
 * @param {number} [options.limit=20] - Items per page
 * @returns {PaginatedResult} Paginated result with metadata
 *
 * @example
 * const items = [1, 2, 3, 4, 5];
 * const result = paginate(items, { page: 1, limit: 2 });
 * // Returns: { data: [1, 2], pagination: { page: 1, limit: 2, totalItems: 5, totalPages: 3, ... } }
 */
const paginate = (items, options = {}) => {
  const page = Math.max(1, parseInt(options.page, 10) || config.pagination.defaultPage);
  const limit = Math.min(
    config.pagination.maxLimit,
    Math.max(1, parseInt(options.limit, 10) || config.pagination.defaultLimit)
  );

  const totalItems = items.length;
  const totalPages = Math.ceil(totalItems / limit);
  const safePage = Math.min(page, Math.max(1, totalPages));

  const startIndex = (safePage - 1) * limit;
  const endIndex = startIndex + limit;

  const data = items.slice(startIndex, endIndex);

  const hasNextPage = safePage < totalPages;
  const hasPrevPage = safePage > 1;

  return {
    data,
    pagination: {
      page: safePage,
      limit,
      totalItems,
      totalPages,
      hasNextPage,
      hasPrevPage,
      nextPage: hasNextPage ? safePage + 1 : null,
      prevPage: hasPrevPage ? safePage - 1 : null,
    },
  };
};

/**
 * Applies sorting to an array of items.
 *
 * @param {Array} items - Array of items to sort
 * @param {string} sortBy - Field to sort by
 * @param {string} [sortOrder='asc'] - Sort order: 'asc' or 'desc'
 * @returns {Array} Sorted array
 *
 * @example
 * const items = [{ name: 'B' }, { name: 'A' }];
 * const sorted = sortItems(items, 'name', 'asc');
 * // Returns: [{ name: 'A' }, { name: 'B' }]
 */
const sortItems = (items, sortBy, sortOrder = 'asc') => {
  if (!sortBy) return [...items];

  const order = sortOrder.toLowerCase() === 'desc' ? -1 : 1;

  return [...items].sort((a, b) => {
    const aVal = a[sortBy];
    const bVal = b[sortBy];

    // Handle undefined/null values
    if (aVal === undefined || aVal === null) return 1;
    if (bVal === undefined || bVal === null) return -1;

    // Handle different types
    if (typeof aVal === 'string' && typeof bVal === 'string') {
      return aVal.localeCompare(bVal) * order;
    }

    if (aVal < bVal) return -1 * order;
    if (aVal > bVal) return 1 * order;
    return 0;
  });
};

/**
 * Filters items by search term across multiple fields.
 *
 * @param {Array} items - Array of items to filter
 * @param {string} searchTerm - Search term
 * @param {string[]} fields - Fields to search in
 * @returns {Array} Filtered items
 *
 * @example
 * const items = [{ name: 'Widget', category: 'Tools' }, { name: 'Gadget', category: 'Electronics' }];
 * const filtered = searchItems(items, 'wid', ['name', 'category']);
 * // Returns: [{ name: 'Widget', category: 'Tools' }]
 */
const searchItems = (items, searchTerm, fields = ['name']) => {
  if (!searchTerm || searchTerm.trim() === '') return items;

  const term = searchTerm.toLowerCase().trim();

  return items.filter((item) => {
    return fields.some((field) => {
      const value = item[field];
      if (value === undefined || value === null) return false;
      return String(value).toLowerCase().includes(term);
    });
  });
};

/**
 * Applies filters to items based on query parameters.
 *
 * @param {Array} items - Array of items
 * @param {Object} filters - Filter criteria
 * @param {string} [filters.status] - Filter by status
 * @param {string} [filters.category] - Filter by category
 * @param {string} [filters.supplier] - Filter by supplier
 * @param {number} [filters.minPrice] - Minimum price filter
 * @param {number} [filters.maxPrice] - Maximum price filter
 * @returns {Array} Filtered items
 */
const applyFilters = (items, filters = {}) => {
  return items.filter((item) => {
    if (filters.status && item.status !== filters.status) return false;
    if (filters.category && item.category !== filters.category) return false;
    if (filters.supplier && item.supplier !== filters.supplier) return false;
    if (filters.minPrice !== undefined && item.unitPrice < filters.minPrice) return false;
    if (filters.maxPrice !== undefined && item.unitPrice > filters.maxPrice) return false;
    return true;
  });
};

/**
 * Builds pagination links for HATEOAS-style API responses.
 *
 * @param {string} baseUrl - Base URL path
 * @param {Object} pagination - Pagination metadata
 * @param {Object} [query={}] - Current query parameters
 * @returns {Object} Pagination links
 */
const buildPaginationLinks = (baseUrl, pagination, query = {}) => {
  const links = {
    self: `${baseUrl}?page=${pagination.page}&limit=${pagination.limit}`,
    first: `${baseUrl}?page=1&limit=${pagination.limit}`,
    last: `${baseUrl}?page=${Math.max(1, pagination.totalPages)}&limit=${pagination.limit}`,
  };

  if (pagination.hasNextPage) {
    links.next = `${baseUrl}?page=${pagination.nextPage}&limit=${pagination.limit}`;
  }

  if (pagination.hasPrevPage) {
    links.prev = `${baseUrl}?page=${pagination.prevPage}&limit=${pagination.limit}`;
  }

  return links;
};

module.exports = {
  paginate,
  sortItems,
  searchItems,
  applyFilters,
  buildPaginationLinks,
};