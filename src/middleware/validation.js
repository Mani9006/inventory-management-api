/**
 * @fileoverview Input validation middleware using Joi schemas.
 * Provides validators for products, categories, suppliers, and stock movements.
 * @module middleware/validation
 */

'use strict';

const Joi = require('joi');
const logger = require('../utils/logger');

/**
 * Validation error class
 * @extends Error
 */
class ValidationError extends Error {
  /**
   * @param {string} message - Error message
   * @param {Array<{field: string, message: string}>} details - Validation details
   * @param {number} statusCode - HTTP status code
   */
  constructor(message, details = [], statusCode = 400) {
    super(message);
    this.name = 'ValidationError';
    this.statusCode = statusCode;
    this.details = details;
    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * Schema for product ID parameter
 * @type {Joi.ObjectSchema}
 */
const productIdParamSchema = Joi.object({
  id: Joi.string()
    .trim()
    .pattern(/^prod_[a-zA-Z0-9_]+$/)
    .required()
    .messages({
      'string.pattern.base': 'Product ID must match format: prod_XXXXXXX',
    }),
});

/**
 * Schema for creating a new product
 * @type {Joi.ObjectSchema}
 */
const createProductSchema = Joi.object({
  sku: Joi.string()
    .trim()
    .min(3)
    .max(50)
    .required()
    .messages({
      'string.min': 'SKU must be at least 3 characters',
      'string.max': 'SKU must not exceed 50 characters',
      'any.required': 'SKU is required',
    }),

  name: Joi.string()
    .trim()
    .min(2)
    .max(200)
    .required()
    .messages({
      'string.min': 'Product name must be at least 2 characters',
      'string.max': 'Product name must not exceed 200 characters',
      'any.required': 'Product name is required',
    }),

  description: Joi.string()
    .trim()
    .max(2000)
    .allow('')
    .optional(),

  category: Joi.string()
    .trim()
    .min(1)
    .max(100)
    .required()
    .messages({
      'any.required': 'Category is required',
    }),

  quantity: Joi.number()
    .integer()
    .min(0)
    .default(0)
    .messages({
      'number.base': 'Quantity must be a number',
      'number.integer': 'Quantity must be an integer',
      'number.min': 'Quantity cannot be negative',
    }),

  unitPrice: Joi.number()
    .min(0)
    .precision(2)
    .required()
    .messages({
      'number.base': 'Unit price must be a number',
      'number.min': 'Unit price cannot be negative',
      'any.required': 'Unit price is required',
    }),

  supplier: Joi.string()
    .trim()
    .min(1)
    .max(100)
    .optional(),

  reorderLevel: Joi.number()
    .integer()
    .min(0)
    .default(10)
    .optional(),

  location: Joi.string()
    .trim()
    .max(100)
    .optional(),

  status: Joi.string()
    .valid('active', 'discontinued', 'out_of_stock')
    .default('active')
    .optional(),

  tags: Joi.array()
    .items(Joi.string().trim().max(50))
    .max(20)
    .optional(),

  metadata: Joi.object()
    .optional(),
}).options({ stripUnknown: true });

/**
 * Schema for updating an existing product (all fields optional)
 * @type {Joi.ObjectSchema}
 */
const updateProductSchema = Joi.object({
  sku: Joi.string()
    .trim()
    .min(3)
    .max(50)
    .optional(),

  name: Joi.string()
    .trim()
    .min(2)
    .max(200)
    .optional(),

  description: Joi.string()
    .trim()
    .max(2000)
    .allow('')
    .optional(),

  category: Joi.string()
    .trim()
    .min(1)
    .max(100)
    .optional(),

  quantity: Joi.number()
    .integer()
    .min(0)
    .optional(),

  unitPrice: Joi.number()
    .min(0)
    .precision(2)
    .optional(),

  supplier: Joi.string()
    .trim()
    .min(1)
    .max(100)
    .optional()
    .allow(null),

  reorderLevel: Joi.number()
    .integer()
    .min(0)
    .optional(),

  location: Joi.string()
    .trim()
    .max(100)
    .optional(),

  status: Joi.string()
    .valid('active', 'discontinued', 'out_of_stock')
    .optional(),

  tags: Joi.array()
    .items(Joi.string().trim().max(50))
    .max(20)
    .optional(),

  metadata: Joi.object()
    .optional(),
}).options({ stripUnknown: true }).min(1).messages({
  'object.min': 'At least one field must be provided for update',
});

/**
 * Schema for creating a category
 * @type {Joi.ObjectSchema}
 */
const createCategorySchema = Joi.object({
  name: Joi.string()
    .trim()
    .min(2)
    .max(100)
    .required()
    .messages({
      'string.min': 'Category name must be at least 2 characters',
      'string.max': 'Category name must not exceed 100 characters',
      'any.required': 'Category name is required',
    }),

  description: Joi.string()
    .trim()
    .max(1000)
    .allow('')
    .optional(),

  parent: Joi.string()
    .trim()
    .max(100)
    .optional()
    .allow(null),

  attributes: Joi.array()
    .items(
      Joi.object({
        name: Joi.string().trim().max(50).required(),
        type: Joi.string().valid('text', 'number', 'boolean', 'select').required(),
        required: Joi.boolean().default(false),
        options: Joi.array().items(Joi.string()).optional(),
      })
    )
    .optional(),
}).options({ stripUnknown: true });

/**
 * Schema for updating a category
 * @type {Joi.ObjectSchema}
 */
const updateCategorySchema = Joi.object({
  name: Joi.string()
    .trim()
    .min(2)
    .max(100)
    .optional(),

  description: Joi.string()
    .trim()
    .max(1000)
    .allow('')
    .optional(),

  parent: Joi.string()
    .trim()
    .max(100)
    .optional()
    .allow(null),

  attributes: Joi.array()
    .items(
      Joi.object({
        name: Joi.string().trim().max(50).required(),
        type: Joi.string().valid('text', 'number', 'boolean', 'select').required(),
        required: Joi.boolean().default(false),
        options: Joi.array().items(Joi.string()).optional(),
      })
    )
    .optional(),
}).options({ stripUnknown: true }).min(1);

/**
 * Schema for creating a supplier
 * @type {Joi.ObjectSchema}
 */
const createSupplierSchema = Joi.object({
  name: Joi.string()
    .trim()
    .min(2)
    .max(150)
    .required()
    .messages({
      'string.min': 'Supplier name must be at least 2 characters',
      'any.required': 'Supplier name is required',
    }),

  contactPerson: Joi.string()
    .trim()
    .max(100)
    .optional(),

  email: Joi.string()
    .trim()
    .email()
    .max(100)
    .optional(),

  phone: Joi.string()
    .trim()
    .max(30)
    .optional(),

  address: Joi.object({
    street: Joi.string().trim().max(200).optional(),
    city: Joi.string().trim().max(100).optional(),
    state: Joi.string().trim().max(100).optional(),
    zipCode: Joi.string().trim().max(20).optional(),
    country: Joi.string().trim().max(100).optional(),
  }).optional(),

  paymentTerms: Joi.string()
    .trim()
    .max(200)
    .optional(),

  leadTime: Joi.number()
    .integer()
    .min(0)
    .optional()
    .description('Lead time in days'),

  rating: Joi.number()
    .min(0)
    .max(5)
    .precision(1)
    .optional(),

  status: Joi.string()
    .valid('active', 'inactive', 'blacklisted')
    .default('active')
    .optional(),

  notes: Joi.string()
    .trim()
    .max(2000)
    .optional(),
}).options({ stripUnknown: true });

/**
 * Schema for stock movement
 * @type {Joi.ObjectSchema}
 */
const stockMovementSchema = Joi.object({
  productId: Joi.string()
    .trim()
    .required()
    .messages({
      'any.required': 'Product ID is required',
    }),

  type: Joi.string()
    .valid('in', 'out', 'adjustment', 'transfer', 'return')
    .required()
    .messages({
      'any.only': 'Movement type must be one of: in, out, adjustment, transfer, return',
      'any.required': 'Movement type is required',
    }),

  quantity: Joi.number()
    .integer()
    .not(0)
    .required()
    .messages({
      'number.base': 'Quantity must be a number',
      'number.integer': 'Quantity must be an integer',
      'number.not': 'Quantity cannot be zero',
      'any.required': 'Quantity is required',
    }),

  reason: Joi.string()
    .trim()
    .max(500)
    .optional(),

  reference: Joi.string()
    .trim()
    .max(100)
    .optional()
    .description('Reference number (e.g., PO number, invoice)'),

  notes: Joi.string()
    .trim()
    .max(1000)
    .optional(),

  sourceLocation: Joi.string()
    .trim()
    .max(100)
    .optional(),

  destinationLocation: Joi.string()
    .trim()
    .max(100)
    .optional(),
}).options({ stripUnknown: true });

/**
 * Schema for query parameters (pagination, search, filter)
 * @type {Joi.ObjectSchema}
 */
const queryParamsSchema = Joi.object({
  page: Joi.number()
    .integer()
    .min(1)
    .default(1)
    .optional(),

  limit: Joi.number()
    .integer()
    .min(1)
    .max(100)
    .default(20)
    .optional(),

  search: Joi.string()
    .trim()
    .max(200)
    .optional(),

  sortBy: Joi.string()
    .trim()
    .max(50)
    .optional(),

  sortOrder: Joi.string()
    .valid('asc', 'desc')
    .default('asc')
    .optional(),

  status: Joi.string()
    .trim()
    .optional(),

  category: Joi.string()
    .trim()
    .optional(),

  supplier: Joi.string()
    .trim()
    .optional(),

  minPrice: Joi.number()
    .min(0)
    .optional(),

  maxPrice: Joi.number()
    .min(0)
    .optional(),

  lowStock: Joi.string()
    .valid('true', 'false')
    .optional(),
}).options({ stripUnknown: true });

/**
 * Schema for login credentials
 * @type {Joi.ObjectSchema}
 */
const loginSchema = Joi.object({
  username: Joi.string()
    .trim()
    .min(3)
    .max(50)
    .required()
    .messages({
      'string.min': 'Username must be at least 3 characters',
      'any.required': 'Username is required',
    }),

  password: Joi.string()
    .min(4)
    .max(100)
    .required()
    .messages({
      'string.min': 'Password must be at least 4 characters',
      'any.required': 'Password is required',
    }),
}).options({ stripUnknown: true });

/**
 * Factory function that creates a validation middleware.
 *
 * @param {Joi.ObjectSchema} schema - Joi schema to validate against
 * @param {string} source - Request property to validate: 'body', 'params', 'query'
 * @returns {import('express').RequestHandler} Express middleware
 *
 * @example
 * router.post('/products', validate(createProductSchema, 'body'), createProduct);
 * router.get('/products/:id', validate(productIdParamSchema, 'params'), getProduct);
 * router.get('/products', validate(queryParamsSchema, 'query'), getAllProducts);
 */
const validate = (schema, source = 'body') => {
  /**
   * @param {import('express').Request} req
   * @param {import('express').Response} res
   * @param {import('express').NextFunction} next
   */
  return (req, res, next) => {
    const data = req[source];
    const { error, value } = schema.validate(data, { abortEarly: false });

    if (error) {
      const details = error.details.map((detail) => ({
        field: detail.path.join('.'),
        message: detail.message,
        value: detail.context?.value,
      }));

      logger.debug(`Validation failed for ${source}:`, details);

      const validationError = new ValidationError(
        `Validation failed for ${source}`,
        details
      );

      return next(validationError);
    }

    // Replace the original data with validated/transformed values
    req[source] = value;
    next();
  };
};

module.exports = {
  validate,
  ValidationError,
  createProductSchema,
  updateProductSchema,
  createCategorySchema,
  updateCategorySchema,
  createSupplierSchema,
  stockMovementSchema,
  queryParamsSchema,
  loginSchema,
  productIdParamSchema,
};