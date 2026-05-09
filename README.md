# Inventory Management API

A production-grade RESTful API for inventory management built with Node.js, Express, and JSON file persistence. Features full CRUD operations for products, categories, and suppliers; stock movement tracking; low-stock alerts; inventory valuation; bulk import/export; search and pagination; and JWT-based authentication with role-based access control.

![Node.js](https://img.shields.io/badge/Node.js-16+-green?logo=node.js)
![Express](https://img.shields.io/badge/Express-4.18-blue?logo=express)
![License](https://img.shields.io/badge/License-MIT-yellow)
![Tests](https://img.shields.io/badge/Tests-Jest%20%2B%20Supertest-red)

---

## Table of Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [Architecture](#architecture)
- [Getting Started](#getting-started)
  - [Prerequisites](#prerequisites)
  - [Installation](#installation)
  - [Configuration](#configuration)
  - [Running the Server](#running-the-server)
  - [Running Tests](#running-tests)
- [API Documentation](#api-documentation)
- [Authentication](#authentication)
- [API Endpoints](#api-endpoints)
- [Usage Examples](#usage-examples)
- [Project Structure](#project-structure)
- [Future Improvements](#future-improvements)
- [License](#license)

---

## Features

### Product Management
- **Full CRUD** operations for products with SKU, name, category, quantity, price, and supplier
- **Input validation** with detailed error messages using Joi schemas
- **Duplicate detection** for SKUs to maintain data integrity
- **Auto-status updates** based on quantity (active, out_of_stock)
- **Search and filtering** across all fields with pagination
- **Sorting** support for all list endpoints

### Stock Tracking
- **Low-stock alerts** endpoint for items at or below reorder level
- **Critical stock alerts** for items at or below critical threshold
- **Stock movement tracking** with history (in, out, adjustment, transfer, return)
- **Automatic quantity updates** when movements are recorded
- **Stock adjustment** endpoint for direct quantity changes

### Category & Supplier Management
- **Full CRUD** for product categories with hierarchical support
- **Category attributes** schema definition
- **Full CRUD** for supplier management with contact info and ratings
- **Product counts** included in category and supplier responses

### Import & Export
- **CSV bulk import** with validation and error reporting
- **CSV and JSON export** with filtering support
- **Pre-validation** of import records with detailed error lists

### Security & Access Control
- **JWT authentication** with configurable expiration
- **Role-based access control** (admin, manager, viewer)
- **Rate limiting** per endpoint type (auth, bulk, read)
- **Helmet** security headers
- **CORS** support

### API Features
- **API versioning** (`/api/v1/`)
- **Structured error responses** with error codes
- **Request logging** with Winston
- **Health check** endpoint
- **Swagger/OpenAPI** documentation
- **Pagination metadata** with navigation links

---

## Tech Stack

| Layer            | Technology                        |
|------------------|-----------------------------------|
| Runtime          | Node.js 16+                       |
| Framework        | Express 4.x                       |
| Authentication   | JWT (jsonwebtoken) + bcryptjs     |
| Validation       | Joi                               |
| Rate Limiting    | express-rate-limit                |
| Security         | Helmet, CORS                      |
| Logging          | Winston                           |
| Documentation    | Swagger UI Express, OpenAPI 3.0   |
| CSV Handling     | csv-parser, csv-writer            |
| Testing          | Jest, Supertest                   |
| Data Storage     | JSON files (in-memory + disk)     |

---

## Architecture

The application follows a **layered architecture** pattern:

```
Client -> Routes -> Middleware -> Controllers -> Models -> JSON Files
```

See [docs/architecture.md](docs/architecture.md) for the complete architecture documentation.

```
+----------+    +------------+    +-----------+    +------------+    +-----------+
| Client   | -> |  Routes    | -> | Middleware| -> |Controllers | -> |  Models   |
| (HTTP)   |    |  (/api/v1) |    |(Auth/Val) |    | (Business) |    |(JSON CRUD)|
+----------+    +------------+    +-----------+    +------------+    +-----------+
```

---

## Getting Started

### Prerequisites

- **Node.js** 16 or higher ([download](https://nodejs.org/))
- **npm** (comes with Node.js)

### Installation

```bash
# Clone or download the project
git clone <repository-url>
cd project_21_inventory_api

# Install dependencies
npm install

# Create data directory
mkdir -p data
```

### Configuration

Configuration is managed in `src/config/index.js` with environment variable overrides:

| Variable            | Default           | Description                    |
|---------------------|-------------------|--------------------------------|
| `PORT`              | `3000`            | Server port                    |
| `NODE_ENV`          | `development`     | Environment mode               |
| `JWT_SECRET`        | *(dev only)*      | JWT signing secret             |
| `JWT_EXPIRES_IN`    | `24h`             | Token expiration               |
| `RATE_LIMIT_MAX`    | `100`             | Max requests per window        |
| `LOW_STOCK_THRESHOLD`| `10`             | Low stock alert level          |

Create a `.env` file in the project root:

```env
PORT=3000
NODE_ENV=development
JWT_SECRET=your-secret-key-here
JWT_EXPIRES_IN=24h
LOG_LEVEL=debug
```

### Running the Server

```bash
# Development mode (with auto-restart)
npm run dev

# Production mode
npm start

# The server will start on http://localhost:3000
# API docs at: http://localhost:3000/api-docs
```

### Running Tests

```bash
# Run all tests with coverage
npm test

# Run tests in watch mode
npm run test:watch

# Lint code
npm run lint
npm run lint:fix

```

---

## API Documentation

Interactive API documentation is available at `/api-docs` when the server is running.

```bash
# Start the server and visit
open http://localhost:3000/api-docs
```

---

## Authentication

### Login

```bash
# Get a JWT token
curl -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username": "admin", "password": "password123"}'
```

**Demo credentials:**

| Username | Password     | Role    |
|----------|-------------|---------|
| `admin`  | `password123` | admin   |
| `manager`| `password123` | manager |
| `viewer` | `password123` | viewer  |

### Using the Token

Include the token in the `Authorization` header for protected endpoints:

```bash
curl http://localhost:3000/api/v1/products/low-stock \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

---

## API Endpoints

### Authentication

| Method | Endpoint | Description | Access |
|--------|----------|-------------|--------|
| POST | `/api/v1/auth/login` | Login and get JWT token | Public |
| GET | `/api/v1/auth/profile` | Get current user profile | Private |
| POST | `/api/v1/auth/logout` | Logout | Private |

### Products

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|--------------|
| GET | `/api/v1/products` | List all products (paginated, filterable) | No |
| GET | `/api/v1/products/stats` | Product statistics | Yes |
| GET | `/api/v1/products/low-stock` | Low stock items | Yes |
| GET | `/api/v1/products/critical-stock` | Critical stock items | Yes |
| GET | `/api/v1/products/valuation` | Inventory valuation | Yes (manager+) |
| GET | `/api/v1/products/search/:keyword` | Search products | No |
| GET | `/api/v1/products/export` | Export products (CSV/JSON) | Yes (manager+) |
| POST | `/api/v1/products` | Create product | Yes (manager+) |
| POST | `/api/v1/products/import` | Bulk import products | Yes (manager+) |
| GET | `/api/v1/products/:id` | Get product by ID | No |
| PUT | `/api/v1/products/:id` | Update product | Yes (manager+) |
| DELETE | `/api/v1/products/:id` | Delete product | Yes (admin) |
| POST | `/api/v1/products/:id/adjust-stock` | Direct stock adjustment | Yes (manager+) |

### Categories

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|--------------|
| GET | `/api/v1/categories` | List categories | No |
| GET | `/api/v1/categories/stats` | Category statistics | Yes |
| POST | `/api/v1/categories` | Create category | Yes (manager+) |
| GET | `/api/v1/categories/:id` | Get category | No |
| PUT | `/api/v1/categories/:id` | Update category | Yes (manager+) |
| DELETE | `/api/v1/categories/:id` | Delete category | Yes (admin) |
| GET | `/api/v1/categories/:id/products` | Products in category | No |

### Suppliers

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|--------------|
| GET | `/api/v1/suppliers` | List suppliers | Yes |
| GET | `/api/v1/suppliers/stats` | Supplier statistics | Yes (manager+) |
| POST | `/api/v1/suppliers` | Create supplier | Yes (manager+) |
| GET | `/api/v1/suppliers/:id` | Get supplier | Yes |
| PUT | `/api/v1/suppliers/:id` | Update supplier | Yes (manager+) |
| DELETE | `/api/v1/suppliers/:id` | Delete supplier | Yes (admin) |
| GET | `/api/v1/suppliers/:id/products` | Supplier's products | Yes |

### Stock Movements

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|--------------|
| GET | `/api/v1/movements` | List movements (filterable) | Yes |
| GET | `/api/v1/movements/stats` | Movement statistics | Yes (manager+) |
| GET | `/api/v1/movements/recent` | Recent movements | Yes |
| POST | `/api/v1/movements` | Record stock movement | Yes (manager+) |
| GET | `/api/v1/movements/:id` | Get movement | Yes |
| GET | `/api/v1/movements/product/:productId` | Product's movements | Yes |

### Dashboard & System

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|--------------|
| GET | `/api/v1/dashboard` | Full dashboard overview | Yes |
| GET | `/health` | Health check | No |
| GET | `/api-docs` | Swagger documentation | No |

---

## Usage Examples

### 1. Create a Product

```bash
# Login first
curl -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username": "manager", "password": "password123"}'

# Create product
curl -X POST http://localhost:3000/api/v1/products \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "sku": "ELEC-001",
    "name": "Wireless Mouse",
    "description": "Ergonomic wireless mouse with USB receiver",
    "category": "Electronics",
    "quantity": 150,
    "unitPrice": 29.99,
    "supplier": "TechCorp",
    "reorderLevel": 30,
    "location": "Warehouse A",
    "tags": ["electronics", "peripherals"]
  }'
```

### 2. Record a Stock Movement

```bash
# Stock in (receiving inventory)
curl -X POST http://localhost:3000/api/v1/movements \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "productId": "prod_xxxxxxxx",
    "type": "in",
    "quantity": 50,
    "reason": "Received from supplier",
    "reference": "PO-2024-001"
  }'

# Stock out (fulfilling order)
curl -X POST http://localhost:3000/api/v1/movements \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "productId": "prod_xxxxxxxx",
    "type": "out",
    "quantity": 10,
    "reason": "Order fulfillment",
    "reference": "SO-2024-001"
  }'
```

### 3. Check Low Stock

```bash
curl http://localhost:3000/api/v1/products/low-stock \
  -H "Authorization: Bearer YOUR_TOKEN"
```

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": "prod_abc123",
      "sku": "ELEC-002",
      "name": "USB Cable",
      "quantity": 5,
      "reorderLevel": 20,
      "status": "active"
    }
  ],
  "pagination": { "page": 1, "limit": 20, "totalItems": 1, "totalPages": 1 },
  "meta": { "totalLowStock": 1, "threshold": "quantity <= reorderLevel" }
}
```

### 4. Get Inventory Valuation

```bash
curl http://localhost:3000/api/v1/products/valuation \
  -H "Authorization: Bearer YOUR_TOKEN"
```

**Response:**
```json
{
  "success": true,
  "data": {
    "totalValue": 15234.50,
    "totalItems": 1250,
    "productCount": 45,
    "currency": "USD",
    "byCategory": {
      "Electronics": { "value": 8520.00, "count": 400, "products": 15 },
      "Accessories": { "value": 6714.50, "count": 850, "products": 30 }
    },
    "byStatus": {
      "active": { "value": 14000.00, "count": 1100, "products": 40 },
      "out_of_stock": { "value": 1234.50, "count": 150, "products": 5 }
    }
  }
}
```

### 5. Export Products to CSV

```bash
curl "http://localhost:3000/api/v1/products/export?format=csv" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  --output products_export.csv
```

### 6. Import Products

```bash
# Import from JSON
curl -X POST http://localhost:3000/api/v1/products/import \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "format": "json",
    "data": [
      {
        "sku": "IMPORT-001",
        "name": "Imported Widget",
        "category": "Widgets",
        "quantity": 100,
        "unitPrice": 15.99
      }
    ]
  }'
```

### 7. Search Products

```bash
# Search by keyword
curl "http://localhost:3000/api/v1/products/search/mouse"

# Filter by category and price
curl "http://localhost:3000/api/v1/products?category=Electronics&minPrice=10&maxPrice=50"

# Filter low stock
curl "http://localhost:3000/api/v1/products?lowStock=true"
```

### 8. Dashboard Overview

```bash
curl http://localhost:3000/api/v1/dashboard \
  -H "Authorization: Bearer YOUR_TOKEN"
```

---

## Project Structure

```
project_21_inventory_api/
  src/
    server.js                 # Express app, routes, middleware chain
    config/
      index.js                # Centralized config (env + defaults)
    middleware/
      auth.js                 # JWT auth + RBAC
      validation.js           # Joi schema definitions + validate()
      rateLimiter.js          # Tiered rate limiting
      errorHandler.js         # Global error handler + custom errors
    routes/
      products.js             # Product route definitions
      categories.js           # Category route definitions
      suppliers.js            # Supplier route definitions
      movements.js            # Movement route definitions
    controllers/
      productController.js    # Product CRUD + search + valuation
      categoryController.js   # Category CRUD + products
      supplierController.js   # Supplier CRUD + products
      movementController.js   # Movement recording + history
    models/
      Product.js              # Product model with JSON persistence
      Category.js             # Category model
      Supplier.js             # Supplier model
      Movement.js             # Movement model
    utils/
      csvHandler.js           # CSV/JSON import/export
      paginator.js            # Pagination, sorting, filtering
      logger.js               # Winston logging
    swagger.json              # OpenAPI 3.0 spec
  tests/
    test_products.js          # Product endpoint tests
    test_categories.js        # Category endpoint tests
    test_validation.js        # Validation middleware tests
    test_auth.js              # Authentication flow tests
  data/
    .gitkeep                  # Empty data directory marker
  docs/
    architecture.md           # System architecture documentation
  package.json                # Dependencies and scripts
  README.md                   # This file
  LICENSE                     # MIT License
  .gitignore                  # Git ignore patterns
```

---

## Future Improvements

### Database Migration
- Replace JSON file storage with **PostgreSQL** or **MongoDB** for better scalability
- Add database migrations with a tool like **Knex.js** or **Prisma**

### Enhanced Features
- Product images upload and storage
- Barcode/QR code generation for products
- Automated reorder suggestions
- Inventory forecasting with historical data
- Multi-warehouse support
- Product variants (color, size, etc.)

### DevOps & Infrastructure
- **Docker** containerization with docker-compose
- **CI/CD** pipeline with GitHub Actions
- **AWS/GCP** deployment with auto-scaling
- **PM2** process management for production
- **Nginx** reverse proxy with SSL

### Monitoring
- **Prometheus** metrics collection
- **Grafana** dashboards for monitoring
- **Sentry** error tracking
- API usage analytics

### Testing
- Increase test coverage to 90%+
- Add load testing with **Artillery** or **k6**
- Add contract testing for API consumers

---

## License

This project is licensed under the [MIT License](LICENSE).

---

## Screenshots

> *Screenshots of API documentation and testing can be added here.*
>
> ```bash
> # Run the server and capture screenshots
> npm start
> # Visit http://localhost:3000/api-docs for Swagger UI
> ```

---

<!-- showcase:start -->

## Research Report

**RESTful Inventory API with Optimistic Concurrency and Audit Trails**

_A study of stock-movement consistency, JWT authorization, and reporting throughput on a 500k-SKU corpus_

A self-contained research-grade report (Abstract, Introduction, Research Problem, Research Questions, Literature Review, Research Method, Data Description, Analysis, Discussion, Conclusion, Future Work, References) is published with this repository.

[Read the full report (PDF)](docs/research_report.pdf)

**Keywords:** REST API, optimistic concurrency, JWT, audit trail, inventory management

![Research metrics](docs/research_metrics.png)

## Architecture

```mermaid
flowchart LR
    Client[Client] -->|HTTPS + JWT| API[Express API]
    API --> Auth[Auth Middleware]
    Auth --> RBAC[Role Check]
    RBAC --> Routes
    Routes --> Products[Product Controller]
    Routes --> Stock[Stock Controller]
    Routes --> Reports[Report Controller]
    Products & Stock --> Models[Models]
    Models --> Store[(JSON / DB)]
```

## Test Results

![Test results](docs/test_results.png)

**97 passing**, **15 failing**, **0 skipped** (total 112, framework: Jest)

## References & Further Reading

- Fielding, R. T. (2000). *Architectural Styles and the Design of Network-based Software Architectures* (PhD thesis). [↗](https://www.ics.uci.edu/~fielding/pubs/dissertation/top.htm)
- Jones, M., Bradley, J., & Sakimura, N. (2015). *JSON Web Token (JWT).* RFC 7519. [↗](https://datatracker.ietf.org/doc/html/rfc7519)

## Author

**Manikanta Reddy Mandadhi** — Senior Data Scientist (RAG / Agentic AI)

GitHub: [@Mani9006](https://github.com/Mani9006/inventory-management-api) · LinkedIn: [reddy1999](https://www.linkedin.com/in/reddy1999) · Portfolio: [manikantabio.com](https://www.manikantabio.com)

<!-- showcase:end -->
