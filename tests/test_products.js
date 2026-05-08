/**
 * @fileoverview Product endpoint tests using Jest and Supertest.
 * Tests CRUD operations, search, filtering, import/export, and validation.
 * @module tests/test_products
 */

'use strict';

const request = require('supertest');
const { app } = require('../src/server');

// Mock data for testing
const TEST_PRODUCT = {
  sku: 'TEST-001',
  name: 'Test Widget',
  description: 'A test widget for testing',
  category: 'Test Category',
  quantity: 50,
  unitPrice: 19.99,
  supplier: 'Test Supplier',
  reorderLevel: 10,
  location: 'Test Location',
  status: 'active',
  tags: ['test', 'widget'],
};

const TEST_PRODUCT_2 = {
  sku: 'TEST-002',
  name: 'Premium Gadget',
  description: 'A premium gadget',
  category: 'Electronics',
  quantity: 5,
  unitPrice: 99.99,
  supplier: 'TechCorp',
  reorderLevel: 15,
  location: 'Warehouse B',
  status: 'active',
};

let authToken = null;
let createdProductId = null;

/**
 * Helper: Get authentication token before tests
 */
const getAuthToken = async () => {
  if (authToken) return authToken;

  const res = await request(app)
    .post('/api/v1/auth/login')
    .send({ username: 'admin', password: 'password123' });

  authToken = res.body.data.token;
  return authToken;
};

describe('Products API', () => {
  // Clean up before tests
  beforeAll(async () => {
    await getAuthToken();
  });

  // ======== GET /api/v1/products ========
  describe('GET /api/v1/products', () => {
    test('should get all products (public)', async () => {
      const res = await request(app).get('/api/v1/products');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body).toHaveProperty('data');
      expect(res.body).toHaveProperty('pagination');
      expect(res.body.pagination).toHaveProperty('page');
      expect(res.body.pagination).toHaveProperty('limit');
      expect(res.body.pagination).toHaveProperty('totalItems');
      expect(res.body.pagination).toHaveProperty('totalPages');
    });

    test('should support pagination', async () => {
      const res = await request(app)
        .get('/api/v1/products')
        .query({ page: 1, limit: 5 });

      expect(res.status).toBe(200);
      expect(res.body.pagination.limit).toBe(5);
      expect(res.body.pagination.page).toBe(1);
    });

    test('should support search query', async () => {
      const res = await request(app)
        .get('/api/v1/products')
        .query({ search: 'Widget' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    test('should support category filter', async () => {
      const res = await request(app)
        .get('/api/v1/products')
        .query({ category: 'Electronics' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    test('should support status filter', async () => {
      const res = await request(app)
        .get('/api/v1/products')
        .query({ status: 'active' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    test('should support price range filter', async () => {
      const res = await request(app)
        .get('/api/v1/products')
        .query({ minPrice: 10, maxPrice: 100 });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    test('should support sorting', async () => {
      const res = await request(app)
        .get('/api/v1/products')
        .query({ sortBy: 'name', sortOrder: 'asc' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    test('should return empty array when no matches', async () => {
      const res = await request(app)
        .get('/api/v1/products')
        .query({ search: 'NONEXISTENTPRODUCT12345' });

      expect(res.status).toBe(200);
      expect(res.body.data.length).toBe(0);
    });
  });

  // ======== POST /api/v1/products ========
  describe('POST /api/v1/products', () => {
    test('should create a new product with auth', async () => {
      const res = await request(app)
        .post('/api/v1/products')
        .set('Authorization', `Bearer ${authToken}`)
        .send(TEST_PRODUCT);

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveProperty('id');
      expect(res.body.data.sku).toBe(TEST_PRODUCT.sku);
      expect(res.body.data.name).toBe(TEST_PRODUCT.name);
      expect(res.body.data.category).toBe(TEST_PRODUCT.category);

      createdProductId = res.body.data.id;
    });

    test('should create another product', async () => {
      const res = await request(app)
        .post('/api/v1/products')
        .set('Authorization', `Bearer ${authToken}`)
        .send(TEST_PRODUCT_2);

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveProperty('id');
    });

    test('should reject duplicate SKU', async () => {
      const res = await request(app)
        .post('/api/v1/products')
        .set('Authorization', `Bearer ${authToken}`)
        .send(TEST_PRODUCT);

      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
    });

    test('should reject without authentication', async () => {
      const res = await request(app)
        .post('/api/v1/products')
        .send({
          sku: 'UNAUTH-001',
          name: 'Unauthorized Product',
          category: 'Test',
          unitPrice: 10,
        });

      expect(res.status).toBe(401);
    });

    test('should reject invalid data (missing required fields)', async () => {
      const res = await request(app)
        .post('/api/v1/products')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ name: 'Invalid' });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    test('should reject negative price', async () => {
      const res = await request(app)
        .post('/api/v1/products')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          sku: 'NEG-001',
          name: 'Negative Price',
          category: 'Test',
          unitPrice: -5,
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
          quantity: -1,
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    test('should reject short SKU', async () => {
      const res = await request(app)
        .post('/api/v1/products')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          sku: 'AB',
          name: 'Short SKU',
          category: 'Test',
          unitPrice: 10,
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });

  // ======== GET /api/v1/products/:id ========
  describe('GET /api/v1/products/:id', () => {
    test('should get a product by ID', async () => {
      // Need a created product first
      const createRes = await request(app)
        .post('/api/v1/products')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          sku: 'GET-001',
          name: 'Get Test Product',
          category: 'Test',
          unitPrice: 25.00,
        });

      const id = createRes.body.data.id;
      const res = await request(app).get(`/api/v1/products/${id}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.id).toBe(id);
      expect(res.body.data.name).toBe('Get Test Product');
    });

    test('should return 404 for non-existent product', async () => {
      const res = await request(app).get('/api/v1/products/prod_nonexistent12345');

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
    });
  });

  // ======== PUT /api/v1/products/:id ========
  describe('PUT /api/v1/products/:id', () => {
    test('should update a product', async () => {
      const createRes = await request(app)
        .post('/api/v1/products')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          sku: 'UPDATE-001',
          name: 'Update Test Product',
          category: 'Test',
          unitPrice: 30.00,
        });

      const id = createRes.body.data.id;
      const res = await request(app)
        .put(`/api/v1/products/${id}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ name: 'Updated Product Name', unitPrice: 35.00 });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.name).toBe('Updated Product Name');
      expect(res.body.data.unitPrice).toBe(35.00);
    });

    test('should return 404 for updating non-existent product', async () => {
      const res = await request(app)
        .put('/api/v1/products/prod_nonexistent12345')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ name: 'Updated' });

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
    });

    test('should reject update without auth', async () => {
      const createRes = await request(app)
        .post('/api/v1/products')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          sku: 'UNAUTH-UPD-001',
          name: 'Unauth Update',
          category: 'Test',
          unitPrice: 10,
        });

      const id = createRes.body.data.id;
      const res = await request(app)
        .put(`/api/v1/products/${id}`)
        .send({ name: 'Hacked' });

      expect(res.status).toBe(401);
    });

    test('should reject empty update body', async () => {
      const createRes = await request(app)
        .post('/api/v1/products')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          sku: 'EMPTY-UPD-001',
          name: 'Empty Update Test',
          category: 'Test',
          unitPrice: 10,
        });

      const id = createRes.body.data.id;
      const res = await request(app)
        .put(`/api/v1/products/${id}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({});

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });

  // ======== DELETE /api/v1/products/:id ========
  describe('DELETE /api/v1/products/:id', () => {
    test('should delete a product as admin', async () => {
      const createRes = await request(app)
        .post('/api/v1/products')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          sku: 'DELETE-001',
          name: 'Delete Test Product',
          category: 'Test',
          unitPrice: 15.00,
        });

      const id = createRes.body.data.id;
      const res = await request(app)
        .delete(`/api/v1/products/${id}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    test('should return 404 for deleting non-existent product', async () => {
      const res = await request(app)
        .delete('/api/v1/products/prod_nonexistent12345')
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
    });

    test('should reject deletion without auth', async () => {
      const res = await request(app)
        .delete('/api/v1/products/prod_someid123');

      expect(res.status).toBe(401);
    });
  });

  // ======== GET /api/v1/products/low-stock ========
  describe('GET /api/v1/products/low-stock', () => {
    test('should get low stock products', async () => {
      const res = await request(app)
        .get('/api/v1/products/low-stock')
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body).toHaveProperty('data');
    });
  });

  // ======== GET /api/v1/products/critical-stock ========
  describe('GET /api/v1/products/critical-stock', () => {
    test('should get critical stock products', async () => {
      const res = await request(app)
        .get('/api/v1/products/critical-stock')
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body).toHaveProperty('data');
    });
  });

  // ======== GET /api/v1/products/valuation ========
  describe('GET /api/v1/products/valuation', () => {
    test('should get inventory valuation', async () => {
      const res = await request(app)
        .get('/api/v1/products/valuation')
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveProperty('totalValue');
      expect(res.body.data).toHaveProperty('totalItems');
      expect(res.body.data).toHaveProperty('currency');
      expect(res.body.data).toHaveProperty('byCategory');
    });
  });

  // ======== GET /api/v1/products/stats ========
  describe('GET /api/v1/products/stats', () => {
    test('should get product statistics', async () => {
      const res = await request(app)
        .get('/api/v1/products/stats')
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveProperty('totalProducts');
      expect(res.body.data).toHaveProperty('lowStockItems');
    });
  });

  // ======== GET /api/v1/products/search/:keyword ========
  describe('GET /api/v1/products/search/:keyword', () => {
    test('should search products by keyword', async () => {
      const res = await request(app).get('/api/v1/products/search/widget');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });
  });
});