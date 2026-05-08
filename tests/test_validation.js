/**
 * @fileoverview Validation middleware tests.
 * Tests input validation across all schemas.
 * @module tests/test_validation
 */

'use strict';

const request = require('supertest');
const { app } = require('../src/server');

let authToken = null;

const getAuthToken = async () => {
  if (authToken) return authToken;
  const res = await request(app)
    .post('/api/v1/auth/login')
    .send({ username: 'admin', password: 'password123' });
  authToken = res.body.data.token;
  return authToken;
};

describe('Input Validation', () => {
  beforeAll(async () => {
    await getAuthToken();
  });

  // ======== Product Validation ========
  describe('Product Schema Validation', () => {
    test('should reject product without SKU', async () => {
      const res = await request(app)
        .post('/api/v1/products')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          name: 'No SKU Product',
          category: 'Test',
          unitPrice: 10,
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.details.some((d) => d.field === 'sku')).toBe(true);
    });

    test('should reject product without name', async () => {
      const res = await request(app)
        .post('/api/v1/products')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          sku: 'NO-NAME-001',
          category: 'Test',
          unitPrice: 10,
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.details.some((d) => d.field === 'name')).toBe(true);
    });

    test('should reject product without category', async () => {
      const res = await request(app)
        .post('/api/v1/products')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          sku: 'NO-CAT-001',
          name: 'No Category',
          unitPrice: 10,
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.details.some((d) => d.field === 'category')).toBe(true);
    });

    test('should reject product without unitPrice', async () => {
      const res = await request(app)
        .post('/api/v1/products')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          sku: 'NO-PRICE-001',
          name: 'No Price',
          category: 'Test',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.details.some((d) => d.field === 'unitPrice')).toBe(true);
    });

    test('should reject product with too long name', async () => {
      const res = await request(app)
        .post('/api/v1/products')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          sku: 'LONG-NAME-001',
          name: 'A'.repeat(201),
          category: 'Test',
          unitPrice: 10,
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    test('should reject product with too short SKU', async () => {
      const res = await request(app)
        .post('/api/v1/products')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          sku: 'AB',
          name: 'Short SKU Product',
          category: 'Test',
          unitPrice: 10,
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    test('should reject negative quantity', async () => {
      const res = await request(app)
        .post('/api/v1/products')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          sku: 'NEG-QTY-001',
          name: 'Negative Qty',
          category: 'Test',
          unitPrice: 10,
          quantity: -5,
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    test('should reject non-integer quantity', async () => {
      const res = await request(app)
        .post('/api/v1/products')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          sku: 'FLT-QTY-001',
          name: 'Float Qty',
          category: 'Test',
          unitPrice: 10,
          quantity: 5.5,
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    test('should reject negative unit price', async () => {
      const res = await request(app)
        .post('/api/v1/products')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          sku: 'NEG-PRICE-001',
          name: 'Negative Price',
          category: 'Test',
          unitPrice: -10,
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    test('should reject invalid status value', async () => {
      const res = await request(app)
        .post('/api/v1/products')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          sku: 'BAD-STAT-001',
          name: 'Bad Status',
          category: 'Test',
          unitPrice: 10,
          status: 'invalid_status',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    test('should accept valid product with all fields', async () => {
      const res = await request(app)
        .post('/api/v1/products')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          sku: 'VALID-001',
          name: 'Valid Product',
          description: 'A valid product with all fields',
          category: 'Electronics',
          quantity: 100,
          unitPrice: 49.99,
          supplier: 'Test Supplier',
          reorderLevel: 20,
          location: 'Warehouse A',
          status: 'active',
          tags: ['test', 'electronics', 'featured'],
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
    });

    test('should accept minimal valid product', async () => {
      const res = await request(app)
        .post('/api/v1/products')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          sku: 'MINIMAL-001',
          name: 'Minimal Product',
          category: 'General',
          unitPrice: 10.00,
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
    });
  });

  // ======== Category Validation ========
  describe('Category Schema Validation', () => {
    test('should reject category without name', async () => {
      const res = await request(app)
        .post('/api/v1/categories')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          description: 'Category without name',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.details.some((d) => d.field === 'name')).toBe(true);
    });

    test('should reject category with short name', async () => {
      const res = await request(app)
        .post('/api/v1/categories')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          name: 'A',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    test('should reject category with too long name', async () => {
      const res = await request(app)
        .post('/api/v1/categories')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          name: 'A'.repeat(101),
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    test('should accept valid category', async () => {
      const res = await request(app)
        .post('/api/v1/categories')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          name: 'Valid Category',
          description: 'A valid category',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
    });
  });

  // ======== Supplier Validation ========
  describe('Supplier Schema Validation', () => {
    test('should reject supplier without name', async () => {
      const res = await request(app)
        .post('/api/v1/suppliers')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          email: 'test@example.com',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.details.some((d) => d.field === 'name')).toBe(true);
    });

    test('should reject supplier with short name', async () => {
      const res = await request(app)
        .post('/api/v1/suppliers')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          name: 'A',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    test('should reject supplier with invalid email', async () => {
      const res = await request(app)
        .post('/api/v1/suppliers')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          name: 'Test Supplier',
          email: 'not-an-email',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    test('should reject supplier with invalid status', async () => {
      const res = await request(app)
        .post('/api/v1/suppliers')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          name: 'Test Supplier',
          status: 'invalid_status',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    test('should accept valid supplier', async () => {
      const res = await request(app)
        .post('/api/v1/suppliers')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          name: 'Valid Test Supplier',
          contactPerson: 'John Doe',
          email: 'john@example.com',
          phone: '555-0123',
          paymentTerms: 'Net 30',
          leadTime: 14,
          rating: 4.5,
          status: 'active',
          notes: 'Reliable supplier',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
    });
  });

  // ======== Movement Validation ========
  describe('Movement Schema Validation', () => {
    test('should reject movement without productId', async () => {
      const res = await request(app)
        .post('/api/v1/movements')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          type: 'in',
          quantity: 10,
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.details.some((d) => d.field === 'productId')).toBe(true);
    });

    test('should reject movement without type', async () => {
      const res = await request(app)
        .post('/api/v1/movements')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          productId: 'prod_test123',
          quantity: 10,
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.details.some((d) => d.field === 'type')).toBe(true);
    });

    test('should reject movement with invalid type', async () => {
      const res = await request(app)
        .post('/api/v1/movements')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          productId: 'prod_test123',
          type: 'invalid',
          quantity: 10,
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    test('should reject movement with zero quantity', async () => {
      const res = await request(app)
        .post('/api/v1/movements')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          productId: 'prod_test123',
          type: 'in',
          quantity: 0,
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    test('should reject movement without quantity', async () => {
      const res = await request(app)
        .post('/api/v1/movements')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          productId: 'prod_test123',
          type: 'in',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });

  // ======== Query Parameter Validation ========
  describe('Query Parameter Validation', () => {
    test('should handle invalid page parameter gracefully', async () => {
      const res = await request(app)
        .get('/api/v1/products')
        .query({ page: -1, limit: 'invalid' });

      // Should use defaults and still return 200
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    test('should handle excessive limit parameter', async () => {
      const res = await request(app)
        .get('/api/v1/products')
        .query({ limit: 10000 });

      // Should cap to max
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });
  });

  // ======== Authentication Validation ========
  describe('Authentication Input Validation', () => {
    test('should reject login with missing username', async () => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({
          password: 'password123',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    test('should reject login with missing password', async () => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({
          username: 'admin',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    test('should reject login with short username', async () => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({
          username: 'ad',
          password: 'password123',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    test('should reject login with short password', async () => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({
          username: 'admin',
          password: '123',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });
});