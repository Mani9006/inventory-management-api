/**
 * @fileoverview Category endpoint tests using Jest and Supertest.
 * Tests CRUD operations for category management.
 * @module tests/test_categories
 */

'use strict';

const request = require('supertest');
const { app } = require('../src/server');

let authToken = null;
let testCategoryId = null;

const getAuthToken = async () => {
  if (authToken) return authToken;
  const res = await request(app)
    .post('/api/v1/auth/login')
    .send({ username: 'admin', password: 'password123' });
  authToken = res.body.data.token;
  return authToken;
};

describe('Categories API', () => {
  beforeAll(async () => {
    await getAuthToken();
  });

  // ======== GET /api/v1/categories ========
  describe('GET /api/v1/categories', () => {
    test('should get all categories (public)', async () => {
      const res = await request(app).get('/api/v1/categories');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body).toHaveProperty('data');
      expect(res.body).toHaveProperty('pagination');
    });

    test('should support pagination', async () => {
      const res = await request(app)
        .get('/api/v1/categories')
        .query({ page: 1, limit: 10 });

      expect(res.status).toBe(200);
      expect(res.body.pagination.page).toBe(1);
      expect(res.body.pagination.limit).toBe(10);
    });

    test('should support search', async () => {
      const res = await request(app)
        .get('/api/v1/categories')
        .query({ search: 'Test' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    test('should support sorting', async () => {
      const res = await request(app)
        .get('/api/v1/categories')
        .query({ sortBy: 'name', sortOrder: 'desc' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });
  });

  // ======== POST /api/v1/categories ========
  describe('POST /api/v1/categories', () => {
    test('should create a new category with auth', async () => {
      const res = await request(app)
        .post('/api/v1/categories')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          name: 'Integration Test Category',
          description: 'Created during integration tests',
          parent: null,
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveProperty('id');
      expect(res.body.data.name).toBe('Integration Test Category');

      testCategoryId = res.body.data.id;
    });

    test('should reject duplicate category name', async () => {
      const res = await request(app)
        .post('/api/v1/categories')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          name: 'Integration Test Category',
          description: 'Duplicate test',
        });

      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
    });

    test('should reject without authentication', async () => {
      const res = await request(app)
        .post('/api/v1/categories')
        .send({
          name: 'Unauth Category',
          description: 'Should not be created',
        });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    test('should reject invalid data (short name)', async () => {
      const res = await request(app)
        .post('/api/v1/categories')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          name: 'A',
          description: 'Too short',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    test('should create category with attributes', async () => {
      const res = await request(app)
        .post('/api/v1/categories')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          name: 'Category With Attributes',
          description: 'Has custom attributes',
          attributes: [
            { name: 'color', type: 'text', required: true },
            { name: 'weight', type: 'number', required: false },
            { name: 'inStock', type: 'boolean', required: false },
          ],
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveProperty('attributes');
      expect(res.body.data.attributes.length).toBe(3);
    });

    test('should reject invalid attribute type', async () => {
      const res = await request(app)
        .post('/api/v1/categories')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          name: 'Invalid Attr Category',
          attributes: [
            { name: 'test', type: 'invalid_type', required: true },
          ],
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    test('should reject missing name', async () => {
      const res = await request(app)
        .post('/api/v1/categories')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          description: 'No name provided',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });

  // ======== GET /api/v1/categories/:id ========
  describe('GET /api/v1/categories/:id', () => {
    test('should get a category by ID', async () => {
      // Create a test category first
      const createRes = await request(app)
        .post('/api/v1/categories')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          name: 'GetById Category',
          description: 'For get by ID test',
        });

      const id = createRes.body.data.id;
      const res = await request(app).get(`/api/v1/categories/${id}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.id).toBe(id);
      expect(res.body.data).toHaveProperty('productCount');
      expect(res.body.data).toHaveProperty('products');
    });

    test('should return 404 for non-existent category', async () => {
      const res = await request(app).get('/api/v1/categories/cat_nonexistent12345');

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
    });
  });

  // ======== PUT /api/v1/categories/:id ========
  describe('PUT /api/v1/categories/:id', () => {
    test('should update a category', async () => {
      // Create
      const createRes = await request(app)
        .post('/api/v1/categories')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          name: 'Update Category Test',
          description: 'Original description',
        });

      const id = createRes.body.data.id;

      // Update
      const res = await request(app)
        .put(`/api/v1/categories/${id}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          description: 'Updated description',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.description).toBe('Updated description');
    });

    test('should return 404 for non-existent category', async () => {
      const res = await request(app)
        .put('/api/v1/categories/cat_nonexistent12345')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ description: 'Update' });

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
    });

    test('should reject update without auth', async () => {
      const res = await request(app)
        .put(`/api/v1/categories/${testCategoryId}`)
        .send({ description: 'No auth' });

      expect(res.status).toBe(401);
    });

    test('should reject empty update', async () => {
      const createRes = await request(app)
        .post('/api/v1/categories')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          name: 'Empty Update Cat',
          description: 'For empty update test',
        });

      const id = createRes.body.data.id;
      const res = await request(app)
        .put(`/api/v1/categories/${id}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({});

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });

  // ======== DELETE /api/v1/categories/:id ========
  describe('DELETE /api/v1/categories/:id', () => {
    test('should delete a category as admin', async () => {
      const createRes = await request(app)
        .post('/api/v1/categories')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          name: 'Delete Category Test',
          description: 'To be deleted',
        });

      const id = createRes.body.data.id;
      const res = await request(app)
        .delete(`/api/v1/categories/${id}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    test('should return 404 for non-existent category', async () => {
      const res = await request(app)
        .delete('/api/v1/categories/cat_nonexistent12345')
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
    });

    test('should reject deletion without auth', async () => {
      const res = await request(app)
        .delete('/api/v1/categories/cat_someid123');

      expect(res.status).toBe(401);
    });
  });

  // ======== GET /api/v1/categories/stats ========
  describe('GET /api/v1/categories/stats', () => {
    test('should get category statistics', async () => {
      const res = await request(app)
        .get('/api/v1/categories/stats')
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveProperty('summary');
      expect(res.body.data.summary).toHaveProperty('totalCategories');
      expect(res.body.data.summary).toHaveProperty('totalProducts');
      expect(res.body.data).toHaveProperty('categories');
    });
  });
});