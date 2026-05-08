/**
 * @fileoverview Authentication middleware and flow tests.
 * Tests login, token validation, role-based access, and edge cases.
 * @module tests/test_auth
 */

'use strict';

const request = require('supertest');
const { app } = require('../src/server');

describe('Authentication', () => {
  // ======== Login Tests ========
  describe('POST /api/v1/auth/login', () => {
    test('should login with valid admin credentials', async () => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({
          username: 'admin',
          password: 'password123',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveProperty('token');
      expect(res.body.data).toHaveProperty('user');
      expect(res.body.data.user).toHaveProperty('id');
      expect(res.body.data.user).toHaveProperty('username', 'admin');
      expect(res.body.data.user).toHaveProperty('role', 'admin');
      expect(res.body.data).toHaveProperty('expiresIn');
    });

    test('should login with valid manager credentials', async () => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({
          username: 'manager',
          password: 'password123',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.role).toBe('manager');
    });

    test('should login with valid viewer credentials', async () => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({
          username: 'viewer',
          password: 'password123',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.role).toBe('viewer');
    });

    test('should reject login with wrong password', async () => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({
          username: 'admin',
          password: 'wrongpassword',
        });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
    });

    test('should reject login with non-existent username', async () => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({
          username: 'nonexistentuser',
          password: 'password123',
        });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
    });

    test('should reject login with empty credentials', async () => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({});

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    test('should reject login with missing username', async () => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({ password: 'password123' });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    test('should reject login with missing password', async () => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({ username: 'admin' });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    test('should reject login with short username', async () => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({
          username: 'ab',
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

    test('should handle case-insensitive username', async () => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({
          username: 'ADMIN',
          password: 'password123',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });
  });

  // ======== Token Validation Tests ========
  describe('Token Validation', () => {
    test('should access protected route with valid token', async () => {
      const loginRes = await request(app)
        .post('/api/v1/auth/login')
        .send({ username: 'admin', password: 'password123' });

      const token = loginRes.body.data.token;

      const res = await request(app)
        .get('/api/v1/auth/profile')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.username).toBe('admin');
    });

    test('should reject request without Authorization header', async () => {
      const res = await request(app)
        .get('/api/v1/auth/profile');

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    test('should reject request with empty Authorization header', async () => {
      const res = await request(app)
        .get('/api/v1/auth/profile')
        .set('Authorization', '');

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    test('should reject request with invalid token format', async () => {
      const res = await request(app)
        .get('/api/v1/auth/profile')
        .set('Authorization', 'invalid-token');

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    test('should reject request with malformed Bearer token', async () => {
      const res = await request(app)
        .get('/api/v1/auth/profile')
        .set('Authorization', 'Bearer invalid_token_string');

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    test('should reject expired token', async () => {
      const jwt = require('jsonwebtoken');
      const config = require('../src/config');

      // Create an expired token
      const expiredToken = jwt.sign(
        { id: 'usr_001', username: 'admin', role: 'admin' },
        config.auth.jwtSecret,
        { expiresIn: '-1h' }
      );

      const res = await request(app)
        .get('/api/v1/auth/profile')
        .set('Authorization', `Bearer ${expiredToken}`);

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    test('should reject token signed with wrong secret', async () => {
      const jwt = require('jsonwebtoken');

      const badToken = jwt.sign(
        { id: 'usr_001', username: 'admin', role: 'admin' },
        'wrong-secret-key'
      );

      const res = await request(app)
        .get('/api/v1/auth/profile')
        .set('Authorization', `Bearer ${badToken}`);

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    test('should reject tampered token', async () => {
      // Create a valid token then tamper with it
      const jwt = require('jsonwebtoken');
      const config = require('../src/config');

      const token = jwt.sign(
        { id: 'usr_001', username: 'admin', role: 'admin' },
        config.auth.jwtSecret,
        { expiresIn: '1h' }
      );

      // Tamper with the payload
      const parts = token.split('.');
      parts[1] = Buffer.from(JSON.stringify({
        id: 'usr_001',
        username: 'hacker',
        role: 'admin',
      })).toString('base64url');
      const tamperedToken = parts.join('.');

      const res = await request(app)
        .get('/api/v1/auth/profile')
        .set('Authorization', `Bearer ${tamperedToken}`);

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });
  });

  // ======== Role-Based Access Control Tests ========
  describe('Role-Based Access Control', () => {
    test('admin should be able to create products', async () => {
      const loginRes = await request(app)
        .post('/api/v1/auth/login')
        .send({ username: 'admin', password: 'password123' });

      const token = loginRes.body.data.token;

      const res = await request(app)
        .post('/api/v1/products')
        .set('Authorization', `Bearer ${token}`)
        .send({
          sku: 'ADMIN-CREATE-001',
          name: 'Admin Created Product',
          category: 'Test',
          unitPrice: 50.00,
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
    });

    test('manager should be able to create products', async () => {
      const loginRes = await request(app)
        .post('/api/v1/auth/login')
        .send({ username: 'manager', password: 'password123' });

      const token = loginRes.body.data.token;

      const res = await request(app)
        .post('/api/v1/products')
        .set('Authorization', `Bearer ${token}`)
        .send({
          sku: 'MGR-CREATE-001',
          name: 'Manager Created Product',
          category: 'Test',
          unitPrice: 30.00,
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
    });

    test('viewer should NOT be able to create products', async () => {
      const loginRes = await request(app)
        .post('/api/v1/auth/login')
        .send({ username: 'viewer', password: 'password123' });

      const token = loginRes.body.data.token;

      const res = await request(app)
        .post('/api/v1/products')
        .set('Authorization', `Bearer ${token}`)
        .send({
          sku: 'VIEW-CREATE-001',
          name: 'Viewer Created Product',
          category: 'Test',
          unitPrice: 20.00,
        });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });

    test('admin should be able to delete products', async () => {
      const loginRes = await request(app)
        .post('/api/v1/auth/login')
        .send({ username: 'admin', password: 'password123' });

      const token = loginRes.body.data.token;

      // Create a product to delete
      const createRes = await request(app)
        .post('/api/v1/products')
        .set('Authorization', `Bearer ${token}`)
        .send({
          sku: 'ADMIN-DEL-001',
          name: 'Product To Delete',
          category: 'Test',
          unitPrice: 15.00,
        });

      const id = createRes.body.data.id;

      // Delete as admin
      const res = await request(app)
        .delete(`/api/v1/products/${id}`)
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    test('manager should NOT be able to delete products', async () => {
      const adminLogin = await request(app)
        .post('/api/v1/auth/login')
        .send({ username: 'admin', password: 'password123' });
      const adminToken = adminLogin.body.data.token;

      // Create product as admin
      const createRes = await request(app)
        .post('/api/v1/products')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          sku: 'MGR-DEL-001',
          name: 'Product Manager Cannot Delete',
          category: 'Test',
          unitPrice: 15.00,
        });

      const id = createRes.body.data.id;

      // Try to delete as manager
      const mgrLogin = await request(app)
        .post('/api/v1/auth/login')
        .send({ username: 'manager', password: 'password123' });
      const mgrToken = mgrLogin.body.data.token;

      const res = await request(app)
        .delete(`/api/v1/products/${id}`)
        .set('Authorization', `Bearer ${mgrToken}`);

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });

    test('viewer should be able to access public GET endpoints', async () => {
      const res = await request(app).get('/api/v1/products');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    test('all authenticated roles should access protected read endpoints', async () => {
      for (const role of ['admin', 'manager', 'viewer']) {
        const loginRes = await request(app)
          .post('/api/v1/auth/login')
          .send({ username: role, password: 'password123' });

        const token = loginRes.body.data.token;

        const res = await request(app)
          .get('/api/v1/products/low-stock')
          .set('Authorization', `Bearer ${token}`);

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
      }
    });
  });

  // ======== Logout Tests ========
  describe('POST /api/v1/auth/logout', () => {
    test('should logout successfully', async () => {
      const loginRes = await request(app)
        .post('/api/v1/auth/login')
        .send({ username: 'admin', password: 'password123' });

      const token = loginRes.body.data.token;

      const res = await request(app)
        .post('/api/v1/auth/logout')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.message).toContain('Logout successful');
    });

    test('should require auth for logout', async () => {
      const res = await request(app)
        .post('/api/v1/auth/logout');

      expect(res.status).toBe(401);
    });
  });

  // ======== Profile Tests ========
  describe('GET /api/v1/auth/profile', () => {
    test('should return correct user profile', async () => {
      const loginRes = await request(app)
        .post('/api/v1/auth/login')
        .send({ username: 'manager', password: 'password123' });

      const token = loginRes.body.data.token;

      const res = await request(app)
        .get('/api/v1/auth/profile')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.data).toHaveProperty('id');
      expect(res.body.data).toHaveProperty('username', 'manager');
      expect(res.body.data).toHaveProperty('role', 'manager');
      expect(res.body.data).not.toHaveProperty('password');
    });
  });
});